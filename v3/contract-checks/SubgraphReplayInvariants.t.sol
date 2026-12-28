// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import { Test, Vm }     from '@std/Test.sol';
import { StdInvariant } from '@std/StdInvariant.sol';

import { ERC20Pool }              from 'src/ERC20Pool.sol';
import { ERC20PoolFactory }       from 'src/ERC20PoolFactory.sol';
import { PoolInfoUtils }          from 'src/PoolInfoUtils.sol';
import { IPoolFactory }           from 'src/interfaces/pool/IPoolFactory.sol';
import { DEPOSIT_MATURITY_EPOCH } from 'src/libraries/helpers/PoolHelper.sol';

import { Token, TokenWithNDecimals } from '../../utils/Tokens.sol';

/**
 *  @dev Checks the Ajna v3 subgraph's event accounting against the pool.
 *
 *       The subgraph does not read `Pool.pledgedCollateral` and `Pool.lenderCollateral` from the chain. It adds them
 *       up from seven events (v3/src/mappings/erc-20-pool.ts in the Ajna-subgraph repository):
 *
 *         AddCollateral     lenderCollateral  += amount
 *         RemoveCollateral  lenderCollateral  -= amount
 *         DrawDebt          pledgedCollateral += collateralPledged
 *         RepayDebt         pledgedCollateral -= collateralPulled
 *         LoanCalled        pledgedCollateral -= lenderCollateral + callerCollateral + surplusCollateral
 *                           lenderCollateral  += lenderCollateral
 *         ExitRemainderToSurplus and ExitEscrowToSurplus each debit lenderCollateral by collateral.
 *       Funding moves collateral between bucket and escrow. Forfeited worth is not a token transfer.
 *
 *       This handler drives a pool through every action that touches collateral, replays the events of each call
 *       that succeeded with exactly those rules, and requires the two totals to equal the pool's own after every call.
 *
 *       Every pool call goes through `_exec`, which records the call's logs and replays them only if the call
 *       succeeded, so even Foundry versions that capture reverted logs cannot count them.
 *
 *       The totals are checked inside the handler call that made the pool call, so a mismatch reverts that call.
 *       The invariant campaign must therefore run with `fail_on_revert` on: with it off, forge discards the
 *       reverted call and the campaign passes whatever the totals are.
 *
 *       Run by scripts/check-event-totals.sh in that repository, which sets `fail_on_revert`. With `SG_TRACE=true`,
 *       every case reached is appended to the file named by `SG_TRACE_FILE` (`sg-trace.log` in the checkout), to
 *       count what a run covered.
 */
