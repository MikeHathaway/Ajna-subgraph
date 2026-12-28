import { Address, BigInt, Bytes, ethereum, log, store } from "@graphprotocol/graph-ts"

import {
  AddCollateral,
  AddQuoteToken,
  Bucket,
  BucketBankruptcy,
  DrawDebt,
  ExitDelegate,
  ExitEscrowToSurplus,
  ExitForfeited,
  ExitQueueFunded,
  ExitRemainderToSurplus,
  Flashloan,
  ImproveLoan,
  InterestUpdateFailure,
  Loan,
  LoanCalled,
  LoanClosed,
  MarkForWithdrawal,
  MarkQuoteForWithdrawal,
  MoveLoan,
  MoveQuoteToken,
  Pool,
  RemoveCollateral,
  RemoveQuoteToken,
  RepayDebt,
  SetBorrowerDelegates,
  SetExitDelegates,
  TransferLP,
  UpdateInterestRate
} from "../../generated/schema"
import {
  AddCollateral as AddCollateralEvent,
  AddQuoteToken as AddQuoteTokenEvent,
  ApproveLPTransferors as ApproveLPTransferorsEvent,
  DecreaseLPAllowance as DecreaseLPAllowanceEvent,
  DrawDebt as DrawDebtEvent,
  ERC20Pool,
  ExitEscrowToSurplus as ExitEscrowToSurplusEvent,
  ExitForfeited as ExitForfeitedEvent,
  ExitQueueFunded as ExitQueueFundedEvent,
  ExitRemainderToSurplus as ExitRemainderToSurplusEvent,
  Flashloan as FlashloanEvent,
  ImproveLoan as ImproveLoanEvent,
  IncreaseLPAllowance as IncreaseLPAllowanceEvent,
  InterestUpdateFailure as InterestUpdateFailureEvent,
  KickCollateralSurplusAuction as KickCollateralSurplusAuctionEvent,
  KickQuoteSurplusAuction as KickQuoteSurplusAuctionEvent,
  LoanCalled as LoanCalledEvent,
  LoanClosed as LoanClosedEvent,
  MarkForWithdrawal as MarkForWithdrawalEvent,
  MoveLoan as MoveLoanEvent,
  MoveQuoteToken as MoveQuoteTokenEvent,
  RemoveCollateral as RemoveCollateralEvent,
  RemoveQuoteToken as RemoveQuoteTokenEvent,
  RepayDebt as RepayDebtEvent,
  RevokeLPAllowance as RevokeLPAllowanceEvent,
  RevokeLPTransferors as RevokeLPTransferorsEvent,
  SetBorrowerDelegates as SetBorrowerDelegatesEvent,
  SetExitDelegates as SetExitDelegatesEvent,
  TakeCollateralSurplus as TakeCollateralSurplusEvent,
  TakeQuoteSurplus as TakeQuoteSurplusEvent,
  TransferLP as TransferLPEvent,
  UpdateInterestRate as UpdateInterestRateEvent
} from "../../generated/templates/ERC20Pool/ERC20Pool"
import {
  BucketBankruptcy as BucketBankruptcyEvent,
  ExitRemainderToSurplus as LegacyExitRemainderToSurplusEvent
} from "../../generated/templates/ERC20PoolDecember/ERC20Pool"
import { MarkQuoteForWithdrawal as MarkQuoteForWithdrawalEvent } from "../../generated/templates/ERC20PoolLegacy/ERC20Pool"

import { incrementAccountTxCount } from "../utils/account"
import { MULTI_TERM, poolDeployment } from "../utils/deployments"
import { ONE_BI, ZERO_BD, ZERO_BI } from "../utils/constants"
import { bigIntArrayToIntArray, decimalToWad, eventId, wadToDecimal } from "../utils/convert"
import { getPoolDelegateId, setBorrowerDelegates } from "../utils/pool/borrower-delegates"
import { startBankruptcyEpoch, updateBucket } from "../utils/pool/bucket"
import {
  advanceQueueHead,
  advanceQueueTail,
  claimFromExitQueue,
  closeExitQueuePlace,
  debitExitEscrow,
  fundExitQueue,
  openExitQueuePlace
} from "../utils/pool/exit-queue"
import { updateLend } from "../utils/pool/lend"
import { createLoan, getLoanEntityId, loadLoan, refreshLoan } from "../utils/pool/loan"
import { clearAllowances, decreaseAllowances, increaseAllowances } from "../utils/pool/lp-allowances"
import { setLPTransferors } from "../utils/pool/lp-transferors"
import { countPoolAction, lendRate, loadPool, updatePool } from "../utils/pool/pool"
import { SURPLUS_COLLATERAL, SURPLUS_QUOTE, kickSurplusAuction, takeSurplus } from "../utils/pool/surplus-auction"

// Pool, Bucket, Lend and Loan are set from contract reads rather than from event amounts. A read
// made while handling an event returns state as of the end of that event's block, so these
// entities always hold end-of-block state, and events that share a block all write the same
// values. The entity that records each event keeps that event's own amounts.
//
// The exceptions are values the contract changes by exactly an event's amount, which are added
// up from the events: the pool's counters and collateral totals, and the exit queue.
//
// A bucket index in an event is converted to an Int, which aborts the handler, halting the
// subgraph, if the value does not fit. That is safe only because the pool rejects an index
// that is not a bucket in every call handled here except the LP allowance calls, which take
// any uint256: lp-allowances.ts skips those. Check the contract before converting a new field.

