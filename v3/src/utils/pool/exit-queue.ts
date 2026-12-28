import { Address, BigInt, ethereum, store } from "@graphprotocol/graph-ts"

import { Bucket, ExitQueuePlace, Pool } from "../../../generated/schema"

import { ensureAccount } from "../account"
import { ONE_BI, ZERO_BI } from "../constants"
import { wadToDecimal } from "../convert"
import { getLendId } from "./lend"

// The exit queue is followed from the pool's events instead of being read from chain, for two
// reasons. Mark, funding and claim events describe the changes in log order. Bankruptcy
// advances the head to the tail, which its handler reads from the pool. Whether a removal is a
// claim from escrow depends on whether the lender was marked when it happened, which a read of
// end-of-block state cannot tell: a lender can mark and claim everything within one block.
//
// Keep the queue, escrow and claims in integer WAD. BigDecimal can lose a one-wei
// change once a cumulative total reaches 34 significant digits.
//
// Callers save the bucket.

// A marked lender's place has the id of their Lend in the bucket.
function loadPlace(bucket: Bucket, lender: Address): ExitQueuePlace | null {
  return ExitQueuePlace.load(getLendId(bucket.id, lender))
}

// Bankruptcy can reveal the final queue bounds before the mark that extended the tail.
// Compare exact LP units because a small move in a long-running queue can round away in decimal.
export function advanceQueueHead(bucket: Bucket, head: BigInt): void {
  if (head.gt(bucket.queueHeadWad)) {
    bucket.queueHeadWad = head
    bucket.queueHead = wadToDecimal(head)
  }
}

export function advanceQueueTail(bucket: Bucket, tail: BigInt): void {
  if (tail.gt(bucket.queueTailWad)) {
    bucket.queueTailWad = tail
    bucket.queueTail = wadToDecimal(tail)
  }
}

// MarkQuoteForWithdrawal: the lender's whole LP joins the back of the bucket's queue.
export function openExitQueuePlace(
  pool: Pool,
  bucket: Bucket,
  lender: Address,
  lp: BigInt,
  queueStart: BigInt,
  block: ethereum.Block
): void {
  const place = new ExitQueuePlace(getLendId(bucket.id, lender))
  place.pool = pool.id
  place.bucket = bucket.id
  place.bucketIndex = bucket.bucketIndex
  place.lender = lender
  place.account = lender
  ensureAccount(lender)
  place.queueStartWad = queueStart
  place.queueStart = wadToDecimal(queueStart)
  place.lpbWad = lp
  place.lpb = wadToDecimal(lp)
  place.claimedQuoteWad = ZERO_BI
  place.claimedCollateralWad = ZERO_BI
  place.markedAtBlockNumber = block.number
  place.markedAtTimestamp = block.timestamp
  place.save()

  bucket.markedLenders = bucket.markedLenders.plus(ONE_BI)
  advanceQueueTail(bucket, queueStart.plus(lp))
}

// Funding adds to the cumulative per-token checkpoints as well as escrow.
// Claims and residual sweeps reduce only escrow.
export function fundExitQueue(bucket: Bucket, quote: BigInt, collateral: BigInt, queueHead: BigInt): void {
  advanceQueueHead(bucket, queueHead)
  bucket.fundedQuoteWad = bucket.fundedQuoteWad.plus(quote)
  bucket.fundedCollateralWad = bucket.fundedCollateralWad.plus(collateral)
  bucket.escrowQuoteWad = bucket.escrowQuoteWad.plus(quote)
  bucket.escrowCollateralWad = bucket.escrowCollateralWad.plus(collateral)
  bucket.escrowQuote = wadToDecimal(bucket.escrowQuoteWad)
  bucket.escrowCollateral = wadToDecimal(bucket.escrowCollateralWad)
}

export function debitExitEscrow(bucket: Bucket, quote: BigInt, collateral: BigInt): void {
  bucket.escrowQuoteWad = bucket.escrowQuoteWad.minus(quote)
  bucket.escrowCollateralWad = bucket.escrowCollateralWad.minus(collateral)
  bucket.escrowQuote = wadToDecimal(bucket.escrowQuoteWad)
  bucket.escrowCollateral = wadToDecimal(bucket.escrowCollateralWad)
}

// Called after the last claim or a forfeiture. Any tail released by forfeitExit
// already advanced the bucket head in ExitQueueFunded.
export function closeExitQueuePlace(bucket: Bucket, lender: Address): void {
  store.remove("ExitQueuePlace", getLendId(bucket.id, lender).toHexString())
  bucket.markedLenders = bucket.markedLenders.minus(ONE_BI)
}

// The presence of a place at this log distinguishes a claim from an ordinary
// withdrawal. A partial payout debits just one asset and may burn no LP.
export function claimFromExitQueue(
  bucket: Bucket,
  lender: Address,
  quote: BigInt,
  collateral: BigInt,
  lpRedeemed: BigInt
): boolean {
  const place = loadPlace(bucket, lender)
  if (place == null) return false
  debitExitEscrow(bucket, quote, collateral)

  if (lpRedeemed.equals(place.lpbWad)) {
    closeExitQueuePlace(bucket, lender)
    return true
  }
  if (lpRedeemed.isZero()) {
    place.claimedQuoteWad = place.claimedQuoteWad.plus(quote)
    place.claimedCollateralWad = place.claimedCollateralWad.plus(collateral)
  } else {
    place.queueStartWad = place.queueStartWad.plus(lpRedeemed)
    place.lpbWad = place.lpbWad.minus(lpRedeemed)
    place.queueStart = wadToDecimal(place.queueStartWad)
    place.lpb = wadToDecimal(place.lpbWad)
    place.claimedQuoteWad = ZERO_BI
    place.claimedCollateralWad = ZERO_BI
  }
  place.save()
  return true
}
