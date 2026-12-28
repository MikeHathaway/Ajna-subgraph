# Moving to the Ajna v3 subgraph

## Updating an existing v3 client

The subgraph supports [three deployed contract revisions](./README.md#deployments). Use `pool.factory.poolVersion` to choose the corresponding contract ABI. Regenerate GraphQL client types before switching to the new schema.

| Field | `da4d2560` and `e7661ccc` | `c31e2286` |
| --- | --- | --- |
| `PoolFactory.loanTerm` | Fixed term in seconds | Null |
| `Pool.loanTerm`, `PoolCreated.loanTerm` | From the factory | From the creation event |
| `Lend.depositTime`, `PositionLend.depositTime` | Recorded timestamp | Null |
| `Loan.lenderClaim`, `Loan.stopInflator`, `Loan.skipped` | Null | Most recent claim snapshot |
| `Bucket.projectedDeposit`, `Bucket.projectedLent` | Null | Most recent pending-interest projection |

Allow nulls for `PoolFactory.loanTerm`, `Lend.depositTime` and `PositionLend.depositTime`. A null deposit time means the contract has no timestamp to report. `Pool.loanTerm` remains required. A single factory can now have several pools for the same pair, so include the term in discovery and cache keys, or use the pool address. The NFT key remains manager address plus token ID.

On the multi-term deployment, `lenderInfo` and `getPositionInfo` return LP alone. `getAllPositionInfo` returns indexes and LP balances. `PoolInfoUtils.callLoanPreview` places caller collateral before surplus collateral, reversing their order from December 7. Decode with the matching ABI.

## Moving from v2

The v3 subgraph is a separate deployment. See the [schema comparison](./README.md#differences-from-the-v2-schema) for the full list of changes.

- **One subgraph per network.** A deployment indexes the configured factories. Filter by factory, collateral token, quote token and loan term.
- **Use fields for lookups.** IDs use raw bytes and separators. Find a bucket by `pool` and `bucketIndex`, a lend by `pool`, `bucketIndex` and `lender`, a loan by `pool` and `loanId`, and a position by `positionManager` and `tokenId`. Use lowercase addresses.
- **Check freshness.** Reads return end-of-block state when an event triggers a refresh. `updatedAtBlockNumber` dates the last full read. Projected balances, lender claims and NFT valuations each have their own observation block. Events and interest accrual can make snapshots stale.
- **Debt is in t0 terms.** `pool.t0debt`, `bucket.t0debt` and `loan.t0debt` exclude inflator growth. Multiply by the current inflator to estimate borrower debt. The v2 meaning of `pool.t0debt` is now `pool.debt`.

## What replaces what

| v2 | v3 |
| --- | --- |
| `pool.lup`, `hpb`, `htp` and their indexes | Gone. A loan is priced by its own bucket: `loan.bucket.bucketPrice`. |
| `pool.reserves`, `claimableReserves`, `claimableReservesRemaining` | `quoteSurplus`, `quoteSurplusClaimable`, `quoteSurplusLotRemaining`, and the same three for collateral |
| `pool.actualUtilization`, `targetUtilization` | `utilization`. The target is a constant of the rate curve. |
| `pool.borrowFeeRate`, `depositFeeRate`, `minDebtAmount`, `maxBorrower`, `totalInterestEarned` | Gone |
| `pool.reserveAuctions`, `burnEpoch`, `ReserveAuction` | `pool.surplusAuctions`, with `quoteSurplusAuction` and `collateralSurplusAuction` pointing at the latest of each kind. A `SurplusAuction` is identified by its kick time. |
| `ReserveAuctionKick`, `ReserveAuctionTake` | `SurplusAuctionKick`, `SurplusAuctionTake`, each with a `kind` |
| `pool.liquidationAuctions`, `totalBondEscrowed`, `loan.inLiquidation`, `loan.liquidationAuction` | Gone. A loan that expires or falls under 1.05 collateralization is called in one step: `LoanCalled`, and `loan.call`. |
| `Kick`, `Take`, `BucketTake`, `Settle`, `AuctionSettle`, `BondWithdrawn`, `LoanStamped` | Gone |
| `BucketBankruptcy` | Only `e7661ccc` records forfeited live LP. Previously funded claims survive. |
| One `Loan` per borrower in a pool, removed when repaid | One per loan id, kept after it closes. Filter on `status`: `Active`, `DebtFree` or `Closed`. |
| `loan.t0Np` | Gone. `loan.expiry` and `loan.bucket` decide when a loan can be called. |
| `account.pools`, `kicks`, `takes`, `settles`, `reserveAuctions` | Gone. `account.lends`, `loans`, `positions` and `exitQueuePlaces` remain or are new. |
| `position(id: <token id>)`, `position.indexes` | `positions(where: { positionManager, tokenId })`, `position.lends`. Each factory has its own PositionManager, and token ids repeat across them. |
| `position.tokenURI` | Not stored. Read it from the PositionManager. |
| Withdrawing from a bucket whose quote is lent out | Query `ExitQueuePlace` and the bucket's `queueHeadWad`, `queueTailWad`, `escrowQuote` and `escrowCollateral`. `RemoveQuoteToken` and `RemoveCollateral` expose `isExitClaim`. |
| `lup` on `AddQuoteToken`, `MoveQuoteToken`, `RemoveQuoteToken`, `DrawDebt`, `RepayDebt` | Gone |
| `token.name`, `token.symbol` | Cut to 128 characters. `unknown` when the token gives neither. |
| `token.decimals` | Derived from its first pool's scale. The new factory requires 6 to 18 decimals. Use the pool’s `quoteTokenScale` or `collateralScale` to convert raw units for that pool. `token.totalSupply` and `token.tokenType` are gone. |
| ERC721 pools | Not in this subgraph |
| The grant fund, AJNA delegation, the burn wrapper | Indexed on a network that has them: see [The grant fund](#the-grant-fund) |

## The grant fund

The grant fund, the AJNA token and the burn wrapper are the same contracts as before, and most queries carry over: the entities keep their names, and the lists that became derived fields are queried the same way. What follows is what does not carry over.

Field names:

| v2 | v3 |
| --- | --- |
| `Proposal.id` built from the proposal id, lowest byte first | The proposal id as 32 bytes, highest byte first. Or filter: `proposals(where: { proposalId: "..." })`. |
| `DistributionPeriodVote.initialScreeningStageVotingPowerRecordedPostVote` | `screeningVotingPower` |
| `DistributionPeriodVote.remainingScreeningStageVotingPowerRecordedPostVote` | `screeningVotingPower` less `screeningVotesCast` |
| `DistributionPeriodVote.initialFundingStageVotingPowerRecordedPostVote` | `fundingVotingPower` |
| `DistributionPeriodVote.remainingFundingStageVotingPowerRecordedPostVote` | `fundingRemainingVotingPower` |
| `DelegateRewardClaimed.delegateeAddress_`, `rewardClaimed_` | `delegatee`, `rewardClaimed` (now a decimal number of AJNA) |
| `FundedSlateUpdated.distributionId_`, `fundedSlateHash_` | `distribution`, `fundedSlate` |
| `FundTreasury.amount` in the token's smallest unit | A decimal number of AJNA |
| `ProposalCreated.targets`, `values`, `signatures`, `calldatas`, `description` | `proposal.params` and `proposal.description` |
| `VoteCast.voter`, `proposalId` | Still there, with `proposal`, `stage` and the `screeningVote` or `fundingVote` the vote added to |
| `BurnWrap.wrapper` | `BurnWrap.account` |
| `Account.proposalsExecuted` | Gone: the fund does not record who executed a proposal. `proposal.executed` says whether it was. |

Values that differ from what the v2 subgraph serves for the same history:

- `GrantFund.treasury` is the fund's own treasury: AJNA that no distribution period has set aside. A delegate reward or an executed proposal is paid out of a period's funds and does not change it.
- `DistributionPeriod.fundsAvailable` is what the fund set aside: 3% of the treasury as it was before the period's funds were taken out of it.
- `DistributionPeriod.screeningVotesCast` is in whole votes, like every other vote count.
- `DistributionPeriod.delegationRewardsClaimed` counts a reward in the period it was earned in, which the event names. Rewards are claimed after a period ends, so that is usually not the period current at the time.
- `DistributionPeriod.fundingVotePowerUsed` is the funding voting power the period's voters have spent. `fundingVotePowerCast` is new, and is the figure the fund divides delegate rewards by.
- `DistributionPeriodVote`'s voting power fields are the fund's own figures for the voter. The funding fields are 0 until the voter's first funding vote, as they are in the fund.
- `FundingVote.votingPowerUsed` is the cost of the voter's votes on the proposal: the square of their total.
- `ScreeningVote.votesCast`, `FundingVote.votesCast` and `Account.proposalsCreated` list their entries.
- `Account.delegatedTo` is null for an account that took its delegation back.
- A vote in the last block of a screening stage is a screening vote.

A distribution period with its proposals and the leading slate:

```graphql
{
  distributionPeriods(where: { distributionId: "11" }) {
    startBlock
    screeningStageEndBlock
    fundingStageEndBlock
    endBlock
    fundsAvailable
    screeningVotesCast
    fundingVotePowerUsed
    proposals(orderBy: screeningVotesReceived, orderDirection: desc) {
      proposalId
      description
      totalTokensRequested
      screeningVotesReceived
      fundingVotesReceived
      executed
      params { recipient tokensRequested }
    }
    topSlate { proposals { proposalId } totalTokensRequested }
  }
}
```

What an account has done in the grant fund, and whom its votes are delegated to:

```graphql
{
  account(id: "0x70997970c51812dc3a010c7d01b50e0d17dc79c8") {
    delegatedTo { id }
    delegatedFrom { id }
    tokensDelegated
    rewardsClaimed
    distributionPeriodVotes {
      distribution { distributionId }
      screeningVotingPower
      screeningVotesCast
      fundingVotingPower
      fundingRemainingVotingPower
      hasClaimedReward
      rewardClaimed
      fundingVotes { proposal { proposalId } totalVotesCast votingPowerUsed }
    }
  }
}
```

## Queries

Use these examples with the v3 schema. Supply lowercase addresses and pass `BigInt` values such as terms in seconds as decimal strings.

### Find a pool by pair and term

```graphql
query PoolByTerm {
  pools(where: {
    factory: "0x507d2e71dee98b252be3e66baa08837d4e8f7e36"
    collateralToken: "0x0596d685207276911aa779b0894ebc7f8bb1c9bf"
    quoteToken: "0x7b59b23c89b4b1da37c1e0fad0e21db91820d440"
    loanTerm: "2592000"
  }) {
    id
    factory { id poolVersion loanTerm }
    loanTerm
    txCount
    collateralToken { id symbol decimals }
    quoteToken { id symbol decimals }
  }
}
```

This query selects the 30-day tWETH/tUSDC pool at the [Sepolia checkpoint](./README.md#deploying). Use `"604800"` for a 7-day term. Verify discovery against `deployedPool(collateral, quote, term)` on a multi-term factory and `loanTerm()` on the pool.

### Check deposits, debt and rates

```graphql
{
  pool(id: "0xf2da177582285417b3df1d95dfbd47713b978c43") {
    poolSize
    debt
    t0debt
    inflator
    utilization
    borrowRate
    lendRate
    loansCount
    pledgedCollateralWad
    lenderCollateralWad
    quoteSurplus
    quoteSurplusClaimable
    collateralSurplus
    totalAjnaBurned
    updatedAtBlockNumber
  }
  buckets(where: { pool: "0xf2da177582285417b3df1d95dfbd47713b978c43" }) {
    bucketIndex
    deposit
    balancesAtBlockNumber
    projectedDeposit
    projectedLent
    projectedAtBlockNumber
  }
}
```

`poolSize` follows `depositSize()` and excludes escrow. It can exceed the bucket sum because borrowers still owe interest after lender cutoffs. `lendRate` estimates nominal annual earnings as `borrowRate × 0.96 × utilization`. A rate update can be newer than the pool snapshot. `Bucket.deposit` includes interest through the last checkpoint. `projectedDeposit` and `projectedLent` include pending interest at `projectedAtBlockNumber`. Use `PoolInfoUtils.bucketLendable(pool, index)` at the query block for maturity and available lending capacity.

### Check a lender's current positions and exits

The active epoch filter retains ordinary LP and preserves marked claims from retired epochs.

```graphql
{
  account(id: "0x70997970c51812dc3a010c7d01b50e0d17dc79c8") {
    lends(where: { or: [{ epoch_: { active: true } }, { marked: true }] }) {
      epoch { active }
      pool { id factory { poolVersion } }
      bucketIndex
      depositTime
      lpb
      lpbValueInQuote
      quoteValueSource
      updatedAtBlockNumber
      marked
      bucket { bucketPrice exchangeRate }
    }
    exitQueuePlaces {
      pool { id }
      bucketIndex
      bucket {
        id
        queueHeadWad
        queueTailWad
        markedLenders
        escrowQuoteWad
        escrowCollateralWad
      }
      queueStartWad
      lpbWad
      claimedQuoteWad
      claimedCollateralWad
    }
  }
}
```

`quoteValueSource` identifies the reader used at `updatedAtBlockNumber`. If it equals the pool address, the fallback used checkpointed balances. Both December readers include interest pending at the observation block. November uses checkpointed interest. A lender's value includes funded worth as of its last refresh. Funding can change that worth before another event names the lender.

Only the December 7 revision retires epochs on bankruptcy. Unmarked lender rows and NFT rows from retired epochs are historical snapshots. A marked row from a retired epoch has zero live LP and retains its exit claim. A later deposit can replace a historical row under the same ID.

For each returned exit place, compute the LP its queue has passed in units of 1e-18 LP. The GraphQL `BigInt` fields arrive as strings.

```js
const head = BigInt(place.bucket.queueHeadWad)
const start = BigInt(place.queueStartWad)
const remaining = BigInt(place.lpbWad)
const passed = head > start ? head - start : 0n
const passedLpWad = passed < remaining ? passed : remaining
```

Passed LP includes zero-worth segments. An equal queue head and tail can coexist with unclaimed escrow. For `c31e2286`, each token has its own entitlement. The following query retrieves the checkpoints for one bucket. Page through the results for a long queue.

```graphql
query Funding($bucket: Bytes!, $after: BigInt!) {
  exitQueueFundeds(
    where: { bucket_: { id: $bucket }, queueHeadWad_gt: $after }
    orderBy: queueHeadWad
    orderDirection: asc
  ) {
    queueStartWad
    queueHeadWad
    cumulativeQuoteWad
    cumulativeCollateralWad
  }
}
```

Use the returned `bucket.id` for `$bucket`. Start with `$after` equal to `"0"` and pass the last `queueHeadWad` on the next page. Pin all pages and the holder query to the same block. For each token, the cumulative amount at a point in a segment is the previous cumulative amount plus `floor(segmentAmount × offset / segmentLength)`. Use integer WAD throughout. Subtract the cumulative amount at `start` from the amount at `start + passedLpWad`, then subtract the corresponding `claimedQuoteWad` or `claimedCollateralWad`. This gives the funded balance before token-unit rounding.

For an actual payout on `c31e2286`, call `pool.previewExitClaim(lender, index, maxAmount, collateral)` at the same block. Use `false` for quote and `true` for collateral. It returns the payout, LP burned, forgiven worth and whether the lender remains marked. A claim can pay a token without burning LP, or clear dust with zero payment. `ExitForfeited.worth` is surrendered value. `ExitEscrowToSurplus` removes unused escrow and excludes the final payout. `ExitRemainderToSurplus` leaves the live bucket.

For historical withdrawals, query `markQuoteForWithdrawals` for November and `markForWithdrawals` for both December versions. `marker` identifies the caller and `lender` owns the place on December pools. Use receipt log order within a block. For older versions use the deployment's `PoolInfoUtils.lenderExitClaimable(pool, index, lender)` to preview maximum claims of each token.

### Follow loans and calls

`Active` selects loans with debt. `DebtFree` loans still hold collateral and `Closed` loans are historical. An expired or undercollateralized loan with debt can be called. Use `PoolInfoUtils.loanStatus(pool, loanId)` at the query block for the contract's rounding and current interest.

```graphql
{
  loans(where: { pool: "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3", status: Active }, orderBy: expiry) {
    loanId
    borrower
    expiry
    t0debt
    collateralPledged
    bucket { bucketIndex bucketPrice }
    pool { inflator updatedAtBlockNumber }
    stopInflator
    skipped
    lenderClaim
    claimInflator
    claimAtBlockNumber
  }
}
```

`lenderClaim` measures the lenders' claim at `claimInflator`. `stopInflator` is the cutoff and `skipped` is the inflator growth missed before earning resumed. If a read fails, the previous claim and `claimAtBlockNumber` remain. The fields are null before a successful active-loan snapshot. With no debt on `c31e2286`, the claim is zero and `claimInflator` is null.

To filter active loans already past their term, use `expiry_lt` with a Unix timestamp.

```graphql
{
  loans(where: { status: Active, expiry_lt: "1760000000" }) {
    pool { id }
    loanId
    expiry
  }
}
```

On `c31e2286`, improvements keep the same ID, change the bucket and reset expiry. The original creation block stays fixed. `inflatorAtDraw` is the last observed draw inflator, null if the loan was opened and deleted within one block. A renewal opens a successor in the same bucket. Its `MoveLoan.debtMoved` already excludes any `RepayDebt` on the old loan. Use `movedFrom` to follow the history.

```graphql
{
  loans(where: { pool: "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3", borrower: "0x90f79bf6eb2c4f870365e785982e1f101e93b906" }, orderBy: counter) {
    loanId
    status
    bucketIndex
    t0debt
    collateralPledged
    inflatorAtDraw
    movedFrom { loanId }
    call { caller debt lenderCollateral callerCollateral surplusCollateral }
    closedAtTimestamp
  }
}
```

### Surplus auctions

Takes are accepted for 72 hours after `kickTime`, and the price halves every hour from `startingPrice`.

```graphql
{
  pool(id: "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3") {
    quoteSurplusAuction { kickTime lot lotRemaining startingPrice lastTakePrice ajnaBurned }
    collateralSurplusAuction { kickTime lot lotRemaining startingPrice lastTakePrice ajnaBurned }
  }
}
```

### NFT positions

A manager can hold LP for multiple NFTs in the same bucket. `PositionLend.lpbValueInQuote` uses checkpointed balances at `quoteValueUpdatedAtBlockNumber`. On the new contracts it uses full-precision bucket inputs when available. An NFT's `depositTime` is null on `c31e2286`.

```graphql
{
  positions(where: { owner: "0x23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f" }) {
    tokenId
    positionManager { id }
    pool { id }
    lends(where: { epoch_: { active: true } }) {
      bucketIndex
      lpb
      quoteValueUpdatedAtBlockNumber
      lpbValueInQuote
      depositTime
    }
  }
}
```

For one position, supply the manager's address as well as the token ID.

```graphql
{
  positions(where: { positionManager: "0x0b306bf915c4d645ff596e518faf3f9669b97016", tokenId: "1" }) {
    owner
    pool { id }
    lends(where: { epoch_: { active: true } }) { bucketIndex lpb }
  }
}
```

### Recent loan calls

Each `LoanCalled` names one loan's payout, including calls made as a batch. Any borrower remainder stays on the loan. `txCount` counts each called loan, each forfeiture and each renewal once. See [action counts](./README.md#where-state-comes-from) for details.

```graphql
{
  loanCalleds(where: { pool: "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3" }, orderBy: blockNumber, orderDirection: desc, first: 20) {
    loan { loanId }
    borrower
    caller
    debt
    lenderCollateral
    callerCollateral
    surplusCollateral
    blockTimestamp
  }
}
```