/*****************************/
/*** Lender Event Handlers ***/
/*****************************/

// A collateral sweep can be logged before the LoanCalled credits that fund it.
// Keep signed integer totals throughout replay and round only for display.
function setLenderCollateral(pool: Pool, wad: BigInt): void {
  pool.lenderCollateralWad = wad
  pool.lenderCollateral = wadToDecimal(wad)
}

function setPledgedCollateral(pool: Pool, wad: BigInt): void {
  pool.pledgedCollateralWad = wad
  pool.pledgedCollateral = wadToDecimal(wad)
}

// Counts a lender's action against the pool and the lender, and refreshes the pool.
function recordLenderAction(event: ethereum.Event, pool: Pool, lender: Address): void {
  countPoolAction(pool)
  updatePool(pool, event.block)
  pool.save()
  incrementAccountTxCount(lender)
}

// Refreshes a bucket and the lender's position in it.
function refreshLend(event: ethereum.Event, pool: Pool, index: i32, lender: Address): Bucket {
  const bucket = updateBucket(pool, index, event.block)
  updateLend(pool, bucket, lender, event.block)
  return bucket
}

export function handleAddCollateral(event: AddCollateralEvent): void {
  const pool = loadPool(event.address)
  const index = event.params.index.toI32()
  setLenderCollateral(pool, pool.lenderCollateralWad.plus(event.params.amount))
  recordLenderAction(event, pool, event.params.actor)
  const bucket = refreshLend(event, pool, index, event.params.actor)

  const addCollateral = new AddCollateral(eventId(event))
  addCollateral.pool = pool.id
  addCollateral.bucket = bucket.id
  addCollateral.actor = event.params.actor
  addCollateral.index = index
  addCollateral.amount = wadToDecimal(event.params.amount)
  addCollateral.lpAwarded = wadToDecimal(event.params.lpAwarded)

  addCollateral.blockNumber = event.block.number
  addCollateral.blockTimestamp = event.block.timestamp
  addCollateral.transactionHash = event.transaction.hash
  addCollateral.save()
}

export function handleAddQuoteToken(event: AddQuoteTokenEvent): void {
  const pool = loadPool(event.address)
  const index = event.params.index.toI32()
  recordLenderAction(event, pool, event.params.lender)
  const bucket = refreshLend(event, pool, index, event.params.lender)

  const addQuoteToken = new AddQuoteToken(eventId(event))
  addQuoteToken.pool = pool.id
  addQuoteToken.bucket = bucket.id
  addQuoteToken.lender = event.params.lender
  addQuoteToken.index = index
  addQuoteToken.amount = wadToDecimal(event.params.amount)
  addQuoteToken.lpAwarded = wadToDecimal(event.params.lpAwarded)

  addQuoteToken.blockNumber = event.block.number
  addQuoteToken.blockTimestamp = event.block.timestamp
  addQuoteToken.transactionHash = event.transaction.hash
  addQuoteToken.save()
}

export function handleMoveQuoteToken(event: MoveQuoteTokenEvent): void {
  const pool = loadPool(event.address)
  recordLenderAction(event, pool, event.params.lender)
  const fromBucket = refreshLend(event, pool, event.params.from.toI32(), event.params.lender)
  const toBucket = refreshLend(event, pool, event.params.to.toI32(), event.params.lender)

  const moveQuoteToken = new MoveQuoteToken(eventId(event))
  moveQuoteToken.pool = pool.id
  moveQuoteToken.lender = event.params.lender
  moveQuoteToken.from = fromBucket.id
  moveQuoteToken.to = toBucket.id
  moveQuoteToken.amount = wadToDecimal(event.params.amount)
  moveQuoteToken.lpRedeemedFrom = wadToDecimal(event.params.lpRedeemedFrom)
  moveQuoteToken.lpAwardedTo = wadToDecimal(event.params.lpAwardedTo)

  moveQuoteToken.blockNumber = event.block.number
  moveQuoteToken.blockTimestamp = event.block.timestamp
  moveQuoteToken.transactionHash = event.transaction.hash
  moveQuoteToken.save()
}

// For a marked lender this is a claim of collateral from the bucket's exit escrow. The LP it
// redeems left the bucket when the queue funded it, and the amount is zero when the claim only
// clears funded LP too small to pay out.
export function handleRemoveCollateral(event: RemoveCollateralEvent): void {
  const pool = loadPool(event.address)
  const index = event.params.index.toI32()
  setLenderCollateral(pool, pool.lenderCollateralWad.minus(event.params.amount))
  recordLenderAction(event, pool, event.params.claimer)
  const bucket = refreshLend(event, pool, index, event.params.claimer)
  const isExitClaim = claimFromExitQueue(
    bucket,
    event.params.claimer,
    ZERO_BI,
    event.params.amount,
    event.params.lpRedeemed
  )
  if (isExitClaim) bucket.save()

  const removeCollateral = new RemoveCollateral(eventId(event))
  removeCollateral.pool = pool.id
  removeCollateral.bucket = bucket.id
  removeCollateral.claimer = event.params.claimer
  removeCollateral.index = index
  removeCollateral.amount = wadToDecimal(event.params.amount)
  removeCollateral.lpRedeemed = wadToDecimal(event.params.lpRedeemed)
  removeCollateral.isExitClaim = isExitClaim

  removeCollateral.blockNumber = event.block.number
  removeCollateral.blockTimestamp = event.block.timestamp
  removeCollateral.transactionHash = event.transaction.hash
  removeCollateral.save()
}