contract SubgraphReplayHandler is Test {

    ERC20Pool          public immutable pool;
    PoolInfoUtils      public immutable utils;
    TokenWithNDecimals public immutable quote;
    TokenWithNDecimals public immutable collateral;
    uint256            public immutable quoteScale;
    uint256            public immutable collateralScale;

    address[] public actors;
    bytes32[] public loanIds;

    // holds no tokens and has approved nothing: the pool emits its event, then reverts on the transfer
    address public immutable pauper = makeAddr("pauper");

    // prices of roughly 3000, 1 and 0.025 quote per collateral, so collateral amounts differ by orders of magnitude
    uint256[] public bucketIndexes = [uint256(2550), 4156, 4900];

    // the handler's own clock: time and block number must not go back between calls
    uint256 public clock;
    uint256 public blockNo;

    // The totals as the subgraph computes them. Signed, so that a rule taking off too much shows as a mismatch.
    int256 public sgPledged;
    int256 public sgLender;

    // Separate custody from ownership. A fully funded queue can still have open places.
    struct Queue {
        uint256 head;
        uint256 tail;
        uint256 marked;
        uint256 quote;
        uint256 collateral;
        mapping(address => uint256) remainingLP;
    }
    mapping(uint256 => Queue) internal queues;
    mapping(bytes32 => uint256) internal beforeCall;

    // how often each case was reached
    mapping(string => uint256) public seen;
    bool   internal trace;
    string internal traceFile;

    bytes32 internal constant ADD_COLLATERAL    = keccak256("AddCollateral(address,uint256,uint256,uint256)");
    bytes32 internal constant REMOVE_COLLATERAL = keccak256("RemoveCollateral(address,uint256,uint256,uint256)");
    bytes32 internal constant DRAW_DEBT         = keccak256("DrawDebt(address,bytes32,uint256,uint256,uint256)");
    bytes32 internal constant REPAY_DEBT        = keccak256("RepayDebt(address,bytes32,uint256,uint256,uint256)");
    bytes32 internal constant LOAN_CALLED       = keccak256("LoanCalled(bytes32,address,uint256,uint256,uint256,uint256)");
    bytes32 internal constant EXIT_REMAINDER    = keccak256("ExitRemainderToSurplus(uint256,uint256,uint256)");
    bytes32 internal constant EXIT_ESCROW       = keccak256("ExitEscrowToSurplus(uint256,uint256,uint256)");
    bytes32 internal constant EXIT_FORFEITED    = keccak256("ExitForfeited(address,uint256,uint256,uint256)");
    bytes32 internal constant MARK              = keccak256("MarkForWithdrawal(address,uint256,address,uint256,uint256)");
    bytes32 internal constant REMOVE_QUOTE      = keccak256("RemoveQuoteToken(address,uint256,uint256,uint256)");
    bytes32 internal constant EXIT_QUEUE_FUNDED = keccak256("ExitQueueFunded(uint256,uint256,uint256,uint256,uint256)");
    // counted only, to show what the run reached
    bytes32 internal constant MOVE_LOAN         = keccak256("MoveLoan(address,bytes32,bytes32,uint256,uint256,uint256,uint256)");
    bytes32 internal constant IMPROVE_LOAN      = keccak256("ImproveLoan(address,bytes32,bytes32)");
    bytes32 internal constant LOAN_CLOSED       = keccak256("LoanClosed(address,bytes32,bool)");
    bytes32 internal constant TAKE_COLLATERAL   = keccak256("TakeCollateralSurplus(address,uint256,uint256,uint256,uint256)");
    bytes32 internal constant KICK_COLLATERAL   = keccak256("KickCollateralSurplusAuction(address,uint256,uint256,uint256)");
    bytes32 internal constant INTEREST_FAILURE  = keccak256("InterestUpdateFailure()");

    constructor(ERC20Pool pool_, TokenWithNDecimals quote_, TokenWithNDecimals collateral_, Token ajna_) {
        pool            = pool_;
        utils           = new PoolInfoUtils();
        quote           = quote_;
        collateral      = collateral_;
        quoteScale      = pool_.quoteTokenScale();
        collateralScale = pool_.collateralScale();

        for (uint256 i = 0; i < 4; ++i) {
            address account = makeAddr(string.concat("actor", vm.toString(i)));
            actors.push(account);
            quote_.mint(account, 1e40 / quoteScale);
            collateral_.mint(account, 1e40 / collateralScale);
            ajna_.mint(account, 1e40);
            vm.startPrank(account);
            quote_.approve(address(pool_), type(uint256).max);
            collateral_.approve(address(pool_), type(uint256).max);
            ajna_.approve(address(pool_), type(uint256).max);
            vm.stopPrank();
        }

        clock     = block.timestamp;
        blockNo   = block.number;
        trace     = vm.envOr("SG_TRACE", false);
        traceFile = vm.envOr("SG_TRACE_FILE", string("sg-trace.log"));
    }

    modifier tick() {
        vm.warp(clock);
        vm.roll(blockNo);
        _;
        clock   = vm.getBlockTimestamp();
        blockNo = vm.getBlockNumber();
    }

    /**************/
    /*** Replay ***/
    /**************/

    function _note(string memory label_) internal {
        ++seen[label_];
        if (trace) vm.writeLine(traceFile, label_);
    }

    /// @dev The subgraph's rules. Only events of the pool are replayed: the subgraph indexes pools alone.
    function _replay(Vm.Log[] memory logs_) internal {
        for (uint256 i = 0; i < logs_.length; i++) {
            if (logs_[i].emitter != address(pool) || logs_[i].topics.length == 0) continue;
            bytes32 topic = logs_[i].topics[0];

            if (topic == ADD_COLLATERAL) {
                (uint256 amount, ) = abi.decode(logs_[i].data, (uint256, uint256));
                sgLender += int256(amount);
                _note("AddCollateral");
            } else if (topic == REMOVE_COLLATERAL || topic == REMOVE_QUOTE || topic == MARK || topic == EXIT_FORFEITED) {
                _replayPlace(logs_[i], topic);
            } else if (topic == EXIT_REMAINDER || topic == EXIT_ESCROW) {
                (uint256 q, uint256 c) = abi.decode(logs_[i].data, (uint256, uint256));
                // A batch can sweep collateral before the LoanCalled events credit it.
                sgLender -= int256(c);
                if (topic == EXIT_ESCROW) {
                    Queue storage queue = queues[uint256(logs_[i].topics[1])];
                    queue.quote -= q;
                    queue.collateral -= c;
                    if (c != 0) _note("ExitEscrowToSurplus.collateral");
                } else if (c != 0) _note("ExitRemainderToSurplus.collateral");
            } else if (topic == DRAW_DEBT) {
                (uint256 amountBorrowed, uint256 collateralPledged) = abi.decode(logs_[i].data, (uint256, uint256));
                sgPledged += int256(collateralPledged);
                _note("DrawDebt");
                if (amountBorrowed != 0)    _note("DrawDebt.borrow");
                if (collateralPledged != 0) _note("DrawDebt.pledge");
            } else if (topic == REPAY_DEBT) {
                (uint256 quoteRepaid, uint256 collateralPulled) = abi.decode(logs_[i].data, (uint256, uint256));
                sgPledged -= int256(collateralPulled);
                _note("RepayDebt");
                if (quoteRepaid != 0)      _note("RepayDebt.repay");
                if (collateralPulled != 0) _note("RepayDebt.pull");
            } else if (topic == LOAN_CALLED) {
                (, uint256 lenderCollateral, uint256 callerCollateral, uint256 surplusCollateral) =
                    abi.decode(logs_[i].data, (uint256, uint256, uint256, uint256));
                sgPledged -= int256(lenderCollateral) + int256(callerCollateral) + int256(surplusCollateral);
                sgLender  += int256(lenderCollateral);
                bytes32 id = logs_[i].topics[1];
                (, , uint256 remaining, , , , ) = pool.loanDetails(id);
                uint256 pledged = beforeCall[id];
                require(remaining + lenderCollateral + callerCollateral + surplusCollateral == pledged, "call split");
                if (remaining == 0) {
                    uint256 floorFee = pledged / collateralScale / 50 * collateralScale;
                    require(callerCollateral >= floorFee, "caller below floor");
                    if (callerCollateral == floorFee) _note(floorFee == 0 ? "LoanCalled.zeroFloor" : "LoanCalled.floor");
                } else _note("LoanCalled.borrowerKeepsCollateral");
                _note("LoanCalled");
                if (lenderCollateral != 0)  _note("LoanCalled.lender");
                if (callerCollateral != 0)  _note("LoanCalled.caller");
                if (surplusCollateral != 0) _note("LoanCalled.surplus");
            }
            else if (topic == EXIT_QUEUE_FUNDED) {
                (uint256 lp, uint256 q, uint256 c, uint256 head) =
                    abi.decode(logs_[i].data, (uint256, uint256, uint256, uint256));
                Queue storage queue = queues[uint256(logs_[i].topics[1])];
                require(queue.head + lp == head, "noncontiguous funding");
                queue.head = head;
                queue.quote += q;
                queue.collateral += c;
                _note("ExitQueueFunded");
                if (c != 0) _note("ExitQueueFunded.collateral");
                if (c == 0 && q == 0) _note("ExitQueueFunded.zero");
            }
            else if (topic == MOVE_LOAN)        _note("MoveLoan");
            else if (topic == IMPROVE_LOAN)     _note("ImproveLoan");
            else if (topic == LOAN_CLOSED)      _note("LoanClosed");
            else if (topic == TAKE_COLLATERAL)  _note("TakeCollateralSurplus");
            else if (topic == KICK_COLLATERAL)  _note("KickCollateralSurplusAuction");
            else if (topic == INTEREST_FAILURE) _note("InterestUpdateFailure");
        }
    }

    function _replayPlace(Vm.Log memory log_, bytes32 topic_) internal {
        address lender = address(uint160(uint256(log_.topics[1])));
        Queue storage queue = queues[uint256(log_.topics[2])];
        if (topic_ == MARK) {
            // Funding can precede the mark. The mark still appends at the prior tail.
            (uint256 lp, uint256 start) = abi.decode(log_.data, (uint256, uint256));
            require(queue.remainingLP[lender] == 0 && queue.tail == start, "unexpected mark");
            queue.remainingLP[lender] = lp;
            queue.tail += lp;
            ++queue.marked;
            _note("MarkForWithdrawal");
            return;
        }
        if (topic_ == EXIT_FORFEITED) {
            (uint256 lp, ) = abi.decode(log_.data, (uint256, uint256));
            require(lp != 0 && lp == queue.remainingLP[lender], "forfeited LP");
            delete queue.remainingLP[lender];
            --queue.marked;
            _note("ExitForfeited");
            return;
        }
        (uint256 amount, uint256 redeemed) = abi.decode(log_.data, (uint256, uint256));
        if (topic_ == REMOVE_COLLATERAL) {
            sgLender -= int256(amount);
            _note("RemoveCollateral");
        }
        if (queue.remainingLP[lender] == 0) return;
        if (topic_ == REMOVE_COLLATERAL) queue.collateral -= amount;
        else queue.quote -= amount;
        if (redeemed == 0 && amount != 0) _note("Exit.partialClaim");
        if (redeemed != 0 && amount == 0) _note("Exit.zeroPaymentBurn");
        queue.remainingLP[lender] -= redeemed;
        if (queue.remainingLP[lender] == 0) --queue.marked;
    }

    /// @dev One call to the pool as `actor_`. Its events count only if it succeeded, as they do on chain.
    function _exec(address actor_, bytes memory data_) internal returns (bool ok_, bytes memory ret_) {
        vm.recordLogs();
        vm.prank(actor_);
        (ok_, ret_) = address(pool).call(data_);
        Vm.Log[] memory logs = vm.getRecordedLogs();

        if (ok_) {
            _replay(logs);
        } else {
            _note("revert");
            // The test token checks allowance after the pool emits AddCollateral or DrawDebt.
            // Some Foundry releases discard the logs when transferFrom reverts.
            if (actor_ == pauper &&
                keccak256(ret_) == keccak256(abi.encodeWithSignature("Error(string)", "ERC20: insufficient allowance"))) {
                _note("revert.afterCollateralEvent");
            }
        }

        assertTotals();
    }

    /// @dev **SG1**, **SG2**: the totals added up from events equal the pool's.
    function assertTotals() public view {
        require(sgPledged == int256(pool.pledgedCollateral()), "SG1: replayed pledgedCollateral differs from the pool's");
        require(sgLender  == int256(pool.lenderCollateral()),  "SG2: replayed lenderCollateral differs from the pool's");

        uint256 escrowed;
        for (uint256 i; i < bucketIndexes.length; ++i) {
            uint256 bucket = bucketIndexes[i];
            (, , , uint256 head, uint256 tail, uint256 escrowQuote, uint256 escrowCollateral) = pool.lenderExit(bucket, address(0));
            Queue storage queue = queues[bucket];
            require(queue.head == head && queue.tail == tail, "exit queue bounds");
            require(queue.marked == pool.bucketMarkedLenders(bucket), "marked lenders");
            require(queue.quote == escrowQuote && queue.collateral == escrowCollateral, "exit escrow");
            escrowed += queue.quote;
        }
        require(escrowed == pool.escrowedQuote(), "total quote escrow");
    }

    /// @dev The pool's totals mean what the subgraph's schema says: collateral on loans, and collateral in buckets
    ///      and their exit escrow. Sums the pool's raw state over every loan and bucket this handler has used.
    function assertMeaning() external view {
        uint256 onLoans;
        for (uint256 i = 0; i < loanIds.length; i++) {
            (, , uint256 loanCollateral, , , , ) = pool.loanDetails(loanIds[i]);
            onLoans += loanCollateral;
        }
        require(onLoans == pool.pledgedCollateral(), "SG3: pledgedCollateral is not the collateral on loans");

        uint256 inBuckets;
        for (uint256 i = 0; i < bucketIndexes.length; i++) {
            uint256 bucket = bucketIndexes[i];
            (, uint256 bucketCollateral, ) = pool.bucketInfo(bucket);
            (, , , , , , uint256 escrowCollateral) = pool.lenderExit(bucket, address(0));
            inBuckets += bucketCollateral + escrowCollateral;
        }
        require(inBuckets == pool.lenderCollateral(), "SG4: lenderCollateral is not the collateral in buckets and escrow");
    }

    /***************/
    /*** Helpers ***/
    /***************/

    function actor(uint256 seed_) public view returns (address) {
        return actors[seed_ % actors.length];
    }

    function index(uint256 seed_) public view returns (uint256) {
        return bucketIndexes[seed_ % 3];
    }

    function loanCount() external view returns (uint256) {
        return loanIds.length;
    }

    function _borrowerOf(bytes32 loanId_) internal pure returns (address) {
        return address(uint160(uint256(loanId_) >> 96));
    }

    function _track(bytes32 loanId_) internal {
        for (uint256 i = 0; i < loanIds.length; i++) if (loanIds[i] == loanId_) return;
        loanIds.push(loanId_);
    }

    /// @dev A live loan of `borrower_` other than `except_`, with or without debt as asked; zero if there is none.
    function _otherLoan(address borrower_, bytes32 except_, bool debtFree_, uint256 seed_) internal view returns (bytes32) {
        uint256 count = loanIds.length;
        for (uint256 i = 0; i < count; i++) {
            bytes32 loanId = loanIds[(seed_ % count + i) % count];
            if (loanId == except_ || _borrowerOf(loanId) != borrower_) continue;
            (address live, uint256 t0Debt, , , , , ) = pool.loanDetails(loanId);
            if (live != address(0) && (t0Debt == 0) == debtFree_) return loanId;
        }
        return bytes32(0);
    }

    /// @dev Collateral that covers `debt_` at 1.05 in `bucket_`, with a sliver over for rounding.
    function collateralFor(uint256 debt_, uint256 bucket_) public view returns (uint256) {
        uint256 needed = debt_ * 105 / 100 * 1e18 / utils.indexToPrice(bucket_);
        return needed + needed / 1e9 + 2 * collateralScale;
    }

    /***********************/
    /*** Direct actions  ***/
    /***********************/

    // Each makes one pool call with the given arguments. The fuzzed actions below pick the arguments.

    function doDeposit(address lender_, uint256 bucket_, uint256 amount_) public tick returns (bool ok_) {
        // The deterministic coarse-token cases also use high-price buckets outside the fuzz set.
        uint256 i;
        while (i < bucketIndexes.length && bucketIndexes[i] != bucket_) ++i;
        if (i == bucketIndexes.length) bucketIndexes.push(bucket_);
        (ok_, ) = _exec(lender_, abi.encodeCall(pool.addQuoteToken, (amount_, bucket_, vm.getBlockTimestamp())));
    }

    function doWithdraw(address lender_, uint256 bucket_, uint256 amount_) public tick returns (bool ok_) {
        (bool marked, , , , , , ) = pool.lenderExit(bucket_, lender_);
        (ok_, ) = _exec(lender_, abi.encodeCall(pool.removeQuoteToken, (amount_, bucket_)));
        if (ok_ && marked) _note("RemoveQuoteToken.exitClaim");
    }

    function doMoveQuote(address lender_, uint256 from_, uint256 to_, uint256 amount_) public tick returns (bool ok_) {
        (ok_, ) = _exec(lender_, abi.encodeCall(pool.moveQuoteToken, (amount_, from_, to_, vm.getBlockTimestamp())));
    }

    function doMark(address lender_, uint256 bucket_) public tick returns (bool ok_) {
        (ok_, ) = _exec(lender_, abi.encodeCall(pool.markForWithdrawal, (lender_, bucket_)));
    }

    function doForfeit(address lender_, uint256 bucket_) public tick returns (bool ok_) {
        (ok_, ) = _exec(lender_, abi.encodeCall(pool.forfeitExit, (bucket_, type(uint256).max)));
    }

    function doAddCollateral(address lender_, uint256 bucket_, uint256 amount_) public tick returns (bool ok_) {
        (ok_, ) = _exec(lender_, abi.encodeCall(pool.addCollateral, (amount_, bucket_, vm.getBlockTimestamp())));
    }

    function doRemoveCollateral(address lender_, uint256 bucket_, uint256 amount_) public tick returns (bool ok_) {
        (bool marked, , , , , , ) = pool.lenderExit(bucket_, lender_);
        bytes memory ret;
        (ok_, ret) = _exec(lender_, abi.encodeCall(pool.removeCollateral, (amount_, bucket_)));
        if (!ok_) return false;

        (uint256 removed, ) = abi.decode(ret, (uint256, uint256));
        if (marked) _note(removed != 0 ? "RemoveCollateral.exitClaim.paid" : "RemoveCollateral.exitClaim.zero");
        else        _note("RemoveCollateral.ordinary");
    }

    /// @dev Borrowing always opens a loan. `closing_`, if not zero, is a debt-free loan whose collateral it takes over.
    function doDraw(
        address borrower_,
        uint256 bucket_,
        uint256 amount_,
        uint256 pledge_,
        bytes32 closing_
    ) public tick returns (bytes32 loanId_) {
        (bool ok, bytes memory ret) = _exec(
            borrower_,
            abi.encodeCall(pool.drawDebt, (borrower_, amount_, bucket_, pledge_, closing_))
        );
        if (!ok) return bytes32(0);

        (, loanId_) = abi.decode(ret, (uint256, bytes32));
        _track(loanId_);
        if (closing_ != bytes32(0)) _note("DrawDebt.takesOverCollateral");
    }

    /// @dev Pledging is open to anyone.
    function doPledge(address payer_, bytes32 loanId_, uint256 amount_) public tick returns (bool ok_) {
        (ok_, ) = _exec(payer_, abi.encodeCall(pool.drawDebt, (_borrowerOf(loanId_), 0, 7388, amount_, loanId_)));
    }

    function doRepay(bytes32 loanId_, uint256 amount_, uint256 pull_) public tick returns (bool ok_) {
        address borrower = _borrowerOf(loanId_);
        (ok_, ) = _exec(borrower, abi.encodeCall(pool.repayDebt, (borrower, amount_, pull_, borrower, 7388, loanId_)));
    }

    function doMoveLoan(
        bytes32 loanId_,
        bytes32 toLoanId_,
        uint256 toBucket_,
        uint256 debt_,
        uint256 collateral_
    ) public tick returns (bytes32 toLoanIdOut_) {
        address borrower = _borrowerOf(loanId_);
        (bool ok, bytes memory ret) = _exec(
            borrower,
            abi.encodeCall(pool.moveLoan, (borrower, loanId_, toLoanId_, toBucket_, debt_, collateral_))
        );
        if (!ok) return bytes32(0);

        (toLoanIdOut_, , ) = abi.decode(ret, (bytes32, uint256, uint256));
        _track(toLoanIdOut_);
    }

    function doImproveLoan(address caller_, bytes32 loanId_, uint256 toBucket_) public tick returns (bytes32 newLoanId_) {
        (bool ok, bytes memory ret) = _exec(caller_, abi.encodeCall(pool.improveLoan, (loanId_, toBucket_)));
        if (!ok) return bytes32(0);

        (newLoanId_, ) = abi.decode(ret, (bytes32, uint256));
        require(newLoanId_ == loanId_, "improvement replaced the loan");
    }

    function doRenew(bytes32 loanId_, uint256 cap_) public tick returns (bytes32 newLoanId_) {
        address borrower = _borrowerOf(loanId_);
        (, , , , uint256 bucket, , ) = pool.loanDetails(loanId_);
        (bool ok, bytes memory ret) = _exec(borrower, abi.encodeCall(pool.renewLoan, (borrower, loanId_, bucket, cap_)));
        if (!ok) return bytes32(0);
        uint256 paid;
        (newLoanId_, , paid) = abi.decode(ret, (bytes32, uint256, uint256));
        require(newLoanId_ != loanId_, "renewal reused the loan");
        _track(newLoanId_);
        _note(paid == 0 ? "renewLoan.cashless" : "renewLoan.paid");
    }

    function doCall(address caller_, bytes32 loanId_) public tick returns (bool ok_) {
        (, , beforeCall[loanId_], , , , ) = pool.loanDetails(loanId_);
        (ok_, ) = _exec(caller_, abi.encodeCall(pool.callLoan, (loanId_)));
    }

    function doBatch(address caller_, bytes32[] memory ids_) public tick returns (bool ok_) {
        uint256 calls = seen["LoanCalled"];
        for (uint256 i; i < ids_.length; ++i) {
            (, , beforeCall[ids_[i]], , , , ) = pool.loanDetails(ids_[i]);
        }
        (ok_, ) = _exec(caller_, abi.encodeCall(pool.callLoans, (ids_)));
        if (ok_) {
            require(seen["LoanCalled"] == calls + ids_.length, "missing per-loan call");
            _note("callLoans");
        }
    }

    function doAdvance(uint256 elapsed_) public tick {
        vm.warp(vm.getBlockTimestamp() + elapsed_);
        vm.roll(vm.getBlockNumber() + 1 + elapsed_ / 12);
    }

    function doKickCollateral(address kicker_) public tick returns (bool ok_) {
        (ok_, ) = _exec(kicker_, abi.encodeCall(pool.kickCollateralSurplusAuction, ()));
    }

    function doTakeCollateral(address taker_, uint256 maxAjna_) public tick returns (bool ok_) {
        (ok_, ) = _exec(taker_, abi.encodeCall(pool.takeCollateralSurplus, (maxAjna_, type(uint256).max)));
    }

    /**********************/
    /*** Fuzzed actions ***/
    /**********************/

    /// @dev Matured deposits in every bucket and one loan in each, so that runs start with something to act on.
    function seed() external {
        require(loanIds.length == 0, "already seeded");
        for (uint256 i = 0; i < 3; i++) {
            doDeposit(actors[0], bucketIndexes[i], 10_000e18);
            doDeposit(actors[1], bucketIndexes[i], 5_000e18);
        }
        doAdvance(2 * DEPOSIT_MATURITY_EPOCH);
        for (uint256 i = 0; i < 3; i++) {
            doDraw(actors[2], bucketIndexes[i], 3_000e18, 2 * collateralFor(3_000e18, bucketIndexes[i]), bytes32(0));
        }
        require(loanIds.length == 3, "seed loans were not drawn");
    }

    function deposit(uint256 actorSeed_, uint256 bucketSeed_, uint256 amountSeed_) external {
        doDeposit(actor(actorSeed_), index(bucketSeed_), bound(amountSeed_, 1e15, 1e24));
    }

    function withdraw(uint256 actorSeed_, uint256 bucketSeed_, uint256 amountSeed_) external {
        uint256 amount = amountSeed_ % 3 == 0 ? type(uint256).max : bound(amountSeed_, 1e15, 1e24);
        doWithdraw(actor(actorSeed_), index(bucketSeed_), amount);
    }

    function moveQuote(uint256 actorSeed_, uint256 fromSeed_, uint256 toSeed_, uint256 amountSeed_) external {
        uint256 from = index(fromSeed_);
        uint256 to   = index(toSeed_);
        if (from == to) to = index(toSeed_ % 3 + 1);
        doMoveQuote(actor(actorSeed_), from, to, bound(amountSeed_, 1e15, 1e24));
    }

    function mark(uint256 actorSeed_, uint256 bucketSeed_) external {
        doMark(actor(actorSeed_), index(bucketSeed_));
    }

    function forfeitExit(uint256 actorSeed_, uint256 bucketSeed_) external {
        doForfeit(actor(actorSeed_), index(bucketSeed_));
    }

    /// @dev Amounts are not rounded to the collateral token's precision: the pool does that.
    function addCollateral(uint256 actorSeed_, uint256 bucketSeed_, uint256 amountSeed_) external {
        doAddCollateral(actor(actorSeed_), index(bucketSeed_), bound(amountSeed_, 1, 1e24));
    }

    function removeCollateral(uint256 actorSeed_, uint256 bucketSeed_, uint256 amountSeed_) external {
        uint256 amount = amountSeed_ % 2 == 0 ? type(uint256).max : bound(amountSeed_, 1, 1e24);
        doRemoveCollateral(actor(actorSeed_), index(bucketSeed_), amount);
    }

    /// @dev Pledges the least the pool accepts, or up to three times that, so that loans become callable both by
    ///      falling under collateralization and by expiring with collateral to spare.
    function draw(uint256 actorSeed_, uint256 bucketSeed_, uint256 amountSeed_, uint256 cushionSeed_, uint256 closeSeed_) external {
        address borrower = actor(actorSeed_);
        uint256 bucket   = index(bucketSeed_);
        uint256 amount   = bound(amountSeed_, 1e16, 1e22);
        uint256 toPledge = collateralFor(amount, bucket);
        if (cushionSeed_ % 3 != 0) toPledge += toPledge * (cushionSeed_ % 200) / 100;

        // one draw in three takes over the collateral of a debt-free loan of the borrower's, if there is one
        bytes32 closing = closeSeed_ % 3 == 0 ? _otherLoan(borrower, bytes32(0), true, closeSeed_) : bytes32(0);
        if (closing != bytes32(0) && closeSeed_ % 2 == 0) toPledge = 0;

        doDraw(borrower, bucket, amount, toPledge, closing);
    }

    function pledge(uint256 actorSeed_, uint256 loanSeed_, uint256 amountSeed_) external {
        doPledge(actor(actorSeed_), loanIds[loanSeed_ % loanIds.length], bound(amountSeed_, 1, 1e24));
    }

    function repay(uint256 loanSeed_, uint256 repaySeed_, uint256 pullSeed_) external {
        bytes32 loanId = loanIds[loanSeed_ % loanIds.length];
        (, , uint256 loanCollateral, , , , ) = pool.loanDetails(loanId);

        uint256 amount = repaySeed_ % 4 == 0 ? type(uint256).max : repaySeed_ % 4 == 1 ? 0 : bound(repaySeed_, 1e15, 1e22);
        uint256 pull   = pullSeed_ % 3 == 0 ? 0 : pullSeed_ % 3 == 1 ? loanCollateral : loanCollateral * (pullSeed_ % 100) / 100;
        doRepay(loanId, amount, pull);
    }

    function moveLoan(uint256 loanSeed_, uint256 toSeed_, uint256 debtSeed_, uint256 collateralSeed_) external {
        bytes32 loanId = loanIds[loanSeed_ % loanIds.length];
        (, , uint256 loanCollateral, , , , ) = pool.loanDetails(loanId);

        uint256 collateralToMove = collateralSeed_ % 3 == 0 ? type(uint256).max : loanCollateral * (collateralSeed_ % 101) / 100;
        if (debtSeed_ % 3 == 0) {
            // collateral alone, into another loan of the borrower's
            bytes32 other = _otherLoan(_borrowerOf(loanId), loanId, debtSeed_ % 2 == 0, debtSeed_);
            if (other == bytes32(0)) return;
            (, , , , uint256 otherBucket, , ) = pool.loanDetails(other);
            doMoveLoan(loanId, other, otherBucket, 0, collateralToMove);
        } else {
            uint256 debtToMove = debtSeed_ % 3 == 1 ? type(uint256).max : bound(debtSeed_, 1e15, 1e22);
            doMoveLoan(loanId, bytes32(0), index(toSeed_), debtToMove, collateralToMove);
        }
    }

    function improveLoan(uint256 actorSeed_, uint256 loanSeed_, uint256 toSeed_) external {
        doImproveLoan(actor(actorSeed_), loanIds[loanSeed_ % loanIds.length], index(toSeed_));
    }

    function renewLoan(uint256 loanSeed_, bool allowRepayment_) external {
        doRenew(loanIds[loanSeed_ % loanIds.length], allowRepayment_ ? type(uint256).max : 0);
    }

    function callLoans(uint256 actorSeed_, uint256 first_, uint256 second_) external {
        bytes32[] memory ids = new bytes32[](2);
        ids[0] = loanIds[first_ % loanIds.length];
        ids[1] = loanIds[second_ % loanIds.length];
        doAdvance(31 days);
        doBatch(actor(actorSeed_), ids);
    }

    /// @dev `pastExpiry_` first moves just past the loan's expiry, where any loan with debt can be called.
    function callLoan(uint256 actorSeed_, uint256 loanSeed_, bool pastExpiry_) external {
        bytes32 loanId = loanIds[loanSeed_ % loanIds.length];
        (, uint256 t0Debt, , , , uint256 expiry, ) = pool.loanDetails(loanId);
        if (t0Debt == 0) return;
        if (pastExpiry_ && clock <= expiry) doAdvance(expiry + 1 - clock);
        doCall(actor(actorSeed_), loanId);
    }

    /// @dev Up to six days, and one time in five up to four hundred: long enough for interest to outgrow collateral.
    function advance(uint256 secondsSeed_) external {
        doAdvance(1 + secondsSeed_ % (secondsSeed_ % 5 == 0 ? 400 days : 6 days));
    }

    function updateInterest() external tick {
        _exec(actors[0], abi.encodeCall(pool.updateInterest, ()));
    }

    /// @dev Collateral sent straight to the pool belongs to neither total: it is collateral surplus.
    function donateCollateral(uint256 amountSeed_) external tick {
        collateral.mint(address(pool), bound(amountSeed_, 1, 1e24) / collateralScale + 1);
        assertTotals();
    }

    /// @dev A call that reverts after the pool has emitted its event: adding or pledging collateral the caller
    ///      does not have. Nothing of it reaches the chain, so nothing of it may reach the totals.
    function unfunded(uint256 bucketSeed_, uint256 loanSeed_, uint256 amountSeed_, bool pledge_) external {
        uint256 amount = bound(amountSeed_, 1e18, 1e24);
        if (pledge_) require(!doPledge(pauper, loanIds[loanSeed_ % loanIds.length], amount), "an unfunded pledge went through");
        else         require(!doAddCollateral(pauper, index(bucketSeed_), amount), "an unfunded addCollateral went through");
    }

    function kickCollateral(uint256 actorSeed_) external {
        doKickCollateral(actor(actorSeed_));
    }

    /// @dev The whole lot, or what an Ajna budget for about half of it buys. Sells collateral that is in neither total.
    function takeCollateral(uint256 actorSeed_, uint256 fractionSeed_) external {
        (uint256 unclaimed, , , ) = pool.collateralSurplusInfo();
        uint256 budget = type(uint256).max;
        if (fractionSeed_ % 3 != 0) {
            try utils.collateralSurplusAuctionPriceAt(address(pool), clock) returns (uint256 price) {
                budget = (unclaimed / 2 * price + 1e18 - 1) / 1e18;
            } catch {}
        }
        doTakeCollateral(actor(actorSeed_), budget);
    }
}

