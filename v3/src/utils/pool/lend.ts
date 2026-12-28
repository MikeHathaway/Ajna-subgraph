import { Address, BigInt, Bytes, ethereum, log, store } from "@graphprotocol/graph-ts"

import { Bucket, Lend, Pool } from "../../../generated/schema"
import { ERC20Pool } from "../../../generated/templates/ERC20Pool/ERC20Pool"
import { PoolInfoUtils } from "../../../generated/templates/ERC20Pool/PoolInfoUtils"

import { ensureAccount } from "../account"
import { ONE_WAD_BI, ZERO_BI } from "../constants"
import { wadToDecimal } from "../convert"
import { lpQuoteValue } from "../math"
import { ERC20PoolOld } from "../../../generated/templates/ERC20Pool/ERC20PoolOld"
import { MULTI_TERM, poolDeployment } from "../deployments"

export function getLendId(bucketId: Bytes, lender: Bytes): Bytes {
  return bucketId.concat(Bytes.fromUTF8("|")).concat(lender)
}

// What a pool holds for a lender in a bucket besides the LP itself, as PoolInfoUtils.lenderPosition
// reports it. All but `marked` are WADs.
class LenderPosition {
  constructor(
    public marked: boolean,
    public liveLp: BigInt,
    public liveWorth: BigInt,
    public fundedWorth: BigInt
  ) {}
}

// The pool values live LP at the stored inflator. The current reader also includes interest
// pending since that checkpoint. Use the full precision inputs if the bucket price is known.
//
// Null if the pool does not answer either.
function lenderPositionFromPool(pool: ERC20Pool, index: BigInt, lender: Address, lp: BigInt, multiTerm: boolean, price: BigInt | null): LenderPosition | null {
  const exitCall = pool.try_lenderExit(index, lender)
  if (exitCall.reverted) return null
  const marked = exitCall.value.getMarked_()
  const queueStart = exitCall.value.getQueueStart_()
  const queueHead = exitCall.value.getQueueHead_()
  const fundedWorth = exitCall.value.getClaimableWorth_()

  // the queue has funded the lender's place from its start up to the head of the queue
  let liveLp = lp
  if (marked && queueHead.gt(queueStart)) {
    const fundedLp = queueHead.minus(queueStart)
    liveLp = fundedLp.lt(lp) ? lp.minus(fundedLp) : ZERO_BI
  }
  if (liveLp.equals(ZERO_BI)) return new LenderPosition(marked, liveLp, ZERO_BI, fundedWorth)

  // the bucket's LP, collateral and deposit
  const bucketCall = pool.try_bucketInfo(index)
  if (bucketCall.reverted) return null
  const b = bucketCall.value
  if (multiTerm && (price !== null || b.value1.isZero())) {
    // No price is needed for a quote-only bucket, even before the reader exists.
    const worth = lpQuoteValue(liveLp, b.value0, b.value2, b.value1, price !== null ? price : ZERO_BI)
    return new LenderPosition(marked, liveLp, worth, fundedWorth)
  }
  const rateCall = pool.try_bucketExchangeRate(index)
  if (rateCall.reverted) return null
  // LP in a bucket that holds nothing is worth nothing, though the pool reports a rate of 1 for it
  const holdsNothing = bucketCall.value.value1.equals(ZERO_BI) && bucketCall.value.value2.equals(ZERO_BI)
  const liveWorth = holdsNothing ? ZERO_BI : liveLp.times(rateCall.value).div(ONE_WAD_BI)
  return new LenderPosition(marked, liveLp, liveWorth, fundedWorth)
}

// Sets the lender's Lend in the bucket to what the pool holds for them, removing it if they have
// no LP left there.
//
// The position is read from chain rather than worked out from the event: a marked lender's
// removals are claims from escrow that follow different arithmetic, and TransferLP does not say
// how much LP moved in each bucket.
//
// LP is stored by the pool. Only older pools also store the deposit time. The
// rest comes from the reader contract, and if that cannot be read (see updateBucket), from the
// pool's own getters. So a lender whose only event is in a block before the reader was deployed
// still has a Lend. If the pool does not answer those either, the Lend is left as it is.
//
// Like every contract read, this returns the state at the end of the event's block, so a Lend
// already refreshed in this block is left as it is.
export function updateLend(pool: Pool, bucket: Bucket, lender: Address, block: ethereum.Block): void {
  const poolAddress = Address.fromBytes(pool.id)
  const poolContract = ERC20Pool.bind(poolAddress)
  const index = BigInt.fromI32(bucket.bucketIndex)
  const lendId = getLendId(bucket.id, lender)
  let lend = Lend.load(lendId)
  if (lend != null && lend.updatedAtBlockNumber.equals(block.number)) return

  const deployment = poolDeployment(pool)
  let lp: BigInt
  let depositTime: BigInt | null = null
  if (deployment.version == MULTI_TERM) {
    lp = poolContract.lenderInfo(index, lender)
  } else {
    const info = ERC20PoolOld.bind(poolAddress).lenderInfo(index, lender)
    lp = info.getLpBalance_()
    depositTime = info.getDepositTime_()
  }
  if (lp.equals(ZERO_BI)) {
    if (lend != null) store.remove("Lend", lendId.toHexString())
    return
  }

  let position: LenderPosition | null
  const reader = deployment.poolInfoUtils
  const positionCall = PoolInfoUtils.bind(reader).try_lenderPosition(
    poolAddress,
    index,
    lender
  )
  if (!positionCall.reverted) {
    position = new LenderPosition(
      positionCall.value.getMarked_(),
      positionCall.value.getLiveLp_(),
      positionCall.value.getLiveWorth_(),
      positionCall.value.getFundedWorth_()
    )
  } else {
    position = lenderPositionFromPool(poolContract, index, lender, lp, deployment.version == MULTI_TERM, bucket.priceWad)
  }
  if (position == null) {
    log.warning("updateLend: could not read lender {} in bucket {} of pool {} at block {}; keeping the Lend as it is", [
      lender.toHexString(),
      bucket.bucketIndex.toString(),
      pool.id.toHexString(),
      block.number.toString()
    ])
    return
  }

  if (lend == null) {
    lend = new Lend(lendId)
    lend.pool = pool.id
    lend.poolAddress = pool.id.toHexString()
    lend.bucket = bucket.id
    lend.bucketIndex = bucket.bucketIndex
    lend.lender = lender
    lend.account = lender
    ensureAccount(lender)
  }
  lend.epoch = bucket.epoch
  lend.lpb = wadToDecimal(lp)
  lend.lpbValueInQuote = wadToDecimal(position.liveWorth.plus(position.fundedWorth))
  lend.quoteValueSource = positionCall.reverted ? poolAddress : reader
  lend.marked = position.marked
  lend.liveLpb = wadToDecimal(position.liveLp)
  lend.fundedValueInQuote = wadToDecimal(position.fundedWorth)
  lend.depositTime = depositTime
  lend.updatedAtBlockNumber = block.number
  lend.updatedAtTimestamp = block.timestamp
  lend.save()
}