// For a marked lender this is a claim of quote from the bucket's exit escrow. The LP it redeems
// left the bucket when the queue funded it, and the amount is zero when the claim only clears
// funded LP too small to pay out.
export function handleRemoveQuoteToken(event: RemoveQuoteTokenEvent): void {
  const pool = loadPool(event.address)
  const index = event.params.index.toI32()
  recordLenderAction(event, pool, event.params.lender)
  const bucket = refreshLend(event, pool, index, event.params.lender)
  const isExitClaim = claimFromExitQueue(bucket, event.params.lender, event.params.amount, ZERO_BI, event.params.lpRedeemed)
  if (isExitClaim) bucket.save()

  const removeQuoteToken = new RemoveQuoteToken(eventId(event))
  removeQuoteToken.pool = pool.id
  removeQuoteToken.bucket = bucket.id
  removeQuoteToken.lender = event.params.lender
  removeQuoteToken.index = index
  removeQuoteToken.amount = wadToDecimal(event.params.amount)
  removeQuoteToken.lpRedeemed = wadToDecimal(event.params.lpRedeemed)
  removeQuoteToken.isExitClaim = isExitClaim

  removeQuoteToken.blockNumber = event.block.number
  removeQuoteToken.blockTimestamp = event.block.timestamp
  removeQuoteToken.transactionHash = event.transaction.hash
  removeQuoteToken.save()
}

// The lender's whole LP in the bucket joins the back of its exit queue. Until their claims have
// redeemed all of it they cannot add, move or transfer LP in this bucket, and their removals
// are claims from escrow.
export function handleMarkQuoteForWithdrawal(event: MarkQuoteForWithdrawalEvent): void {
  const index = event.params.index.toI32()
  const bucket = markLenderForWithdrawal(event, event.params.lender, index, event.params.lp, event.params.queueStart)

  const mark = new MarkQuoteForWithdrawal(eventId(event))
  mark.pool = bucket.pool
  mark.bucket = bucket.id
  mark.lender = event.params.lender
  mark.index = index
  mark.lp = wadToDecimal(event.params.lp)
  mark.queueStart = wadToDecimal(event.params.queueStart)

  mark.blockNumber = event.block.number
  mark.blockTimestamp = event.block.timestamp
  mark.transactionHash = event.transaction.hash
  mark.save()
}

function markLenderForWithdrawal(
  event: ethereum.Event,
  lender: Address,
  index: i32,
  lp: BigInt,
  queueStart: BigInt
): Bucket {
  const pool = loadPool(event.address)
  recordLenderAction(event, pool, lender)
  const bucket = refreshLend(event, pool, index, lender)
  openExitQueuePlace(pool, bucket, lender, lp, queueStart, event.block)
  bucket.save()
  return bucket
}

export function handleMarkForWithdrawal(event: MarkForWithdrawalEvent): void {
  const index = event.params.index.toI32()
  const bucket = markLenderForWithdrawal(event, event.params.lender, index, event.params.lp, event.params.queueStart)
  const mark = new MarkForWithdrawal(eventId(event))
  mark.pool = bucket.pool
  mark.bucket = bucket.id
  mark.lender = event.params.lender
  mark.marker = event.params.marker
  mark.index = index
  mark.lp = wadToDecimal(event.params.lp)
  mark.queueStart = wadToDecimal(event.params.queueStart)
  mark.blockNumber = event.block.number
  mark.blockTimestamp = event.block.timestamp
  mark.transactionHash = event.transaction.hash
  mark.save()
}

export function handleSetExitDelegates(event: SetExitDelegatesEvent): void {
  const pool = loadPool(event.address)
  recordLPManagement(pool, event.params.lender)
  const addresses = event.params.delegates
  const delegates: Bytes[] = []
  for (let i = 0; i < addresses.length; i++) {
    const address = addresses[i]
    delegates.push(address)
    const id = getPoolDelegateId(pool.id, event.params.lender, address)
    if (event.params.approved) {
      const approval = new ExitDelegate(id)
      approval.pool = pool.id
      approval.lender = event.params.lender
      approval.delegate = address
      approval.save()
    } else {
      store.remove("ExitDelegate", id.toHexString())
    }
  }
  const change = new SetExitDelegates(eventId(event))
  change.pool = pool.id
  change.lender = event.params.lender
  change.delegates = delegates
  change.approved = event.params.approved
  change.blockNumber = event.block.number
  change.blockTimestamp = event.block.timestamp
  change.transactionHash = event.transaction.hash
  change.save()
}