contract SubgraphReplayInvariants is StdInvariant, Test {

    SubgraphReplayHandler internal handler;

    function _newHandler(uint8 quoteDecimals_, uint8 collateralDecimals_, uint256 rate_) internal returns (SubgraphReplayHandler) {
        Token              ajna       = new Token('Ajna', 'AJNA');
        TokenWithNDecimals collateral = new TokenWithNDecimals('Collateral', 'COL', collateralDecimals_);
        TokenWithNDecimals quote      = new TokenWithNDecimals('Quote', 'QUOTE', quoteDecimals_);
        ERC20PoolFactory factory = new ERC20PoolFactory(address(ajna));
        ERC20Pool pool = ERC20Pool(factory.deployPool(address(collateral), address(quote), 30 days, rate_));
        return new SubgraphReplayHandler(pool, quote, collateral, ajna);
    }

    function setUp() public {
        // A high starting rate makes it possible for debt to outgrow collateral within a run.
        handler = _newHandler(
            uint8(vm.envOr("QUOTE_PRECISION", uint256(18))),
            uint8(vm.envOr("COLLATERAL_PRECISION", uint256(18))),
            1e18
        );
        handler.seed();
        handler.assertTotals();
        handler.assertMeaning();

        bytes4[] memory selectors = new bytes4[](21);
        selectors[0]  = handler.deposit.selector;
        selectors[1]  = handler.withdraw.selector;
        selectors[2]  = handler.moveQuote.selector;
        selectors[3]  = handler.mark.selector;
        selectors[4]  = handler.addCollateral.selector;
        selectors[5]  = handler.removeCollateral.selector;
        selectors[6]  = handler.draw.selector;
        selectors[7]  = handler.pledge.selector;
        selectors[8]  = handler.repay.selector;
        selectors[9]  = handler.moveLoan.selector;
        selectors[10] = handler.improveLoan.selector;
        selectors[11] = handler.callLoan.selector;
        selectors[12] = handler.advance.selector;
        selectors[13] = handler.updateInterest.selector;
        selectors[14] = handler.donateCollateral.selector;
        selectors[15] = handler.kickCollateral.selector;
        selectors[16] = handler.takeCollateral.selector;
        selectors[17] = handler.unfunded.selector;
        selectors[18] = handler.renewLoan.selector;
        selectors[19] = handler.callLoans.selector;
        selectors[20] = handler.forfeitExit.selector;
        targetSelector(FuzzSelector({addr: address(handler), selectors: selectors}));
        targetContract(address(handler));
    }

    /// @dev The handler also checks this after every pool call, so a failure names the call.
    function invariant_subgraph_collateral_totals() external view {
        handler.assertTotals();
        handler.assertMeaning();
    }

    /// @dev Fails if the cases the rules were written for cannot be reached: a pass of the invariant that never
    ///      called a loan or claimed collateral from escrow would say nothing about them.
    function test_subgraph_replay_reaches_every_rule() external {
        address lender   = handler.actors(0);
        address borrower = handler.actors(2);
        address caller   = handler.actors(3);
        uint256 bucket   = handler.index(1);

        // the lender asks to leave a bucket whose deposit is lent out
        handler.doDeposit(lender, bucket, 1_000e18);
        handler.doAdvance(2 * DEPOSIT_MATURITY_EPOCH);
        bytes32 roomy = handler.doDraw(borrower, bucket, 12_500e18, 3 * handler.collateralFor(12_500e18, bucket), bytes32(0));
        assertTrue(roomy != bytes32(0), "roomy loan was not drawn");
        assertTrue(handler.doMark(lender, bucket), "lender could not mark");

        // an expired loan with collateral to spare pays lenders, caller and surplus, and leaves the borrower the rest
        handler.doAdvance(31 days);
        assertTrue(handler.doCall(caller, roomy), "expired loan could not be called");
        assertGt(handler.seen("LoanCalled.lender"), 0);
        assertGt(handler.seen("LoanCalled.caller"), 0);
        assertGt(handler.seen("LoanCalled.surplus"), 0);
        assertGt(handler.seen("LoanCalled.borrowerKeepsCollateral"), 0);

        // the call's collateral funded the lender's place: it is claimed from escrow
        assertGt(handler.seen("ExitQueueFunded.collateral"), 0);
        assertTrue(handler.doRemoveCollateral(lender, bucket, type(uint256).max), "lender could not claim collateral");
        assertGt(handler.seen("RemoveCollateral.exitClaim.paid"), 0);

        // the borrower takes back what the call left, then borrows again on a debt-free loan's collateral
        (, , uint256 left, , , , ) = handler.pool().loanDetails(roomy);
        assertTrue(handler.doRepay(roomy, 0, left / 2), "borrower could not pull");
        assertGt(handler.seen("RepayDebt.pull"), 0);
        handler.doDeposit(handler.actors(1), bucket, 5_000e18);
        handler.doAdvance(2 * DEPOSIT_MATURITY_EPOCH);
        bytes32 tight = handler.doDraw(borrower, bucket, 100e18, handler.collateralFor(100e18, bucket), roomy);
        assertTrue(tight != bytes32(0), "tight loan was not drawn");
        assertGt(handler.seen("DrawDebt.takesOverCollateral"), 0);

        // An underwater loan with no borrower remainder pays the caller at least 2%, in whole units.
        bytes32 doomed = handler.doDraw(borrower, bucket, 1_000e18, handler.collateralFor(1_000e18, bucket), bytes32(0));
        assertTrue(doomed != bytes32(0), "doomed loan was not drawn");
        handler.doAdvance(400 days);
        assertTrue(handler.doCall(caller, doomed), "undercollateralized loan could not be called");
        assertGt(handler.seen("LoanCalled.floor"), 0);

        // lender collateral outside the exit queue
        assertTrue(handler.doAddCollateral(caller, bucket, 5e18 + 123), "collateral could not be added");
        assertTrue(handler.doRemoveCollateral(caller, bucket, 1e18), "collateral could not be removed");
        assertGt(handler.seen("RemoveCollateral.ordinary"), 0);

        // a call that emits and then reverts leaves no trace
        handler.unfunded(1, 0, 3e18, false);
        handler.unfunded(1, 0, 3e18, true);
        assertEq(handler.seen("revert.afterCollateralEvent"), 2);

        handler.assertTotals();
        handler.assertMeaning();
        _renewAndCallAcrossBuckets();
        _mixedClaims(true);
        _mixedClaims(false);
        _forfeitAndSweepBucket();
        _forfeitAndSweepEscrow();
        _zeroPaymentBurn();
        _dustCallFees();
    }

    function _renewAndCallAcrossBuckets() internal {
        SubgraphReplayHandler h = _newHandler(handler.quote().decimals(), handler.collateral().decimals(), 0.05e18);
        address lender = h.actors(0);
        address caller = h.actors(3);
        for (uint256 i; i < 3; ++i) assertTrue(h.doDeposit(lender, h.index(i), 1_000e18));
        h.doAdvance(2 * DEPOSIT_MATURITY_EPOCH);
        bytes32 first = h.doDraw(h.actors(1), 4156, 1_000e18, 2_000e18, bytes32(0));
        bytes32 second = h.doDraw(h.actors(2), 4900, 100e18, h.collateralFor(100e18, 4900), bytes32(0));
        assertNotEq(second, bytes32(0));
        assertEq(h.doImproveLoan(caller, second, 2550), second);
        assertEq(h.seen("ImproveLoan"), 1);
        bytes32 replacement = h.doRenew(first, 0);
        assertEq(h.seen("renewLoan.cashless"), 1);
        h.doAdvance(7 days);
        // Once the bucket is fully lent, the margin on accrued interest must be repaid on renewal.
        bytes32[] memory ids = new bytes32[](2);
        ids[0] = h.doRenew(replacement, type(uint256).max);
        ids[1] = second;
        assertEq(h.seen("renewLoan.paid"), 1);
        assertEq(h.seen("RepayDebt.repay"), 1);
        assertTrue(h.doMark(lender, 4156));
        assertTrue(h.doMark(lender, 2550));
        h.doAdvance(31 days);
        assertTrue(h.doBatch(caller, ids));
        assertEq(h.seen("LoanCalled"), 2);
        h.assertMeaning();
    }

    // At par, the first lender's 1,000 LP are funded by 500 quote and 500 collateral.
    // A partial claim in either token leaves the mark intact. Reuse the place in this same block.
    function _mixedClaims(bool quoteFirst_) internal {
        SubgraphReplayHandler h = _newHandler(handler.quote().decimals(), handler.collateral().decimals(), 0.05e18);
        address lender = h.actors(0);
        uint256 bucket = 4156;
        assertTrue(h.doDeposit(lender, bucket, 1_000e18));
        h.doAdvance(2 * DEPOSIT_MATURITY_EPOCH);
        assertNotEq(h.doDraw(h.actors(2), bucket, 500e18, 1_000e18, bytes32(0)), bytes32(0));
        assertTrue(h.doAddCollateral(h.actors(1), bucket, 1_000e18));
        assertTrue(h.doMark(lender, bucket));
        if (quoteFirst_) {
            assertTrue(h.doWithdraw(lender, bucket, 100e18));
            assertTrue(h.doRemoveCollateral(lender, bucket, type(uint256).max));
            assertTrue(h.doWithdraw(lender, bucket, type(uint256).max));
        } else {
            assertTrue(h.doRemoveCollateral(lender, bucket, 100e18));
            assertTrue(h.doWithdraw(lender, bucket, type(uint256).max));
            assertTrue(h.doRemoveCollateral(lender, bucket, type(uint256).max));
        }
        assertEq(h.seen("Exit.partialClaim"), 2);
        assertEq(h.pool().bucketMarkedLenders(bucket), 0);
        assertTrue(h.doDeposit(lender, bucket, 100e18));
        assertTrue(h.doMark(lender, bucket));
        assertEq(h.seen("MarkForWithdrawal"), 2);
        h.assertMeaning();
    }

    // Coarse token cases from ERC20PoolForfeitExitTest and ERC20PoolLenderExitDustTest.
    // Each uses a fixed precision to reproduce a particular boundary in whole token units.
    function _forfeitAndSweepBucket() internal {
        SubgraphReplayHandler h = _newHandler(6, 6, 0.05e18);
        address lender = h.actors(0);
        uint256 bucket = 1386;
        uint256 debt = 50 * h.quoteScale();
        assertTrue(h.doDeposit(lender, bucket, debt));
        h.doAdvance(2 * DEPOSIT_MATURITY_EPOCH);
        bytes32 id = h.doDraw(h.actors(1), bucket, debt, h.collateralScale(), bytes32(0));
        h.doAdvance(31 days);
        assertTrue(h.doCall(h.actors(2), id));
        assertTrue(h.doMark(lender, bucket));
        assertTrue(h.doForfeit(lender, bucket));
        assertEq(h.seen("ExitQueueFunded.zero"), 1);
        assertEq(h.seen("ExitRemainderToSurplus.collateral"), 1);
        assertEq(h.seen("ExitForfeited"), 1);
        h.assertMeaning();
    }

    function _forfeitAndSweepEscrow() internal {
        SubgraphReplayHandler h = _newHandler(18, 8, 0.05e18);
        uint256 bucket = 1987;
        assertTrue(h.doDeposit(h.actors(0), bucket, 6_000e18));
        assertTrue(h.doDeposit(h.actors(1), bucket, 4_000e18));
        h.doAdvance(2 * DEPOSIT_MATURITY_EPOCH);
        bytes32 id = h.doDraw(h.actors(2), bucket, 10_000e18, 1e18, bytes32(0));
        h.doAdvance(31 days);
        assertTrue(h.doMark(h.actors(0), bucket));
        assertTrue(h.doMark(h.actors(1), bucket));
        assertTrue(h.doCall(h.actors(3), id));
        for (uint256 i; i < 2; ++i) assertTrue(h.doRemoveCollateral(h.actors(i), bucket, type(uint256).max));
        assertEq(h.seen("Exit.partialClaim"), 2);
        for (uint256 i; i < 2; ++i) assertTrue(h.doForfeit(h.actors(i), bucket));
        assertEq(h.seen("ExitForfeited"), 2);
        assertEq(h.seen("ExitEscrowToSurplus.collateral"), 1);
        h.assertMeaning();
    }

    function _zeroPaymentBurn() internal {
        SubgraphReplayHandler h = _newHandler(6, 18, 0.05e18);
        address lender = h.actors(0);
        assertTrue(h.doDeposit(h.actors(1), 2550, 1_000e18));
        h.doAdvance(2 * DEPOSIT_MATURITY_EPOCH);
        assertTrue(h.doAddCollateral(lender, 2550, 1));
        assertTrue(h.doMark(lender, 2550));
        assertTrue(h.doWithdraw(lender, 2550, type(uint256).max));
        assertEq(h.seen("Exit.zeroPaymentBurn"), 1);
        h.assertMeaning();
    }

    function _dustCallFees() internal {
        SubgraphReplayHandler h = _newHandler(18, 6, 0.05e18);
        uint256 unit = h.collateralScale();
        assertTrue(h.doDeposit(h.actors(0), 4156, 90 * unit));
        h.doAdvance(2 * DEPOSIT_MATURITY_EPOCH);
        bytes32[] memory ids = new bytes32[](2);
        for (uint256 i; i < 2; ++i) ids[i] = h.doDraw(h.actors(1), 4156, 45 * unit, 48 * unit, bytes32(0));
        h.doAdvance(180 days);
        assertTrue(h.doBatch(h.actors(2), ids));
        // Each 48-unit loan rounds to zero independently, even though 96 units would pay one.
        assertEq(h.seen("LoanCalled.zeroFloor"), 2);
        h.assertMeaning();
    }

    function test_subgraph_rejects_unsupported_precisions() external {
        ERC20PoolFactory factory = new ERC20PoolFactory(address(new Token("Ajna", "AJNA")));
        address valid = address(new Token("Valid", "OK"));
        uint8[3] memory invalid = [uint8(0), 5, 19];
        for (uint256 i; i < invalid.length; ++i) {
            address token = address(new TokenWithNDecimals("Unsupported", "BAD", invalid[i]));
            vm.expectRevert(IPoolFactory.DecimalsNotCompliant.selector);
            factory.deployPool(token, valid, 30 days, 0.05e18);
            vm.expectRevert(IPoolFactory.DecimalsNotCompliant.selector);
            factory.deployPool(valid, token, 30 days, 0.05e18);
        }
    }
}
