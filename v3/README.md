# Ajna v3 Subgraph

Subgraph for [Ajna v3](https://github.com/ajna-finance/ajna-v3). This package has its own manifest, schema, ABIs, mappings and tests, independent of the v2 subgraph in the repository root.

See [MIGRATING.md](./MIGRATING.md) for changes to existing v3 queries and examples for v2 clients.

## Status

The subgraph indexes these contracts and events.

- pool factories, pools and their tokens
- buckets and lenders' positions in them (`AddQuoteToken`, `MoveQuoteToken`, `RemoveQuoteToken`, `AddCollateral`, `RemoveCollateral`)
- LP transfers, allowances and approved transferors
- loans (`DrawDebt`, `RepayDebt`, `MoveLoan`, `ImproveLoan`, `LoanClosed`, `LoanCalled`) and borrower delegates
- exit delegates, queue funding, partial claims of either token, forfeitures, surplus sweeps and historical bucket bankruptcies
- surplus auctions of quote and of collateral (`KickQuoteSurplusAuction`, `TakeQuoteSurplus`, `KickCollateralSurplusAuction`, `TakeCollateralSurplus`)
- flashloans, interest rate changes and interest update failures
- PositionManager positions and the LP they hold in each bucket (`Mint`, `MemorializePosition`, `MoveLiquidity`, `RedeemPosition`, `Burn`), with the NFT's transfers and approvals
- on a network that has them, the grant fund (distribution periods, proposals, screening and funding votes, slates, executions and delegate rewards), the delegation of AJNA votes, and wraps in the burn wrapper: see [Grant fund](#grant-fund)

The manifest covers all factory, pool and PositionManager events for the [three configured Sepolia deployments](./config/sepolia.json). The latest contracts emit one factory event type, 31 pool event types and eight manager event types. This repository supplies the indexer and verification tools. See [Deploying](#deploying) to run a graph-node and verify it against Sepolia.

## Setup

Run these commands from `v3/` with Node 20.18.1 or later, Yarn and `jq`.

```sh
yarn --frozen-lockfile
yarn abis:check
node --test integration/*.test.js
yarn configure sepolia
yarn codegen
yarn build
yarn test erc-20-pool-factory --recompile
yarn test recorded/sepolia --recompile
```

`yarn configure` accepts a network name or a JSON path. It generates the untracked manifest and the deployment and price constants in `src/config/`. Run codegen after changing the config and recompile Matchstick tests so they pick up the new deployment list.

For the full unit suite and the [recorded chain](#the-recorded-chain), use the two-factory test fixture.

```sh
yarn configure tests/fixtures/two-factories.json
yarn codegen
yarn build
yarn test --recompile
```

Verify the completion messages in the table. Each recording runs only with matching deployments. Matchstick can count a skipped recording as successful. Run `yarn codegen` after changing the configuration and use the indicated test with `--recompile`.

| `yarn configure` argument | `yarn test` argument | Completion message |
| --- | --- | --- |
| `sepolia` | `recorded/sepolia` | `replayed the Sepolia checkpoint` |
| `tests/fixtures/december.json` | `recorded/december` | `replayed the December chain` |
| `tests/fixtures/two-factories.json` | `recorded/local-chain` | `replayed the recorded chain` |

Restore `yarn configure sepolia` and `yarn codegen` before a Sepolia build.

The grant suites require the combined fixture, which also names the grant contracts. Check for `replayed the grant fund of mainnet` after the full run. The grant-only mainnet build omits pool types. The Sepolia build omits grant types.

## Deployments

Each entry in [`config/sepolia.json`](./config/sepolia.json) binds one factory and its PositionManager to both readers. Preserve each address and start block when rebuilding history. Set `poolVersion` explicitly on every entry. Missing values, `current` and unknown revisions are rejected.

| `poolVersion` | Factory start | Manager start | Loan term and event behavior |
| --- | ---: | ---: | --- |
| `da4d2560` | 12,197,818 | 12,197,821 | November, fixed 30 days. Pools emit `MarkQuoteForWithdrawal`. |
| `e7661ccc` | 12,290,072 | 12,290,076 | December 7, fixed 30 days. Delegated marks, `BucketBankruptcy` and quote-only `ExitRemainderToSurplus`. |
| `c31e2286` | 12,431,723 | 12,431,726 | December 28, multiple terms. Delegated marks, dual-asset remainders, escrow sweeps and forfeitures. No bankruptcy event. |

For a new network, copy the config structure and set `network` to the graph-node network name. Add one entry per factory. `description` is informational. Deploying the readers first avoids missing early snapshots. The configure script does not enforce deployment order.

`src/utils/deployments.ts` resolves the emitter or a pool's factory. Each factory event starts the matching pool template at the emitted pool address. All three templates are generated even for a single-version network so the shared mapping imports stay stable.

On `c31e2286`, one factory can deploy the same token pair at several terms. Find a pool by factory, collateral, quote and term in seconds, or by its address. `Pool.loanTerm` and `PoolCreated.loanTerm` come from the fourth event argument for this version and the factory getter for older versions. `PoolFactory.poolVersion` selects the ABI. `PoolFactory.loanTerm` is null for multi-term factories.

### Grant fund contracts

The grant fund, the AJNA token and the burn wrapper are not part of Ajna v3: they live on mainnet, and v3 changes none of them. A config names them under `grants`, and a network without them leaves the key out:

```json
{
  "network": "mainnet",
  "deployments": [],
  "grants": {
    "grantFund": { "address": "0x...", "startBlock": 18964103 },
    "ajnaToken": { "address": "0x...", "startBlock": 15478977 },
    "burnWrappedAjna": { "address": "0x...", "startBlock": 17913208 }
  }
}
```

- `grantFund` and `ajnaToken` go together: the fund's voting power is the token's delegated votes. `burnWrappedAjna` is optional.
- Each start block is the block the contract was deployed in. The token's delegation is indexed from the start, because an account's delegate and votes are the result of every delegation since.
- `ajnaToken` is the token votes are delegated in. On a network where AJNA is a bridged token with no votes, leave `grants` out.
- `deployments` may be empty when `grants` is there. `config/mainnet.json` is such a config: the v3 pools are not deployed on mainnet, and the subgraph it renders indexes the grant fund alone. When they are deployed, add them to it.

## Design

### Where state comes from

Contract reads see the end of the event's block. For example, `loanDetails` can already report deletion while the mapping handles a draw earlier that block. Successful snapshots are reused within a block. `updatedAtBlockNumber` records the last full read, which may predate the query block. Interest and queue funding can change a valuation before another event names the holder.

Each event entity keeps its own amounts. Its ID combines the transaction hash and log index. Mappings apply the following changes in log order.

- Pool actions, flashloan totals, interest failures, [collateral totals](#event-totals) and AJNA burned. `loansCount` tracks loans with debt.
- Loan identity, bucket moves, creation and closure history.
- Exit places, queue bounds, funding checkpoints, claims and escrow. The December 7 bankruptcy handler also reads the final queue bounds from the pool.
- Surplus auctions, LP allowances, position ownership and the manager's position count.

`txCount` measures activity inferred from primary events. Each `LoanCalled` in a batch and each `ExitForfeited` counts once. A paid renewal counts once when the move, close and repayment are consecutive for the same source loan in one transaction. Independent repayments still count. Subsidiary closes, improvements, funding and sweeps add nothing. Logs cannot establish an exact count of Solidity invocations or distinct transactions.

### Precision

Each pool records its immutable `quoteTokenScale` and `collateralScale`. Multiplying a raw token amount by its pool scale yields its WAD amount. Flashloan amounts and pool balances use the scale of the emitting pool.

`BigDecimal` keeps 34 significant digits. For exact arithmetic use `BigInt` fields ending in `Wad` (10^18 per whole token or LP). These include pool collateral totals and pending inflator, queue boundaries, cumulative funding, escrow, partial claims and LP allowances. The optional `Bucket.priceWad`, `depositWad`, `collateralWad` and `lpbWad` are inputs from the last successful bucket reader snapshot. GraphQL returns large integers as strings.

### When a reader cannot be read

Reader calls can revert during a failed interest projection, before deployment or when a token fails a balance query. The event is still indexed. Check the relevant snapshot block before treating any reported amount as fresh.

- **Pool.** The last full snapshot and `updatedAtBlockNumber` survive the failure. `t0debt` still comes directly from the pool. `UpdateInterestRate` can update `borrowRate` and recalculate `lendRate` with the last observed utilization, or zero before the first snapshot.
- **Bucket.** `t0debt` is read directly. A new bucket starts with zero balances and snapshot block zero. During a historical bankruptcy the pool can supply LP, collateral, deposit, exchange rate and queue bounds. `balancesAtBlockNumber` dates those balances. `updatedAtBlockNumber` dates the full reader snapshot. `projectedAtBlockNumber` dates the separate pending-interest projection.
- **Lend.** `quoteValueSource` identifies the reader or the pool at `updatedAtBlockNumber`. Both December readers include pending interest on live LP. The November reader and direct pool fallback use checkpointed balances. The fallback adds funded worth from `lenderExit`. On `c31e2286` it values collateral with the last observed bucket price or derives that fixed price from the index using the contract’s integer arithmetic. Older pools use the checkpointed exchange rate. If both paths fail, the row stays as it was.
- **Loan.** Loan details come directly from the pool. When the pool reader fails, an active loan uses the stored inflator for `thresholdPrice` and the lender claim. A failed claim or stop read leaves the prior claim snapshot and its block intact.
- **PositionLend.** LP comes from the manager. The pool can supply balances and the exchange rate if the reader fails. If valuation also fails, the previous value and `quoteValueUpdatedAtBlockNumber` are retained. Zero means the position LP has never been priced.

### Tokens

The indexer reads metadata defensively because anyone can deploy a pool with a token contract of their choice.

- **`decimals`** comes from the immutable scale in a token's first pool. The multi-term factory accepts 6 through 18 decimals. Older deployments may include lower precisions. Use each pool's scales when converting amounts.
- **`name` and `symbol`** come from the first pool creation block, as strings or bytes32, truncated to 128 characters. Unreadable values become `unknown`.

A token can also make the reader contracts revert for its own pool, by reverting on `balanceOf` for example. That pool is then one whose readers cannot be read, as above. No other pool is affected.

### Debt

`Pool.t0debt`, `Bucket.t0debt` and `Loan.t0debt` are principal in t0 terms. Multiply by the current inflator for borrower debt, allowing for contract rounding. `Pool.debt` and `Pool.inflator` reflect the pending inflator at `updatedAtBlockNumber`.

On `c31e2286`, borrower interest can continue after a loan stops earning for lenders. `Loan.stopInflator` is the cutoff and `skipped` is the inflator growth lenders missed before earning resumed. `lenderClaim` is the pool's `loanClaim` result at `claimInflator` and `claimAtBlockNumber`. A loan without debt has zero claim and null `claimInflator`. Older pools have null claim fields.

`Pool.poolSize` comes from `depositSize()` through the reader. It excludes exit escrow and can exceed the sum of bucket deposits because pool-wide interest includes debt past lender cutoffs. `lendRate` is a nominal estimate of `borrowRate × 0.96 × utilization`. Actual bucket earnings depend on its loans and cutoffs.

`Bucket.deposit` and `exchangeRate` use checkpointed interest. On `c31e2286`, a successful `bucketDepositAt(index, pendingInflator)` supplies `projectedDeposit` and `projectedLent` when the pool and bucket snapshots are current for that block. A failed or unavailable projection preserves the last successful values and `projectedAtBlockNumber`, initially null. For deposit maturity and current lending capacity call `PoolInfoUtils.bucketLendable(pool, index)` at the query block.

### Loans

A borrower can hold multiple loans per pool. A `Loan` ID combines the pool address, `|` and the contract loan ID. `Active` loans have debt. `DebtFree` loans still hold collateral. `Closed` loans are kept as history after deletion.

- **Improvement.** On `c31e2286`, `MoveLoan` followed by `ImproveLoan` keeps the same ID and creation metadata, changes bucket and resets expiry. There is no self-link. Older improvements can open a successor. `inflatorAtDraw` retains the last observed value after deletion and is null if never observed, such as when a loan opens and disappears in one block.
- **Move or renewal.** A new destination loan links to its predecessor through `movedFrom`. A renewal moves positive debt to a fresh ID in the same bucket and closes the old ID. `debtMoved` already excludes any repayment logged against the old ID. A collateral-only transfer may target an existing loan.
- **Call.** A loan with debt can be called after expiry or below 1.05 collateralization. Use `PoolInfoUtils.loanStatus(pool, loanId)` for the current decision because `thresholdPrice` rounds differently. Batch calls record each loan's bucket and lender, caller and surplus shares separately. Any borrower remainder stays on a debt-free loan.

### Exit queue

November pools emit `MarkQuoteForWithdrawal`. Both December versions emit `MarkForWithdrawal`, where `lender` owns the place and `marker` is the lender or an approved exit delegate. While marked, the holder cannot add, move or transfer LP in that bucket.

- **Places.** `ExitQueuePlace` shares its ID with `Lend`. The interval starts at `queueStartWad` and spans `lpbWad`. `Bucket.markedLenders` counts open places, including fully funded places awaiting payment. A final claim or forfeiture removes a place.
- **Funding.** One call can emit several `ExitQueueFunded` events before the mark or deposit. Each records the LP interval from `queueStartWad` to `queueHeadWad` and independent `cumulativeQuoteWad` and `cumulativeCollateralWad` totals. The LP leaves the bucket at funding. The lender holds it until claim or forfeiture. `isGiveUp` means the interval received neither token, including released tails. `Bucket.fundedQuoteWad` and `fundedCollateralWad` are cumulative. `escrowQuoteWad` and `escrowCollateralWad` track the amounts still held.
- **Claims.** A removal has `isExitClaim` when a place exists at that log, even if the holder claims and marks again in the same block. On `c31e2286`, claims debit quote and collateral independently. A zero-LP payment increases `claimedQuoteWad` or `claimedCollateralWad` without advancing the cursor. A positive LP burn advances it and resets both accumulators. A zero payment can still clear dust.
- **Sweeps.** `ExitRemainderToSurplus` leaves the live bucket. December 7 records quote only, with collateral set to zero. December 28 supports both tokens. `ExitEscrowToSurplus` removes residual escrow before the last claim or forfeiture and excludes the actual payout.
- **Forfeiture.** `ExitForfeited` records the remaining LP and surrendered quote worth. A tail release already advanced the head through a zero-value funding event. No payment is implied. A `forfeitExit` call can also emit funding alone.
- **Bankruptcy.** Only `e7661ccc` emits `BucketBankruptcy`. It retires the active `BucketEpoch` and advances the head to the tail. Funded claims survive. Historical unmarked LP has no live value. Filter `Lend` with `or: [{ epoch_: { active: true } }, { marked: true }]` and `PositionLend` with `epoch_: { active: true }`. Other versions retain a single active epoch.

Funding can change a claim between holder refreshes. See the [query and calculation](MIGRATING.md#queries) for passed LP. On `c31e2286`, call the pool's `previewExitClaim(lender, index, maxAmount, collateral)` at the query block for the actual payout, LP burned, forgiven worth and remaining mark. Set `collateral` to `false` for quote or `true` for collateral.

### Surplus auctions

A pool sells its surplus quote and its surplus collateral in two separate auctions, each for AJNA that is burned. A `SurplusAuction` has a `kind` of `Quote` or `Collateral`, and the two kinds run independently.

- **Kick.** Anyone can kick an auction of a kind once five days have passed since that kind's last kick. The kick fixes the `lot`: the surplus claimable at that moment plus `rolledOver`, what the previous auction of the kind left unsold.
- **Price.** The whole lot starts at 1,000,000,000 AJNA, so `startingPrice` is that divided by the lot, and the price halves every hour.
- **Takes.** Takes are accepted for 72 hours after the kick. Each one lowers `lotRemaining` and adds to `ajnaBurned`. Whether an auction is still open depends on the time, so it is not stored: compare `kickTime` with the block timestamp.
- **Identity.** An auction's id is the pool address, its kind and its kick time. `Pool.quoteSurplusAuction` and `Pool.collateralSurplusAuction` point at the latest of each kind, and every take belongs to the latest kick of its kind.

`Pool.quoteSurplus`, `quoteSurplusClaimable` and `quoteSurplusLotRemaining`, and the three collateral fields, are the pool's own reading of its surplus when it was last refreshed.

The kick and take events of the two kinds have the same shape and are stored as `SurplusAuctionKick` and `SurplusAuctionTake`, with a `kind`.

### Positions

A PositionManager issues NFTs that hold LP for their owners. Each pool factory has its own manager, and each manager numbers its tokens from 1, so a `Position`'s id is the manager's address, `|`, and the token id. A position holds LP in one pool only: the pool named when it was minted.

- **Whose LP it is.** In the pool, the LP belongs to the manager. The manager's address has a `Lend` in every bucket where its positions hold LP, for all of them together. A `PositionLend` is one position's part of it.
- **Memorialize, redeem, move.** `MemorializePosition` moves all of the owner's LP in the buckets named into the position. `RedeemPosition` returns all of the position's LP in the buckets named to the owner. `MoveLiquidity` moves the position's quote from one bucket to another.
  - A memorialize lists every bucket passed to the call. A bucket where the owner held no LP is listed too, and changes nothing.
  - A move takes only quote that is not lent out, so it can leave LP in the bucket it moves from.
- **How LP is read.** None of these events says how much LP the position holds afterwards. Each `PositionLend` an event names is read from the manager, at most once per block, and removed when that read returns zero LP.
- **Value.** `PositionLend.lpbValueInQuote` uses checkpointed balances at `quoteValueUpdatedAtBlockNumber`. Even before the first reader snapshot, `c31e2286` uses the bucket's full-precision LP conversion, including its conditional virtual offset and one final division. Older pools use the rounded exchange rate. Empty buckets value LP at zero. The manager's aggregate `Lend` can include pending interest and differ from the sum of individual NFT snapshots.
- **Deposit times.** On `c31e2286`, `lenderInfo` and `getPositionInfo` return LP only. `Lend.depositTime` and `PositionLend.depositTime` are null there. Older versions retain recorded timestamps.
- **Owner.** `Position.owner` follows the NFT's transfers. Mints and burns also emit ERC721 transfers. The mappings store these as `Mint` and `Burn`, reserving `Transfer` for changes between holders.
- **Burn.** A burned position is removed. The events about it stay, and name it by `positionManager` and `tokenId`. `Burn.lender` is the address that burned it, which can be an address approved for it, and `Burn.owner` is its owner.
- **Approvals.** `Approval` and `ApprovalForAll` are recorded as events only. Who may manage a position now is not stored, because a transfer or a burn clears a position's approved address without an event: read `getApproved` and `isApprovedForAll` from the manager.
- **Token URI.** Not stored. The manager builds it on chain from the owner and the pool's token symbols: read `tokenURI` from the manager.

The pool emits its own events in the same calls, with the manager as the lender (`TransferLP`, `MoveQuoteToken`, `IncreaseLPAllowance`). `Pool.txCount` counts those, and `Mint`, `MemorializePosition`, `MoveLiquidity`, `RedeemPosition` and `Burn` count for the owner's `Account.txCount`. A transfer or an approval of the token changes who holds or may use it and is not counted.

### Grant fund

The grant fund pays AJNA out of its treasury in distribution periods. A period sets aside 3% of the treasury and has three stages: screening, in which proposals are made and voted on and the ten with most votes go through; funding, in which those ten are voted for or against, a vote of n costing n squared of the voter's funding voting power; and challenge, in which anyone may submit a slate of proposals to fund. After the period, the proposals of the winning slate can be executed, and whoever voted in both stages can claim a share of a tenth of the period's funds.

- **What is added up from events.** The fund changes these by exactly an event's amount: the votes on a proposal and by a voter, in each stage (`VoteCast`), the delegate rewards claimed, and the AJNA requested by executed proposals. A funding vote costs the square of the voter's total on that proposal, so the cost of more votes is the difference of two squares, rounded as the fund rounds it.
- **What is read from the fund.** No event carries these, and each is read as it stands at the end of the event's block, at most once a block:
  - the treasury, when a period starts. Starting one returns what the last period did not spend and takes out the new period's funds. `FundTreasury` carries the treasury itself.
  - a period's stage boundaries and the funds set aside for it, when it starts
  - a voter's screening voting power, at their first vote in a period. It was fixed before the period began.
  - a voter's funding voting power and what is left of it, and the period's `fundingVotePowerCast`, at a funding vote
  - the proposals of a slate, when it is submitted. The event carries only the slate's hash.
- **Which stage a vote is in.** The fund emits the same `VoteCast` in both stages. A vote up to the last block of the screening stage is a screening vote, and a later one a funding vote, which is the fund's own rule. Where the stages end is asked of the fund and stored as `screeningStageEndBlock` and `fundingStageEndBlock`: a test deployment can have other lengths than mainnet's.
- **Which period a proposal is in.** `ProposalCreated` does not say. The fund accepts a proposal only in the screening stage of the latest period, so that is the one.
- **A proposal's transfers.** A proposal is a list of AJNA transfers. The recipient and the amount of each are cut out of its 68 bytes of calldata, not ABI-decoded: the fund reads the recipient the same way and accepts anything in the 12 bytes above it, which a strict decoder refuses.
- **Rewards.** A reward is counted in the period its event names, which is usually not the current one. It is paid out of the funds that period set aside, so it does not change the treasury. Nor does an execution.
- **Delegation.** `Account.delegatedTo` follows `DelegateChanged`, and is null after an account takes its delegation back. `Account.delegatedFrom` is derived from it: an account can be the delegate of any number of others, and a list of them would be stored again in full each time one changed. `Account.tokensDelegated` is the balance the token's last `DelegateVotesChanged` reported for the account. The token's transfers and approvals are not indexed.
- **Wraps.** The burn wrapper mints its token only when it burns the same amount of an account's AJNA, so a mint is recorded as a `BurnWrap` by the account that received it. Other transfers of the wrapped token are not indexed.
- **Precision.** Votes are counted in AJNA: one AJNA delegated is one vote. Funding voting power is a number of votes squared, and above 100 million votes it has more than the 34 digits a `BigDecimal` keeps: the last digits are rounded. `DistributionPeriod.fundingVotePowerUsedWad` and `FundingVote.totalVotesCastWad` hold the exact integers, and the subgraph adds up on those.
- **When the fund cannot be read.** A read that reverts does not stop the subgraph. The event is recorded, what is added up from events is still added up, and what could not be read keeps its last value, or stays null where it never had one (`DistributionPeriod.fundsAvailable`, `DistributionPeriodVote.screeningVotingPower`), until the next event that reads it. A slate that could not be read is stored without proposals.
- **Ids.** A `DistributionPeriod`'s id is its number in four bytes, lowest first (`0x01000000` for period 1), as in v2. A `Proposal`'s id is its proposal id as 32 bytes, highest first, which is how the id appears in calldata.

Grant fund events, delegations and wraps do not add to `Account.txCount`, which counts pool actions.

### Retention

A lender refresh removes its `Lend` when the pool reports zero LP. The last claim or a forfeiture removes its `ExitQueuePlace`. A `BorrowerDelegate`, `ExitDelegate`, `LPAllowance` or `LPTransferor` is removed when it is revoked or used up. A position refresh removes its `PositionLend` when the manager reports zero LP, and a `Position` when its NFT is burned. Pools, buckets, loans and surplus auctions are kept: a closed loan stays, with the bucket and expiry it had. Grant fund history remains available after a distribution period ends.

### Differences from the v2 schema

The grant fund, AJNA delegation and burn wrapper entities are at the end of the table. [MIGRATING.md](./MIGRATING.md) says which of their values differ from v2's.

| Entity | Change |
| ------ | ------ |
| `PoolFactory` | Adds `poolVersion`, nullable `loanTerm` and the derived `positionManagers`. `pools` is derived. `poolType` and `txCount` are gone. |
| `Pool` | Adds `factory`, `loanTerm`, `debt`, `rateAtTarget`, `utilization`, `escrowedQuote`, `availableQuote`, `lenderCollateral`, the six surplus fields, `interestUpdateFailures` and `updatedAt*`. `t0debt` now holds t0 debt (v2 stored the debt there). `loansCount` counts loans with debt. `reserveAuctions` is replaced by `surplusAuctions`, `quoteSurplusAuction` and `collateralSurplusAuction`. Prices (`hpb`, `htp`, `lup`), fees, reserves, burn epoch, bonds, liquidations, `totalInterestEarned`, `maxBorrower`, `minDebtAmount`, `actualUtilization`, `targetUtilization`, `poolType` and the ERC721 fields are gone. |
| `Pool.txCount`, `Token.txCount`, `Account.txCount` | Count [primary actions](#where-state-comes-from). Rate and interest updates, bankruptcies and subsidiary events are excluded. An account's count covers its actions as a lender, kicker or taker, and every action on its loans and positions, including a call, a move or a burn by someone else, but not a position's transfers and approvals. A lender's actions include setting LP allowances and transferors. `TransferLP` counts for the pool but for no account: the event names the two lenders, not the caller. Position events do not add to a pool's or a token's count: the pool's own events in the same call do. |
| `Token` | `pools` is split into the derived `poolsAsCollateral` and `poolsAsQuote`. `tokenType` and `totalSupply` are gone. `decimals` comes from the first pool's scale. See [Tokens](#tokens) for metadata limits. |
| `Bucket` | `lends` and `positionLends` are derived. Adds `t0debt`, `loans`, `epoch`, `bankruptcyTime`, snapshot blocks, projected balances and [exit queue fields](#exit-queue). `deposit`, `collateral` and `lpb` exclude what the exit queue has moved to escrow. |
| `Lend` | Adds `account`, `marked`, `liveLpb`, `fundedValueInQuote`, `quoteValueSource` and `updatedAt*`. `depositTime` is nullable. `lpbValueInQuote` includes LP the exit queue has funded. |
| `ExitQueuePlace` | New. |
| `Loan` | One per loan id, no longer one per borrower, and kept after it closes. The id is the pool address, `|`, and the loan id. Adds `loanId`, `counter`, `account`, `bucket`, `bucketIndex`, `status`, `t0Tp`, `inflatorAtDraw`, `expiry`, `movedFrom`, `movedTo`, `call`, [lender claim fields](#debt) and the created, closed and updated blocks. `inLiquidation`, `liquidationAuction`, `t0Np` and `tokenIdsPledged` are gone. |
| `Account` | `lends`, `loans`, `exitQueuePlaces` and `positions` are derived. `pools` and the liquidation and reserve auction fields are gone. Of the grant fields, `delegatedFrom`, `proposalsCreated` and `distributionPeriodVotes` are derived, `delegatedTo` is null after a delegation is taken back, and `proposalsExecuted` is gone. |
| `BorrowerDelegate` | New. |
| `LPAllowanceList` | `allowances` is derived, and an empty list is kept. Ids are built from the raw address bytes. |
| `LPAllowance` | Adds `allowanceList` and `amountWad`. Only indexes accepted by `transferLP` are stored. The range is 1–7388 on `c31e2286` and 0–7388 on older pools. |
| `LPTransferor` | Replaces `LPTransferorList`: one entity for each transferor a lender has approved, with `pool`, `lender` and `transferor`, in place of one list for each lender. A pool does not limit how many a lender approves, and a list is stored again in full each time it changes. |
| `PoolCreated` | Adds `collateralToken`, `quoteToken` and `loanTerm`. `poolType` is gone. |
| `AddQuoteToken`, `MoveQuoteToken`, `RemoveQuoteToken` | `lup` is gone. |
| `RemoveQuoteToken`, `RemoveCollateral` | Add `isExitClaim`. `amount` can be zero. |
| `MarkQuoteForWithdrawal`, `MarkForWithdrawal`, `SetExitDelegates`, `ExitQueueFunded`, `ExitRemainderToSurplus`, `ExitEscrowToSurplus`, `ExitForfeited` | Exit history. The mark event follows the factory’s deployed ABI. |
| `BucketBankruptcy` | December 7 pools record live LP forfeiture and preserve funded exit claims. |
| `DrawDebt`, `RepayDebt` | Add `loan` and `bucket`. `lup` is gone. |
| `MoveLoan`, `ImproveLoan`, `LoanClosed`, `LoanCalled`, `SetBorrowerDelegates` | New. They replace `Kick`, `Take`, `BucketTake`, `BucketTakeLPAwarded`, `Settle`, `AuctionSettle`, `BondWithdrawn`, `LoanStamped` and `LiquidationAuction`. |
| `TransferLP` | Adds `pool`. |
| `Flashloan` | Adds `token` and the block and transaction fields. |
| `UpdateInterestRate` | Keeps the old and new borrow rate only. |
| `InterestUpdateFailure` | New. |
| `SurplusAuction` | Replaces `ReserveAuction`. One per kick, of either kind, identified by its kick time instead of a burn epoch. Has `kind`, `token`, `kicker`, `kickTime`, `lot`, `rolledOver`, `startingPrice`, `lotRemaining`, `lastTakePrice` and `ajnaBurned`; `takes` is derived. |
| `SurplusAuctionKick`, `SurplusAuctionTake` | Replace `ReserveAuctionKick` and `ReserveAuctionTake`. Their ids are the transaction hash and log index, so several in one transaction no longer collide. The kicker and taker come from the event, not from the transaction's sender. |
| `PositionManager` | New, one per manager, with its `factory` and `positionCount`. v2 kept a `Token` for its single manager. |
| `Position` | The id is the manager's address, `|`, and the token id; v2 used the token id alone. Adds `positionManager`, `account` and the created block. `lends` is derived and replaces the `indexes` array. `token` and `tokenURI` are gone. |
| `PositionLend` | The id is the position's id, `|`, and the bucket index. Adds `position`, `pool`, `updatedAt*` and `quoteValueUpdatedAtBlockNumber`. `tokenId` is gone: use `position`. `depositTime` is nullable. See [Positions](#positions) for valuation. |
| `Mint`, `Burn`, `MemorializePosition`, `RedeemPosition`, `MoveLiquidity`, `Approval`, `ApprovalForAll` | Add `positionManager`. `Burn` and `Approval` add `pool`, and `Burn` adds `owner`. `MoveLiquidity` adds `from`, `to`, `lpRedeemedFrom` and `lpAwardedTo`. `MemorializePosition.indexes` includes buckets where nothing was memorialized. |
| `Transfer` | Adds `positionManager`. `token` is gone. Only transfers between holders are stored: v2 also stored the transfer of a mint and of a burn. |
| `GrantFund` | Adds `distributionPeriod`, the latest period. `distributionPeriods` is derived. `treasury` is the fund's own figure. |
| `DistributionPeriod` | Adds `grantFund`, `screeningStageEndBlock`, `fundingStageEndBlock`, `fundingVotePowerCast`, `fundingVotePowerUsedWad` and `updatedAtBlockNumber`. `slatesSubmitted`, `proposals` and `votes` are derived. `fundsAvailable` is read from the fund and can be null. `screeningVotesCast` is in whole votes. |
| `Proposal` | The id is the proposal id as 32 bytes, highest first. Adds `proposer`. `params` is derived, and `distribution` is never null. |
| `ProposalParams` | Adds `proposal` and `index`. |
| `DistributionPeriodVote` | The voting power fields are `screeningVotingPower`, `fundingVotingPower` and `fundingRemainingVotingPower`, read from the fund. Adds `screeningVotesCast`, `hasClaimedReward`, `rewardClaimed` and `updatedAtBlockNumber`. `screeningVotes` and `fundingVotes` are derived. |
| `ScreeningVote`, `FundingVote` | Add `distributionPeriodVote`. `votesCast` is derived. `FundingVote` adds `totalVotesCastWad`, and its `votingPowerUsed` is the square of its total. |
| `FundedSlate` | Unchanged. |
| `DistributionPeriodStarted`, `FundTreasury`, `ProposalCreated`, `VoteCast`, `FundedSlateUpdated`, `ProposalExecuted`, `DelegateRewardClaimed` | Amounts are `BigDecimal`, and the trailing underscores are gone from field names. `ProposalCreated` keeps `proposal`, `proposer`, `startBlock` and `endBlock`: the calls and the description are on `Proposal` and `ProposalParams`. `VoteCast` adds `proposal`, `stage`, `screeningVote` and `fundingVote`. `FundedSlateUpdated` has `distribution` and `fundedSlate`. `ProposalExecuted` adds `proposal`. `DelegateRewardClaimed` has `delegatee`, `distribution` and `rewardClaimed`. |
| `DelegateChanged`, `DelegateVotesChanged` | Unchanged. |
| `BurnWrap` | `account` is the account that wrapped. `wrapper` is gone. |

## Deploying

Build a fresh index from the configured start blocks. Use a separate graph-node deployment name during migration and verify it before moving clients.

```
yarn configure <network>
yarn codegen
yarn build
yarn graph create --node <admin URL> ajna-v3
yarn graph deploy --node <admin URL> --ipfs <IPFS URL> ajna-v3
```

- **The graph-node's network name** must be the `network` in `config/<network>.json`.
- **Use an archive endpoint.** Contract reads need state at the event block. A pruned endpoint can leave graph-node retrying historical reads while the subgraph still reports healthy. Check that the indexed block advances.
- **Check the result against the chain.** Supply an archive RPC and the new subgraph's query URL.

  ```sh
  RPC_URL="$ARCHIVE_RPC" node integration/reconcile.js "$QUERY_URL" config/sepolia.json \
    --block 12431728 \
    --block-hash 0x3651d6f5ebeea0453fb9f7f8f7aecb231128924b1155956f0c054e9094e90056
  ```

  At that Sepolia block, expect one pool per factory. The new tWETH/tUSDC pool [`0xf2da177582285417b3df1d95dfbd47713b978c43`](https://sepolia.etherscan.io/tx/0xcbb3286db9c040214c026e0fe1a9585da6f51369c72043e309f36e8103c61e21) has a 2,592,000-second term, `borrowRate` and `rateAtTarget` of 0.05, and zero deposits and debt. A manager entity may be absent until its first event. Omit both flags to check the latest indexed block. With `--block` alone, historical GraphQL metadata can omit the index hash. With `--block-hash`, the RPC and graph-node must both confirm the requested height and hash. The checkpoint queries use that hash.

To try a network on a local graph-node first, start the one in `integration/docker-compose.yml` pointed at it, then deploy as above with `http://localhost:8020` and `http://localhost:5001`:

```
CHAIN_NETWORK=<network> CHAIN_RPC=<archive endpoint> ./scripts/local-graph-node.sh up
```

### Contract reads

Indexing costs one `eth_call` for each contract read, and reads decide how fast the subgraph syncs. In the November replay (177 events), graph-node made 424 contract reads, about 2.4 per event:

| Reads | Share | Made |
| --- | --- | --- |
| A pool's totals, rates, balances and surplus | 37% | three reads, once a block for each pool with an event |
| A bucket | 29% | two reads, once a block for each bucket an event names |
| A lender's position in a bucket | 22% | one or two reads, once a block for each lender an event names, and up to three more where the reader cannot be read |
| A loan | 6% | one read, once a block for each loan an event names |
| A position's LP in a bucket | 3% | one read for each bucket a position event names |
| Tokens, their scales in the pool, and loan terms | 3% | once each |

These historical figures predate the new claim and bucket projections. On `c31e2286`, an active loan also reads `loanStop` and `loanClaim`. A nonzero LP transfer refreshes the pool before reading `bucketDepositAt`, so the projection uses the same pending inflator regardless of event order. Successful reads are cached within a block. A `TransferLP` that moved no LP reads nothing.

The grant fund costs little. Over its whole history on mainnet, 763 events up to block 26531000, the handlers make 337 reads, less than one for every two events: four at each period's start, one at a voter's first vote in a period, two in a block with a funding vote, and one for each slate. Delegations and wraps read nothing.

## ABIs

`abis/` holds the five `c31e2286` ABIs. `abis/e7661ccc/` pins the five previous ABIs and `abis/da4d2560/` the November pool ABI. Each directory contains an `ajna-v3.lock.json`. `yarn abis:check` verifies all three locks. `abis/tokens/` holds the hand-written token metadata ABIs.

Graph CLI copies ABI files into each data source directory using only the filename. The `*Old.json` links in `abis/e7661ccc/` give the historical files distinct names in the built manifest. Keep them intact. The config validator rejects filename collisions.

Before replacing the root ABIs, preserve the versions used by existing deployments. Point the copy script at a clean contracts checkout with initialized submodules. Run these commands from `v3/`.

```
./scripts/copy-abis.sh <path to an ajna-v3 checkout at that commit>
yarn abis:check
yarn configure <network>
yarn codegen
yarn build
```

The script runs `forge build` in the checkout, so it needs Foundry and `jq`. `yarn configure` then fails if an ABI has an event without a handler in the manifest, or the manifest names an event the ABI no longer has. An event whose signature changed stops matching without any error at indexing time, so fix every mismatch it reports before deploying.

`abis/grants/` holds the ABIs of the grant fund, the AJNA token and the burn wrapper, as [ajna-grants](https://github.com/ajna-finance/ajna-grants) builds them at the commit in `abis/grants/ajna-grants.lock.json`. Those contracts are deployed and do not change, so the script does not copy them: `yarn abis:check` verifies they are still the files the lock records. Three of their events are left without a handler on purpose, the token's `Transfer` and `Approval` and the wrapper's `Approval`, and `scripts/configure.js` lists them (`NOT_INDEXED`).

## Event totals

`Pool.pledgedCollateralWad` and `Pool.lenderCollateralWad` follow seven events. The decimal fields display those totals. A sweep may precede the corresponding `LoanCalled` credits, so compare the totals after all logs in the action.

| Event | `pledgedCollateral` | `lenderCollateral` |
| --- | --- | --- |
| `DrawDebt` | plus `collateralPledged` | |
| `RepayDebt` | minus `collateralPulled` | |
| `LoanCalled` | minus `lenderCollateral`, `callerCollateral` and `surplusCollateral` | plus `lenderCollateral` |
| `AddCollateral` | | plus `amount` |
| `RemoveCollateral` | | minus `amount` |
| `ExitRemainderToSurplus` | | minus `collateral` |
| `ExitEscrowToSurplus` | | minus `collateral` |

That is right only if the pool changes its own two totals by exactly those amounts and nowhere else. `contract-checks/SubgraphReplayInvariants.t.sol` tests it in the contracts' Foundry suite. It drives a pool through every call that touches collateral, including loan calls, loan moves, claims from exit escrow and collateral surplus auctions, with random arguments. After each call it replays the call's events with the rules above and requires both totals to equal the pool's `pledgedCollateral()` and `lenderCollateral()`.

```
./scripts/check-event-totals.sh <path to an ajna-v3 checkout at the commit in abis/ajna-v3.lock.json>
```

The script needs Foundry and `jq`. It checks both collateral totals, queue bounds, marked lender counts and escrow. The default campaign runs 300 sequences of 100 calls for each combination of 6 or 18 quote decimals and 6, 8 or 18 collateral decimals. It also requires the deterministic coverage and unsupported-precision tests. Run it outside CI in the following cases.

- after moving the ABIs to another commit
- after changing how the mappings compute either total. The test holds its own copy of the rules, so change both.

## Integration

The local chain exercises the contracts. Its recording supplies real logs and read results to Matchstick. A graph-node replay also checks the indexed data over GraphQL.

### A local chain

`./scripts/local-chain.sh start <ajna-v3 checkout>` starts an anvil node, deploys the contracts from the checkout's build output and runs `integration/scenario.js`, which exercises the latest factory, pool and manager events. The checkout must be at the commit in `abis/ajna-v3.lock.json`. The recording uses two multi-term factories. A loan and an NFT position open before their readers deploy. The verifier compares equal LP transfers before and after reader deployment and checks each lender’s valuation source and amount at its recorded block. The scenario also covers the following cases.

- the same token pair in 7-day and 30-day pools under one factory, and a separate factory with its own PositionManager
- tokens of 6, 8 and 18 decimals
- deposits made before their factory's reader contracts are deployed, one of them by a lender who never comes back to the pool
- an exit queue place funded by a mark, a repayment, a loan move and a loan call, and claimed in collateral and in quote
- delegated marks, partial claims, a zero-payout burn, a live bucket remainder, forfeitures and a final escrow sweep
- paid and unpaid renewals, a cross-bucket batch call and a liquidity move that preserves a sibling NFT's LP
- loans repaid, redrawn on a debt-free loan's collateral, moved, improved, and called both with and without collateral to spare
- a deposit and its withdrawal, a loan's whole life, and a position's whole life, each inside one transaction
- both surplus auctions kicked in one transaction, a partial take, and a later kick that rolls the rest over
- an LP allowance at an index that is not a bucket, and LP transfers that move nothing
- a pool whose interest can no longer be accrued, which emits `InterestUpdateFailure`

The node starts at a fixed time and the scenario fixes the time between blocks, so every run builds the same chain. The scenario checks coverage against the root ABIs. Historical events such as bankruptcy have separate Matchstick tests.

`start` then runs `integration/hostile.js`, which does what a stranger could do to stop an indexer, for the price of a transaction each:

- a token that answers `decimals()` with 2^255 once its pool exists, and one whose name, symbol and decimals cannot be read at all
- a megabyte of name, and a symbol with a two-unit character where a careless cut would fall
- a name and a symbol that are not text
- a quote token whose `balanceOf` reverts from its pool's first deposit on
- LP allowances at indexes far past the last bucket
- four hundred LP transferors approved in one call, approved again, and half of them revoked

Then it turns to the grant fund. The real fund checks what it is given, so a stranger controls little there: a proposal's description, which can be any bytes of any length, the 12 bytes above each recipient in its calldata, and how many transfers it lists. The local chain has no grant fund, so `integration/hostile/src/HostileGrantFund.sol` stands in for the fund, the AJNA token and the burn wrapper, and `hostile.js` adds the three to `integration/.out/local.json`. The stand-in goes further than a stranger could. It emits any event with any arguments, and reverts every read it was not told the answer to, as a fund does whose node cannot serve the block:

- a period started on a fund that cannot be read at all
- a description of half a megabyte, and one that is not text
- a proposal of three hundred transfers, one with a recipient the fund accepts and an ABI decoder refuses, and a proposal whose calls are not transfers
- a vote on a proposal nobody made, a vote with a reason that is not text, a slate that cannot be read, a claim for a period that never was, and a proposal executed twice
- a second period on a fund that does answer, with stages three blocks long: screening votes up to the stage's last block, funding votes for and against, a slate that names a proposal nobody made, and a reward claimed for the first period
- three hundred accounts delegating to one, a delegation to nobody, and the wrapped token minted, moved and burned

The token is `integration/hostile/src/HostileToken.sol`. These transactions come after the scenario's last block, so they are not in the recording; the unit tests cover the same cases with mocks. One attack is left out: a token whose calls burn all their gas. graph-node takes a node's out-of-gas error for a revert when it comes from geth, reth or nethermind, but it does not know anvil's wording, and would wait on this chain for ever.

### The recorded chain

The Sepolia fixture replays real logs through block 12,431,728. It verifies the block hash before recording and checks the initial tWETH/tUSDC pool state. To refresh it, use `RPC_URL="$ARCHIVE_RPC" LOG_RANGE=1400 node integration/record.js --sepolia`. Keep the original December recording for historical bankruptcy and timestamp coverage.

`./scripts/local-chain.sh record <ajna-v3 checkout>` builds that chain and writes `tests/recorded/local-chain.test.ts`, a Matchstick test that needs no chain to run:

- every event, in order, with its real block, timestamp, transaction hash and log index
- every contract read a handler can make, mocked with what the chain returned at the end of the event's block, which is what a handler's read sees on a graph-node. A read that reverted, or whose contract had no code yet, reverts.
- checks of the entities against the chain's final state, worked out by `integration/expected.js` from the chain's logs and the contracts' own getters, not from the mappings

The checks cover what does not depend on when an entity was last refreshed: which entities exist, how many events were recorded, and the fields that change only through events naming the entity. That includes every value the subgraph adds up from events: the two collateral totals, the exit queue and its places, LP allowances and transferors, borrower delegates, surplus auctions and the AJNA they burned, loan status and the count of loans with debt, and positions with the LP they hold.

The recording is committed and runs with the other tests. Record it again after changing the contracts' commit or the scenario; an unchanged chain produces the same file.

### The recorded grant fund

`tests/recorded/mainnet-grants.test.ts` is the grant fund's whole history on mainnet up to block 26531000, as a Matchstick test: 763 events over 11 distribution periods, with 53 proposals, 601 votes, 10 slates, 31 executions and 55 reward claims.

```
RPC_URL=<mainnet archive endpoint> node integration/record-grants.js config/mainnet.json 26531000
```

- every event of the fund, in order, with its real block, timestamp, transaction hash and log index
- every read the handlers make, 337 in all, mocked with what the fund returned at the end of the event's block
- 4,550 checks of the entities against the chain at the last block, worked out by `integration/grants.js`

The checks take every figure the fund keeps from the fund's own getters, not from the events: a proposal's votes and tokens (`getProposalInfo`), a period's funds, slate and `fundingVotePowerCast` (`getDistributionPeriodInfo`), each voter's power, screening votes, funding votes and reward (`getVoterInfo`, `getScreeningVotesCast`, `getFundingVotesCast`, `getDelegateReward`, `getHasClaimedRewards`), each slate's proposals, and the treasury. A mapping that counts differently from the contract disagrees with it here. The script also requires the fund's books to add up: what each voter spent must be the cost of their funding votes.

The AJNA token's delegation and the burn wrapper are not in the recording. Their events outnumber the fund's two to one (1,501 delegation events and 175 transfers of the wrapped token, 79 of them wraps), and their handlers copy an event's values into an entity: the unit tests cover them, and a graph-node checks them against the token itself, below.

History does not change, so recording again at the same block produces the same file. Record a later block to take in periods that have happened since. The file is written in the calls of `tests/utils/grant-replay.ts`, with accounts and proposal ids in tables: written out in full it is two megabytes, which the AssemblyScript compiler does not survive.

### A graph-node

Matchstick does not check everything a graph-node does: that each data source lists the ABIs its handlers call, that the schema loads, or how entities are stored and queried. `scripts/local-graph-node.sh` runs graph-node v0.45.0 with the IPFS node and the Postgres it needs in Docker (`integration/docker-compose.yml`), deploys the subgraph, and compares what it serves with the chain:

```
./scripts/local-chain.sh start <ajna-v3 checkout>
./scripts/local-graph-node.sh up
./scripts/local-graph-node.sh deploy
./scripts/local-graph-node.sh reconcile
./scripts/local-graph-node.sh down
./scripts/local-chain.sh stop
```

`deploy` renders the subgraph for the local chain, builds it, deploys it and waits until it has indexed every block and is healthy. It fails, with graph-node's reason, if indexing does. `reconcile` (`integration/reconcile.js`) then makes three kinds of check:

- the recorded test's checks of the chain's final state, against the entities the graph-node serves
- for every `Pool`, `Bucket`, `Lend`, `Loan` and `PositionLend`, the fields read from the contracts, against the chain at the block the entity says it was refreshed in. These drift between events, so the recorded test cannot check them. Where the contracts offer another way to a value than the reader the mappings use, that way is taken: a token's `balanceOf` for a pool's balances, the pool's own `bucketInfo` for a bucket. A `Lend` refreshed in a block its reader could not be read in is checked against the pool's own getters.
- what the subgraph must hold after the hostile transactions: each hostile token's name, symbol and decimals, the pool whose readers its token broke, the allowances and the transferors, and the grant fund entities the stand-in's events lead to

`deploy` leaves the package configured for the local chain. Run `yarn configure <network>` and `yarn codegen` again before building for a real network or running the tests.

The IPFS node runs offline. By default it would join the public IPFS network and offer the files of every subgraph deployed to it. The containers' ports are published on this machine only: graph-node's admin port deploys subgraphs for whoever can reach it.

The graph-node container must be able to reach the chain. The default address suits Docker Desktop, and a Lima VM is described below. With Docker Engine on Linux the container reaches the host at the Docker bridge's address, where anvil does not listen unless the chain is started with `ANVIL_IP_ADDR=0.0.0.0`. That has not been run, and it opens the chain to everything that can reach the machine.

CI does not run this: it needs Docker, Foundry and the contract repository.

#### Docker in a Lima VM

On a Mac without Docker Desktop, [Lima](https://lima-vm.io) can run the Docker engine in a VM:

```
limactl start --name=ajna-graph --mount-none --rosetta template://docker
export DOCKER_HOST=unix://$HOME/.lima/ajna-graph/sock/docker.sock
export CHAIN_RPC=http://192.168.5.2:8545
```

- `--rosetta` is needed on Apple silicon: the graph-node image is published for amd64 only.
- `--mount-none` keeps the VM from seeing the Mac's files. Nothing here needs them.
- `192.168.5.2` is the Mac as a Lima VM sees it, where the local chain listens.

`limactl stop ajna-graph` stops the VM, and `limactl delete ajna-graph` removes it.

### The grant fund on mainnet

The local chain has only a stand-in for the grant fund. The real one, with the token and the wrapper, has years of history on mainnet, and `config/mainnet.json` renders a subgraph of those three alone. The same graph-node indexes it:

```
CHAIN_NETWORK=mainnet CHAIN_RPC=<mainnet archive endpoint> ./scripts/local-graph-node.sh up
yarn configure mainnet && yarn codegen && yarn build
yarn graph create --node http://localhost:8020 ajna-v3
yarn graph deploy --node http://localhost:8020 --ipfs http://localhost:5001 ajna-v3
RPC_URL=<mainnet archive endpoint> node integration/reconcile.js http://localhost:8000/subgraphs/name/ajna-v3 config/mainnet.json
```

graph-node v0.45.0 indexed it from the token's deployment at block 15478977 to the head of the chain, in good health. `reconcile.js` then made the checks of `integration/grants.js` at the last block indexed, 26531592: 5,098 checks, and every one agreed. They are the recorded test's checks of the fund, and for each of the 204 accounts the three contracts' events name, whom the token says its votes are delegated to (`delegates`) and the votes it holds (`getVotes`).

- The three contracts emit about 2,400 events the subgraph handles in 11 million blocks, so syncing is nearly all looking for logs, and how many blocks graph-node asks an endpoint for at a time decides how long it takes. With `GRAPH_ETHEREUM_MAX_BLOCK_RANGE_SIZE=200000` in the graph-node service's environment, which the compose file does not set, it asked for logs 67 times and the sync took six minutes.
- A public endpoint that limits how fast it is called makes `reconcile.js` slow: it reads the fund several thousand times at one block. It waits and asks again, so it finishes.

## Known issues

- A token can slow indexing down, though not stop it. Every event of its pool has the readers call it, and a call can be made to use all the gas graph-node allows a read. A node that gives up on such a call with a timeout, where geth reports it out of gas, would stall the subgraph: graph-node takes a timeout for a failure to reach the node, and asks again.
- A `TransferLP` that names thousands of buckets and moves LP costs several reads for each bucket. A call that names thousands of LP transferors, borrower delegates or allowance indexes costs a store lookup for each. Each is bounded by the gas its transaction pays for.
- A proposal's description is stored whole. The fund takes a description of any length, bounded only by the gas its proposer pays, and a query that lists proposals with their descriptions returns all of it. The longest on mainnet so far is 266 characters.
- The AJNA token's transfers are not indexed, so the subgraph does not know an account's balance, only the votes delegated to it. Indexing them would add an event for every transfer of AJNA since 2022.
- The grant fund's test suites need a config that names a grant fund: see [Setup](#setup).
- On Linux, `yarn test` runs on x64 Ubuntu 22 and 24 only. graph-cli downloads the Matchstick binary built for Ubuntu 22 on both, and has none for other distributions or for arm64. CI runs it on Ubuntu 22.04; Ubuntu 24 has not been tried.