// An empty bucket forfeits unmarked LP and gives up the unfunded line. Marked lenders
// can still claim from escrow, including a zero-value claim that clears the mark.
export function handleBucketBankruptcy(event: BucketBankruptcyEvent): void {
  const pool = loadPool(event.address)
  updatePool(pool, event.block)
  pool.save()
  const index = event.params.index.toI32()
  const bucket = updateBucket(pool, index, event.block)
  startBankruptcyEpoch(bucket, event.block.number)
  bucket.bankruptcyTime = event.block.timestamp
  const contract = ERC20Pool.bind(event.address)
  // Keep a successful end-of-block read. If the external reader is unavailable,
  // the pool itself exposes the post-bankruptcy LP, assets, and exchange rate.
  // updateBucket already read t0 debt; its timestamp still dates the last full reader snapshot.
  if (!bucket.updatedAtBlockNumber.equals(event.block.number)) {
    const balances = contract.bucketInfo(event.params.index)
    bucket.lpb = wadToDecimal(balances.value0)
    bucket.collateral = wadToDecimal(balances.value1)
    bucket.deposit = wadToDecimal(balances.value2)
    bucket.exchangeRate = wadToDecimal(contract.bucketExchangeRate(event.params.index))
    bucket.balancesAtBlockNumber = event.block.number
  }
  // Bankruptcy may precede the mark that extended the tail. The pool prevents new LP in
  // this bucket for the rest of this timestamp, so its end-of-block queue bounds are exact.
  const queue = contract.lenderExit(event.params.index, Address.zero())
  advanceQueueHead(bucket, queue.getQueueHead_())
  advanceQueueTail(bucket, queue.getQueueTail_())
  bucket.save()

  const bankruptcy = new BucketBankruptcy(eventId(event))
  bankruptcy.pool = pool.id
  bankruptcy.bucket = bucket.id
  bankruptcy.index = index
  bankruptcy.lpForfeited = wadToDecimal(event.params.lpForfeited)
  bankruptcy.blockNumber = event.block.number
  bankruptcy.blockTimestamp = event.block.timestamp
  bankruptcy.transactionHash = event.transaction.hash
  bankruptcy.save()
}

// Older December pools swept only quote. In either case the assets come from
// the live bucket, independently of what remains in escrow.
export function handleLegacyExitRemainderToSurplus(event: LegacyExitRemainderToSurplusEvent): void {
  recordRemainder(event, event.params.index.toI32(), event.params.quote, ZERO_BI)
}

export function handleExitRemainderToSurplus(event: ExitRemainderToSurplusEvent): void {
  recordRemainder(event, event.params.index.toI32(), event.params.quote, event.params.collateral)
}

function recordRemainder(event: ethereum.Event, index: i32, quote: BigInt, collateral: BigInt): void {
  const pool = loadPool(event.address)
  setLenderCollateral(pool, pool.lenderCollateralWad.minus(collateral))
  updatePool(pool, event.block)
  pool.save()
  const bucket = updateBucket(pool, index, event.block)
  const remainder = new ExitRemainderToSurplus(eventId(event))
  remainder.pool = pool.id
  remainder.bucket = bucket.id
  remainder.index = index
  remainder.quote = wadToDecimal(quote)
  remainder.collateral = wadToDecimal(collateral)
  remainder.blockNumber = event.block.number
  remainder.blockTimestamp = event.block.timestamp
  remainder.transactionHash = event.transaction.hash
  remainder.save()
}

// The pool logs the unused escrow before the final claim or forfeiture.
// This residual excludes any payout, and the place is still open at this log.
export function handleExitEscrowToSurplus(event: ExitEscrowToSurplusEvent): void {
  const pool = loadPool(event.address)
  setLenderCollateral(pool, pool.lenderCollateralWad.minus(event.params.collateral))
  updatePool(pool, event.block)
  pool.save()
  const index = event.params.index.toI32()
  const bucket = updateBucket(pool, index, event.block)
  debitExitEscrow(bucket, event.params.quote, event.params.collateral)
  bucket.save()

  const sweep = new ExitEscrowToSurplus(eventId(event))
  sweep.pool = pool.id
  sweep.bucket = bucket.id
  sweep.index = index
  sweep.quote = wadToDecimal(event.params.quote)
  sweep.collateral = wadToDecimal(event.params.collateral)
  sweep.blockNumber = event.block.number
  sweep.blockTimestamp = event.block.timestamp
  sweep.transactionHash = event.transaction.hash
  sweep.save()
}

// Worth describes the value surrendered. Funding and both kinds of sweep
// have their own events, so this changes only the holder's place.
export function handleExitForfeited(event: ExitForfeitedEvent): void {
  const pool = loadPool(event.address)
  const index = event.params.index.toI32()
  recordLenderAction(event, pool, event.params.lender)
  const bucket = refreshLend(event, pool, index, event.params.lender)
  closeExitQueuePlace(bucket, event.params.lender)
  bucket.save()

  const forfeited = new ExitForfeited(eventId(event))
  forfeited.pool = pool.id
  forfeited.bucket = bucket.id
  forfeited.index = index
  forfeited.lender = event.params.lender
  forfeited.lp = wadToDecimal(event.params.lp)
  forfeited.worth = wadToDecimal(event.params.worth)
  forfeited.blockNumber = event.block.number
  forfeited.blockTimestamp = event.block.timestamp
  forfeited.transactionHash = event.transaction.hash
  forfeited.save()
}

// The front of a bucket's queue was funded, or given up. Emitted inside the call that brought
// quote or collateral to the bucket and before that call's own event, including the mark that
// created the place being funded, so it is not counted as an action of its own. It names no
// lender: a lender's funded LP is found from their ExitQueuePlace and the bucket's queueHead.
export function handleExitQueueFunded(event: ExitQueueFundedEvent): void {
  const pool = loadPool(event.address)
  updatePool(pool, event.block)
  pool.save()

  const index = event.params.index.toI32()
  const bucket = updateBucket(pool, index, event.block)
  fundExitQueue(bucket, event.params.quote, event.params.collateral, event.params.queueHead)
  bucket.save()

  const funded = new ExitQueueFunded(eventId(event))
  funded.pool = pool.id
  funded.bucket = bucket.id
  funded.index = index
  funded.lp = wadToDecimal(event.params.lp)
  funded.quote = wadToDecimal(event.params.quote)
  funded.collateral = wadToDecimal(event.params.collateral)
  funded.queueHead = wadToDecimal(event.params.queueHead)
  funded.queueStartWad = event.params.queueHead.minus(event.params.lp)
  funded.queueHeadWad = event.params.queueHead
  funded.cumulativeQuoteWad = bucket.fundedQuoteWad
  funded.cumulativeCollateralWad = bucket.fundedCollateralWad
  funded.isGiveUp = event.params.quote.isZero() && event.params.collateral.isZero()

  funded.blockNumber = event.block.number
  funded.blockTimestamp = event.block.timestamp
  funded.transactionHash = event.transaction.hash
  funded.save()
}

/*************************************/
/*** LP Management Event Handlers  ***/
/*************************************/

// Counts a call that sets who may receive a lender's LP against the pool and that lender, who is
// always the caller. Nothing the pool is read for changes, so the pool is not refreshed.
function recordLPManagement(pool: Pool, lender: Address): void {
  countPoolAction(pool)
  pool.save()
  incrementAccountTxCount(lender)
}

export function handleApproveLPTransferors(event: ApproveLPTransferorsEvent): void {
  const pool = loadPool(event.address)
  recordLPManagement(pool, event.params.lender)

  setLPTransferors(pool.id, event.params.lender, event.params.transferors, true)
}

export function handleRevokeLPTransferors(event: RevokeLPTransferorsEvent): void {
  const pool = loadPool(event.address)
  recordLPManagement(pool, event.params.lender)

  setLPTransferors(pool.id, event.params.lender, event.params.transferors, false)
}

export function handleIncreaseLPAllowance(event: IncreaseLPAllowanceEvent): void {
  const pool = loadPool(event.address)
  recordLPManagement(pool, event.params.owner)

  increaseAllowances(pool, event.params.owner, event.params.spender, event.params.indexes, event.params.amounts)
}

export function handleDecreaseLPAllowance(event: DecreaseLPAllowanceEvent): void {
  const pool = loadPool(event.address)
  recordLPManagement(pool, event.params.owner)

  decreaseAllowances(pool.id, event.params.owner, event.params.spender, event.params.indexes, event.params.amounts)
}

export function handleRevokeLPAllowance(event: RevokeLPAllowanceEvent): void {
  const pool = loadPool(event.address)
  recordLPManagement(pool, event.params.owner)

  clearAllowances(pool.id, event.params.owner, event.params.spender, event.params.indexes)
}

// The event gives the total LP transferred but not how much moved in each bucket, and it lists
// buckets where the owner had no LP. Each bucket is refreshed along with both lenders'
// positions in it. A nonzero transfer can be the first bucket touch in a block.
// The current pool's bucket projection needs that block's pending inflator.
//
// The transfer counts as an action on the pool but for neither lender's account: the call is
// made by the new owner or a transferor they approved, and the event does not say which.
export function handleTransferLP(event: TransferLPEvent): void {
  const pool = loadPool(event.address)
  countPoolAction(pool)
  if (!event.params.lp.isZero() && poolDeployment(pool).version == MULTI_TERM) updatePool(pool, event.block)
  pool.save()

  // A transfer can name any number of buckets, and each one refreshed costs several contract
  // reads. When no LP moved at all, no bucket or position changed and none is read.
  const indexes = event.params.indexes
  if (!event.params.lp.isZero()) {
    for (let i = 0; i < indexes.length; i++) {
      const bucket = updateBucket(pool, indexes[i].toI32(), event.block)
      updateLend(pool, bucket, event.params.owner, event.block)
      updateLend(pool, bucket, event.params.newOwner, event.block)
    }
  }

  // the pool deletes the owner's allowance to the new owner in every bucket named, with no event
  clearAllowances(pool.id, event.params.owner, event.params.newOwner, indexes)

  const transferLP = new TransferLP(eventId(event))
  transferLP.pool = pool.id
  transferLP.owner = event.params.owner
  transferLP.newOwner = event.params.newOwner
  transferLP.indexes = bigIntArrayToIntArray(indexes)
  transferLP.lp = wadToDecimal(event.params.lp)

  transferLP.blockNumber = event.block.number
  transferLP.blockTimestamp = event.block.timestamp
  transferLP.transactionHash = event.transaction.hash
  transferLP.save()
}

/*******************************/
/*** Borrower Event Handlers ***/
/*******************************/

// A loan event names its loan by the pool's loan id. A borrower can hold several loans, each in
// one bucket, and one call can touch two of them and emit several events:
//
//   repayDebt    ExitQueueFunded*, LoanClosed*, RepayDebt
//   drawDebt     LoanClosed (when it replaces a debt-free loan), DrawDebt
//   moveLoan     ExitQueueFunded*, MoveLoan, LoanClosed*
//   improveLoan  ExitQueueFunded*, MoveLoan, ImproveLoan (older pools close the old id)
//   renewLoan    ExitQueueFunded*, MoveLoan, LoanClosed, RepayDebt*
//   callLoans    all LoanClosed, funding and sweeps per bucket, then one LoanCalled per loan
//
// (* when it applies.) Each handler refreshes what its own event names, so no handler depends
// on another having run first, except that a loan must have been introduced by an earlier
// DrawDebt or MoveLoan.

// Counts an action on a borrower's loans and refreshes the pool. The caller saves the pool once
// it has refreshed the loans, because that can change the pool's count of loans with debt.
function beginLoanAction(event: ethereum.Event, pool: Pool, borrower: Address): void {
  countPoolAction(pool)
  updatePool(pool, event.block)
  incrementAccountTxCount(borrower)
}

// Opens a loan (amountBorrowed is not zero), or pledges collateral to an existing one.
export function handleDrawDebt(event: DrawDebtEvent): void {
  const pool = loadPool(event.address)
  beginLoanAction(event, pool, event.params.borrower)
  setPledgedCollateral(pool, pool.pledgedCollateralWad.plus(event.params.collateralPledged))

  const bucket = updateBucket(pool, event.params.bucketIndex.toI32(), event.block)
  let loan = Loan.load(getLoanEntityId(pool.id, event.params.loanId))
  if (loan == null) {
    loan = createLoan(pool, event.params.loanId, bucket, event.block)
  }
  refreshLoan(pool, loan, event.block)
  loan.save()
  pool.save()

  const drawDebt = new DrawDebt(eventId(event))
  drawDebt.pool = pool.id
  drawDebt.loan = loan.id
  drawDebt.bucket = bucket.id
  drawDebt.borrower = event.params.borrower
  drawDebt.amountBorrowed = wadToDecimal(event.params.amountBorrowed)
  drawDebt.collateralPledged = wadToDecimal(event.params.collateralPledged)

  drawDebt.blockNumber = event.block.number
  drawDebt.blockTimestamp = event.block.timestamp
  drawDebt.transactionHash = event.transaction.hash
  drawDebt.save()
}

// A paid renewal emits three consecutive logs for the same source loan:
// MoveLoan, LoanClosed, RepayDebt. Only the move counts as an action. Look
// back by transaction hash and log index so other multicall actions still count.
function isRenewalPayment(event: RepayDebtEvent, loan: Loan): boolean {
  const index = event.logIndex.toI32()
  if (index < 2 || !event.params.collateralPulled.isZero() || event.params.quoteRepaid.isZero()) return false
  const close = LoanClosed.load(event.transaction.hash.concatI32(index - 1))
  if (close == null || !close.deleted || !close.loan.equals(loan.id)) return false
  const move = MoveLoan.load(event.transaction.hash.concatI32(index - 2))
  if (move == null) return false
  // Loan ids in the store include the pool address.
  return move.fromLoan.equals(loan.id) && !move.toLoan.equals(loan.id)
    && move.fromBucket.equals(move.toBucket) && move.debtMoved.gt(ZERO_BD)
}

export function handleRepayDebt(event: RepayDebtEvent): void {
  const pool = loadPool(event.address)
  const loan = loadLoan(pool, event.params.loanId)
  if (!isRenewalPayment(event, loan)) beginLoanAction(event, pool, event.params.borrower)
  setPledgedCollateral(pool, pool.pledgedCollateralWad.minus(event.params.collateralPulled))

  const bucket = updateBucket(pool, event.params.bucketIndex.toI32(), event.block)
  refreshLoan(pool, loan, event.block)
  loan.save()
  pool.save()

  const repayDebt = new RepayDebt(eventId(event))
  repayDebt.pool = pool.id
  repayDebt.loan = loan.id
  repayDebt.bucket = bucket.id
  repayDebt.borrower = event.params.borrower
  repayDebt.quoteRepaid = wadToDecimal(event.params.quoteRepaid)
  repayDebt.collateralPulled = wadToDecimal(event.params.collateralPulled)

  repayDebt.blockNumber = event.block.number
  repayDebt.blockTimestamp = event.block.timestamp
  repayDebt.transactionHash = event.transaction.hash
  repayDebt.save()
}

// An improvement keeps the id. Other debt moves open a loan, in the same
// bucket for a renewal, where debtMoved already excludes any repayment.
export function handleMoveLoan(event: MoveLoanEvent): void {
  const pool = loadPool(event.address)
  beginLoanAction(event, pool, event.params.borrower)

  const fromBucket = updateBucket(pool, event.params.fromBucketIndex.toI32(), event.block)
  const toBucket = updateBucket(pool, event.params.toBucketIndex.toI32(), event.block)

  const fromLoan = loadLoan(pool, event.params.fromLoanId)
  const toId = getLoanEntityId(pool.id, event.params.toLoanId)
  if (fromLoan.id.equals(toId)) {
    // Apply each improvement even if a read earlier in this block already saw
    // the final state. A later deletion zeros loanDetails, and LoanCalled
    // relies on this bucket because the event itself omits the index.
    fromLoan.bucket = toBucket.id
    fromLoan.bucketIndex = toBucket.bucketIndex
    fromLoan.expiry = event.block.timestamp.plus(pool.loanTerm)
  } else {
    let toLoan = Loan.load(toId)
    if (toLoan == null) {
      toLoan = createLoan(pool, event.params.toLoanId, toBucket, event.block)
      toLoan.movedFrom = fromLoan.id
    }
    refreshLoan(pool, toLoan, event.block)
    toLoan.save()
  }
  refreshLoan(pool, fromLoan, event.block)
  fromLoan.save()
  pool.save()

  const moveLoan = new MoveLoan(eventId(event))
  moveLoan.pool = pool.id
  moveLoan.borrower = event.params.borrower
  moveLoan.fromLoan = fromLoan.id
  moveLoan.toLoan = toId
  moveLoan.fromBucket = fromBucket.id
  moveLoan.toBucket = toBucket.id
  moveLoan.debtMoved = wadToDecimal(event.params.debtMoved)
  moveLoan.collateralMoved = wadToDecimal(event.params.collateralMoved)

  moveLoan.blockNumber = event.block.number
  moveLoan.blockTimestamp = event.block.timestamp
  moveLoan.transactionHash = event.transaction.hash
  moveLoan.save()
}

// MoveLoan already updated the loan. Keep the caller without counting another action.
export function handleImproveLoan(event: ImproveLoanEvent): void {
  const pool = loadPool(event.address)
  const improveLoan = new ImproveLoan(eventId(event))
  improveLoan.pool = pool.id
  improveLoan.caller = event.params.caller
  improveLoan.fromLoan = getLoanEntityId(pool.id, event.params.fromLoanId)
  improveLoan.toLoan = getLoanEntityId(pool.id, event.params.toLoanId)

  improveLoan.blockNumber = event.block.number
  improveLoan.blockTimestamp = event.block.timestamp
  improveLoan.transactionHash = event.transaction.hash
  improveLoan.save()
}

// Emitted within the action that cleared the loan's debt or deleted it, so it is not counted as
// an action of its own. It can come before that action's own event.
export function handleLoanClosed(event: LoanClosedEvent): void {
  const pool = loadPool(event.address)
  updatePool(pool, event.block)
  const loan = loadLoan(pool, event.params.loanId)
  refreshLoan(pool, loan, event.block)
  loan.save()
  pool.save()

  const loanClosed = new LoanClosed(eventId(event))
  loanClosed.pool = pool.id
  loanClosed.loan = loan.id
  loanClosed.borrower = event.params.borrower
  loanClosed.deleted = event.params.deleted

  loanClosed.blockNumber = event.block.number
  loanClosed.blockTimestamp = event.block.timestamp
  loanClosed.transactionHash = event.transaction.hash
  loanClosed.save()
}

// The event names neither the borrower nor the bucket; both come from the Loan.
export function handleLoanCalled(event: LoanCalledEvent): void {
  const pool = loadPool(event.address)
  const loan = loadLoan(pool, event.params.loanId)
  beginLoanAction(event, pool, Address.fromBytes(loan.borrower))

  // The lenders', caller's and surplus shares all leave the loan. The lenders' share goes to
  // the loan's bucket; the borrower's remainder, if any, stays on the loan.
  const paid = event.params.lenderCollateral.plus(event.params.callerCollateral).plus(event.params.surplusCollateral)
  setPledgedCollateral(pool, pool.pledgedCollateralWad.minus(paid))
  setLenderCollateral(pool, pool.lenderCollateralWad.plus(event.params.lenderCollateral))

  const bucket = updateBucket(pool, loan.bucketIndex, event.block)
  refreshLoan(pool, loan, event.block)
  loan.call = eventId(event)
  loan.save()
  pool.save()

  const loanCalled = new LoanCalled(eventId(event))
  loanCalled.pool = pool.id
  loanCalled.loan = loan.id
  loanCalled.bucket = bucket.id
  loanCalled.borrower = loan.borrower
  loanCalled.caller = event.params.caller
  loanCalled.debt = wadToDecimal(event.params.debt)
  loanCalled.lenderCollateral = wadToDecimal(event.params.lenderCollateral)
  loanCalled.callerCollateral = wadToDecimal(event.params.callerCollateral)
  loanCalled.surplusCollateral = wadToDecimal(event.params.surplusCollateral)

  loanCalled.blockNumber = event.block.number
  loanCalled.blockTimestamp = event.block.timestamp
  loanCalled.transactionHash = event.transaction.hash
  loanCalled.save()
}

export function handleSetBorrowerDelegates(event: SetBorrowerDelegatesEvent): void {
  const pool = loadPool(event.address)
  countPoolAction(pool)
  pool.save()
  incrementAccountTxCount(event.params.borrower)

  const addresses = event.params.delegates
  setBorrowerDelegates(pool.id, event.params.borrower, addresses, event.params.approved)

  const delegates: Bytes[] = []
  for (let i = 0; i < addresses.length; i++) {
    delegates.push(addresses[i])
  }
  const setDelegates = new SetBorrowerDelegates(eventId(event))
  setDelegates.pool = pool.id
  setDelegates.borrower = event.params.borrower
  setDelegates.delegates = delegates
  setDelegates.approved = event.params.approved

  setDelegates.blockNumber = event.block.number
  setDelegates.blockTimestamp = event.block.timestamp
  setDelegates.transactionHash = event.transaction.hash
  setDelegates.save()
}

/**************************************/
/*** Surplus Auction Event Handlers ***/
/**************************************/

// The pool sells its surplus quote and its surplus collateral in two separate auctions, for AJNA
// that is burned. Neither a kick nor a take accrues interest, so the pool's readers project it
// from the last update; the pool is refreshed for its balances and surplus all the same.

// Counts a kick or a take against the pool and whoever performed it, and refreshes the pool.
// The caller saves the pool.
function beginAuctionAction(event: ethereum.Event, pool: Pool, actor: Address): void {
  countPoolAction(pool)
  updatePool(pool, event.block)
  incrementAccountTxCount(actor)
}

export function handleKickQuoteSurplusAuction(event: KickQuoteSurplusAuctionEvent): void {
  const pool = loadPool(event.address)
  beginAuctionAction(event, pool, event.params.kicker)
  kickSurplusAuction(
    event,
    pool,
    SURPLUS_QUOTE,
    event.params.kicker,
    event.params.lot,
    event.params.rolledOver,
    event.params.auctionPrice
  )
  pool.save()
}

export function handleTakeQuoteSurplus(event: TakeQuoteSurplusEvent): void {
  const pool = loadPool(event.address)
  beginAuctionAction(event, pool, event.params.taker)
  takeSurplus(
    event,
    pool,
    SURPLUS_QUOTE,
    event.params.taker,
    event.params.amount,
    event.params.ajnaBurned,
    event.params.lotRemaining,
    event.params.auctionPrice
  )
  pool.save()
}

export function handleKickCollateralSurplusAuction(event: KickCollateralSurplusAuctionEvent): void {
  const pool = loadPool(event.address)
  beginAuctionAction(event, pool, event.params.kicker)
  kickSurplusAuction(
    event,
    pool,
    SURPLUS_COLLATERAL,
    event.params.kicker,
    event.params.lot,
    event.params.rolledOver,
    event.params.auctionPrice
  )
  pool.save()
}

export function handleTakeCollateralSurplus(event: TakeCollateralSurplusEvent): void {
  const pool = loadPool(event.address)
  beginAuctionAction(event, pool, event.params.taker)
  takeSurplus(
    event,
    pool,
    SURPLUS_COLLATERAL,
    event.params.taker,
    event.params.amount,
    event.params.ajnaBurned,
    event.params.lotRemaining,
    event.params.auctionPrice
  )
  pool.save()
}

/***************************/
/*** Pool Event Handlers ***/
/***************************/

// The loan is repaid within the same call, so the pool's balances are unchanged and it is not
// refreshed.
export function handleFlashloan(event: FlashloanEvent): void {
  const pool = loadPool(event.address)
  const token = event.params.token
  const isQuote = token.equals(pool.quoteToken)
  if (!isQuote && !token.equals(pool.collateralToken)) {
    // a pool only lends its own quote and collateral tokens, which were stored when it was created
    log.critical("handleFlashloan: pool {} lent token {}, which is not one of its tokens", [
      pool.id.toHexString(),
      event.params.token.toHexString()
    ])
    return
  }

  // Flashloan emits native units. The scale belongs to this pool instance.
  const scale = isQuote ? pool.quoteTokenScale : pool.collateralScale
  const amount = wadToDecimal(event.params.amount.times(scale))
  if (isQuote) {
    pool.quoteTokenFlashloaned = pool.quoteTokenFlashloaned.plus(amount)
  } else {
    pool.collateralFlashloaned = pool.collateralFlashloaned.plus(amount)
  }
  countPoolAction(pool)
  pool.save()

  const flashloan = new Flashloan(eventId(event))
  flashloan.pool = pool.id
  flashloan.token = token
  flashloan.borrower = event.params.receiver
  flashloan.amount = amount

  flashloan.blockNumber = event.block.number
  flashloan.blockTimestamp = event.block.timestamp
  flashloan.transactionHash = event.transaction.hash
  flashloan.save()
}

// Emitted after an action when it changed the stored borrow rate, so it is not counted as an
// action of its own.
export function handleUpdateInterestRate(event: UpdateInterestRateEvent): void {
  const pool = loadPool(event.address)
  updatePool(pool, event.block)
  if (!pool.updatedAtBlockNumber.equals(event.block.number)) {
    // The pool could not be read in this block, but the event still gives the rate it stored.
    // The lend rate follows it, at the utilization last read.
    pool.borrowRate = wadToDecimal(event.params.newRate)
    pool.lendRate = lendRate(event.params.newRate, decimalToWad(pool.utilization))
  }
  pool.save()

  const updateInterestRate = new UpdateInterestRate(eventId(event))
  updateInterestRate.pool = pool.id
  updateInterestRate.oldBorrowRate = wadToDecimal(event.params.oldRate)
  updateInterestRate.newBorrowRate = wadToDecimal(event.params.newRate)

  updateInterestRate.blockNumber = event.block.number
  updateInterestRate.blockTimestamp = event.block.timestamp
  updateInterestRate.transactionHash = event.transaction.hash
  updateInterestRate.save()
}

// Emitted within an action whose interest accrual or rate update reverted; the action itself
// went ahead, so it is not counted as an action of its own.
export function handleInterestUpdateFailure(event: InterestUpdateFailureEvent): void {
  const pool = loadPool(event.address)
  pool.interestUpdateFailures = pool.interestUpdateFailures.plus(ONE_BI)
  updatePool(pool, event.block)
  pool.save()

  const interestUpdateFailure = new InterestUpdateFailure(eventId(event))
  interestUpdateFailure.pool = pool.id

  interestUpdateFailure.blockNumber = event.block.number
  interestUpdateFailure.blockTimestamp = event.block.timestamp
  interestUpdateFailure.transactionHash = event.transaction.hash
  interestUpdateFailure.save()
}
