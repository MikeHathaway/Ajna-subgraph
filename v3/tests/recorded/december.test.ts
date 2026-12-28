// Historical e7661ccc recording. Keep its inputs and expectations frozen.
import { BucketBankruptcy, ExitRemainderToSurplus } from "../../generated/templates/ERC20PoolDecember/ERC20Pool"
// 268 events in 141 blocks, 1052 contract reads mocked with what the chain returned at
// the end of each block, and 719 checks of the entities against the chain's final state.
// Contracts: ajna-v3 e7661cccc90468f14e277f95f97da85577a44ca1.
import { assert, clearStore, describe, log, newMockEvent, test } from "matchstick-as/assembly/index"
import { store } from "@graphprotocol/graph-ts"

import { PoolCreated } from "../../generated/ERC20PoolFactory/ERC20PoolFactoryOld"
import { handleLegacyPoolCreated } from "../../src/mappings/erc-20-pool-factory"
import { AddCollateral, AddQuoteToken, ApproveLPTransferors, DecreaseLPAllowance, DrawDebt, ExitQueueFunded, Flashloan, ImproveLoan, IncreaseLPAllowance, InterestUpdateFailure, KickCollateralSurplusAuction, KickQuoteSurplusAuction, LoanCalled, LoanClosed, MarkForWithdrawal, MoveLoan, MoveQuoteToken, RemoveCollateral, RemoveQuoteToken, RepayDebt, RevokeLPAllowance, RevokeLPTransferors, SetBorrowerDelegates, SetExitDelegates, TakeCollateralSurplus, TakeQuoteSurplus, TransferLP, UpdateInterestRate } from "../../generated/templates/ERC20Pool/ERC20Pool"
import { handleAddCollateral, handleAddQuoteToken, handleApproveLPTransferors, handleBucketBankruptcy, handleDecreaseLPAllowance, handleDrawDebt, handleExitQueueFunded, handleLegacyExitRemainderToSurplus, handleFlashloan, handleImproveLoan, handleIncreaseLPAllowance, handleInterestUpdateFailure, handleKickCollateralSurplusAuction, handleKickQuoteSurplusAuction, handleLoanCalled, handleLoanClosed, handleMarkForWithdrawal, handleMoveLoan, handleMoveQuoteToken, handleRemoveCollateral, handleRemoveQuoteToken, handleRepayDebt, handleRevokeLPAllowance, handleRevokeLPTransferors, handleSetBorrowerDelegates, handleSetExitDelegates, handleTakeCollateralSurplus, handleTakeQuoteSurplus, handleTransferLP, handleUpdateInterestRate } from "../../src/mappings/erc-20-pool"
import { Approval as PositionApproval, ApprovalForAll as PositionApprovalForAll, Burn as PositionBurn, MemorializePosition as PositionMemorializePosition, Mint as PositionMint, MoveLiquidity as PositionMoveLiquidity, RedeemPosition as PositionRedeemPosition, Transfer as PositionTransfer } from "../../generated/PositionManager/PositionManager"
import { handleApproval, handleApprovalForAll, handleBurn, handleMemorializePosition, handleMint, handleMoveLiquidity, handleRedeemPosition, handleTransfer } from "../../src/mappings/position-manager"
import { allDeployments } from "../../src/utils/deployments"
import { A, AA, F, L, P, S, T, U, UA, place, returns, reverts } from "../utils/replay"

const SIG_LOAN_TERM = "loanTerm():(uint256)"
const SIG_NAME = "name():(string)"
const SIG_SYMBOL = "symbol():(string)"
const SIG_COLLATERAL_SCALE = "collateralScale():(uint256)"
const SIG_QUOTE_TOKEN_SCALE = "quoteTokenScale():(uint256)"
const SIG_TOTAL_T0_DEBT = "totalT0Debt():(uint256)"
const SIG_POOL_DETAILS_MULTICALL = "poolDetailsMulticall(address):((uint256,uint256,uint256),(uint256,uint256,uint256,uint256),(uint256,uint256,uint256,uint256,uint256),(uint256,uint256,uint256,uint256,uint256))"
const SIG_POOL_BALANCE_DETAILS = "poolBalanceDetails(address):((uint256,uint256,uint256,uint256,uint256,uint256,uint256))"
const SIG_BUCKET_INFO = "bucketInfo(address,uint256):(uint256,uint256,uint256,uint256,uint256)"
const SIG_BUCKET_T0_DEBT = "bucketT0Debt(uint256):(uint256)"
const SIG_LENDER_INFO = "lenderInfo(uint256,address):(uint256,uint256)"
const SIG_LENDER_POSITION = "lenderPosition(address,uint256,address):(uint256,bool,uint256,uint256,uint256)"
const SIG_LENDER_EXIT = "lenderExit(uint256,address):(bool,uint256,uint256,uint256,uint256,uint256,uint256)"
const SIG_POOL_BUCKET_INFO = "bucketInfo(uint256):(uint256,uint256,uint256)"
const SIG_BUCKET_EXCHANGE_RATE = "bucketExchangeRate(uint256):(uint256)"
const SIG_INFLATOR_INFO = "inflatorInfo():(uint256,uint256)"
const SIG_LOAN_DETAILS = "loanDetails(bytes32):(address,uint256,uint256,uint256,uint256,uint256,uint256)"
const SIG_GET_POSITION_INFO = "getPositionInfo(uint256,uint256):(uint256,uint256)"

// what the scenario deployed and who acted in it
const deployer = "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266"
const lenderA = "0x70997970c51812dc3a010c7d01b50e0d17dc79c8"
const lenderB = "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc"
const borrowerA = "0x90f79bf6eb2c4f870365e785982e1f101e93b906"
const borrowerB = "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65"
const keeper = "0x9965507d1a55bcc2695c58ba16fb37d819b0a4dc"
const delegate = "0x976ea74026e726554db657fa54763abd0c3a0aa9"
const positionOwner = "0x14dc79964da2c08b23698b3d3cc7ca32193d9955"
const positionBuyer = "0x23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f"
const other = "0xa0ee7a142d267c1f36714e4a8f75612f20a79720"
const P1 = "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3"
const P2 = "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b"
const P3 = "0xa12ffa0b9f159bb4c54bce579611927addc51610"
const P4 = "0x400890feb77e0e555d02f8969ca00850f65b96d2"
const ajnaToken = "0x5fbdb2315678afecb367f032d93f642f64180aa3"
const collToken = "0xe7f1725e7734ce288f8367e1bb143e90bb3f0512"
const quoteToken = "0x9fe46736679d2d9a65f0992f2272de9f3c7fa6e0"
const coll8Token = "0xcf7ed3acca5a467e9e704c703e8d87f634fb0fc9"
const quote18Token = "0xdc64a140aa3e981100a9beca4e685f962f0cf6c9"
const factory1 = "0x00000000000000000000000000000000000000f1"
const manager1 = "0x00000000000000000000000000000000000000a1"
const info1 = "0x00000000000000000000000000000000000000b1"
const multicall1 = "0x00000000000000000000000000000000000000c1"
const factory2 = "0x00000000000000000000000000000000000000f2"
const manager2 = "0x00000000000000000000000000000000000000a2"
const info2 = "0x00000000000000000000000000000000000000b2"
const multicall2 = "0x00000000000000000000000000000000000000c2"
const beforeReadersLoan = "0xa0ee7a142d267c1f36714e4a8f75612f20a79720000000000000000000000001"
const roomyLoan = "0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001"
const eightDecimalsLoan = "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002"
const repaidLoan = "0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000003"
const improvedLoan = "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000004"
const movedLoan = "0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000005"
const redrawnLoan = "0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000006"
const movedToLoan = "0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000007"
const renewedLoan = "0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000008"
const improvedToLoan = "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000009"
const fromPositionLoan = "0x15d34aaf54267db7d7c367839aaf71a00a2c6a6500000000000000000000000a"
const oneBlockLoan = "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000001"

// The recording stands on the deployments of tests/fixtures/december.json.
function configured(): boolean {
  const deployments = allDeployments()
  if (deployments.length != 2 || deployments[0].version != "e7661ccc" || deployments[1].version != "e7661ccc") return false
  if (deployments[0].factory.toHexString() != "0x00000000000000000000000000000000000000f1") return false
  if (deployments[1].factory.toHexString() != "0x00000000000000000000000000000000000000f2") return false
  return true
}

function block17(): void {
  returns(factory1, "loanTerm", SIG_LOAN_TERM, [], [U("2592000")])
  reverts(factory2, "loanTerm", SIG_LOAN_TERM, [])
  returns(collToken, "name", SIG_NAME, [], [S("Wrapped Collateral")])
  returns(collToken, "symbol", SIG_SYMBOL, [], [S("WCOL")])
  returns(quoteToken, "name", SIG_NAME, [], [S("Quote Dollar")])
  returns(quoteToken, "symbol", SIG_SYMBOL, [], [S("QUSD")])
  returns(P1, "collateralScale", SIG_COLLATERAL_SCALE, [], [U("1")])
  returns(P1, "quoteTokenScale", SIG_QUOTE_TOKEN_SCALE, [], [U("1000000000000")])
  returns(P1, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("0")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("0"), U("1000000000000000000"), U("1000000000000000000")]), T([U("12500000000000000"), U("50000000000000000"), U("50000000000000000"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("0"), U("0"), U("0"), U("0"), U("0"), U("0"), U("0")])])
  {
    const e = changetype<PoolCreated>(newMockEvent())
    place(e, factory1, 17, "1750000204", "0xdde57794a32b30e510a78ae72a6ac4edc740f0597c9f16331eaba710d87c861f", 0, [P("pool_", A(P1)), P("collateral_", A(collToken)), P("quote_", A(quoteToken))])
    handleLegacyPoolCreated(e)
  }
}

function block18(): void {
  returns(coll8Token, "name", SIG_NAME, [], [S("Eight Decimal Collateral")])
  returns(coll8Token, "symbol", SIG_SYMBOL, [], [S("COL8")])
  returns(quote18Token, "name", SIG_NAME, [], [S("Eighteen Decimal Quote")])
  returns(quote18Token, "symbol", SIG_SYMBOL, [], [S("Q18")])
  returns(P2, "collateralScale", SIG_COLLATERAL_SCALE, [], [U("10000000000")])
  returns(P2, "quoteTokenScale", SIG_QUOTE_TOKEN_SCALE, [], [U("1")])
  returns(P2, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("0")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P2)], [T([U("0"), U("1000000000000000000"), U("1000000000000000000")]), T([U("500000000000000000"), U("2000000000000000000"), U("2000000000000000000"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P2)], [T([U("0"), U("0"), U("0"), U("0"), U("0"), U("0"), U("0")])])
  {
    const e = changetype<PoolCreated>(newMockEvent())
    place(e, factory1, 18, "1750000216", "0xd6ac010dd515492c5cb7a3955297c74affb86ca7e253cd37c9da553cc48af685", 0, [P("pool_", A(P2)), P("collateral_", A(coll8Token)), P("quote_", A(quote18Token))])
    handleLegacyPoolCreated(e)
  }
}

function block20(): void {
  returns(factory2, "loanTerm", SIG_LOAN_TERM, [], [U("604800")])
  returns(P3, "collateralScale", SIG_COLLATERAL_SCALE, [], [U("1")])
  returns(P3, "quoteTokenScale", SIG_QUOTE_TOKEN_SCALE, [], [U("1000000000000")])
  returns(P3, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("0")])
  reverts(multicall2, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P3)])
  reverts(multicall2, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P3)])
  {
    const e = changetype<PoolCreated>(newMockEvent())
    place(e, factory2, 20, "1750000240", "0x650db995e018ee646eb93915ddcee547d26afa2735778fbdaff3979e3f8d547d", 0, [P("pool_", A(P3)), P("collateral_", A(collToken)), P("quote_", A(quoteToken))])
    handleLegacyPoolCreated(e)
  }
}

function block23(): void {
  reverts(info2, "bucketInfo", SIG_BUCKET_INFO, [A(P3), U("4156")])
  returns(P3, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4156")], [U("0")])
  returns(P3, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(lenderA)], [U("1000000000000000000000"), U("1750000276")])
  reverts(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(lenderA)])
  returns(P3, "lenderExit", SIG_LENDER_EXIT, [U("4156"), A(lenderA)], [L(false), U("0"), U("0"), U("0"), U("0"), U("0"), U("0")])
  returns(P3, "bucketInfo", SIG_POOL_BUCKET_INFO, [U("4156")], [U("1000000000000000000000"), U("0"), U("1000000000000000000000")])
  returns(P3, "bucketExchangeRate", SIG_BUCKET_EXCHANGE_RATE, [U("4156")], [U("1000000000000000000")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P3, 23, "1750000276", "0x34d6d2b4283dc47e385fb82638a982fa3fce9357f8a303ce56312509a7f015d8", 0, [P("lender", A(lenderA)), P("index", U("4156")), P("amount", U("1000000000000000000000")), P("lpAwarded", U("1000000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P3, 23, "1750000276", "0x34d6d2b4283dc47e385fb82638a982fa3fce9357f8a303ce56312509a7f015d8", 2, [P("oldRate", U("50000000000000000")), P("newRate", U("12499286550041573"))])
    handleUpdateInterestRate(e)
  }
}

function block26(): void {
  returns(P3, "bucketInfo", SIG_POOL_BUCKET_INFO, [U("4156")], [U("1400000000000000000000"), U("0"), U("1400000000000000000000")])
  returns(P3, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(lenderB)], [U("400000000000000000000"), U("1750000312")])
  reverts(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(lenderB)])
  returns(P3, "lenderExit", SIG_LENDER_EXIT, [U("4156"), A(lenderB)], [L(false), U("0"), U("0"), U("0"), U("0"), U("0"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P3, 26, "1750000312", "0x213cc67c5ec076fc9c040bb50cad75121aafb60bcf8c4aca521e1314660cc010", 0, [P("lender", A(lenderB)), P("index", U("4156")), P("amount", U("400000000000000000000")), P("lpAwarded", U("400000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P3, 26, "1750000312", "0x213cc67c5ec076fc9c040bb50cad75121aafb60bcf8c4aca521e1314660cc010", 2, [P("oldRate", U("12499286550041573")), P("newRate", U("12498573140804015"))])
    handleUpdateInterestRate(e)
  }
}

function block30(): void {
  reverts(info2, "bucketInfo", SIG_BUCKET_INFO, [A(P3), U("4200")])
  returns(P3, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4200")], [U("0")])
  returns(P3, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(other)], [U("300000000000000000000"), U("1750000360")])
  reverts(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4200"), A(other)])
  returns(P3, "lenderExit", SIG_LENDER_EXIT, [U("4200"), A(other)], [L(false), U("0"), U("0"), U("0"), U("0"), U("0"), U("0")])
  returns(P3, "bucketInfo", SIG_POOL_BUCKET_INFO, [U("4200")], [U("300000000000000000000"), U("0"), U("300000000000000000000")])
  returns(P3, "bucketExchangeRate", SIG_BUCKET_EXCHANGE_RATE, [U("4200")], [U("1000000000000000000")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P3, 30, "1750000360", "0xd39bff163e7cfbc4b6f37d97c6427dc83952f169de9ac8f105382fdf6b61722d", 0, [P("lender", A(other)), P("index", U("4200")), P("amount", U("300000000000000000000")), P("lpAwarded", U("300000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P3, 30, "1750000360", "0xd39bff163e7cfbc4b6f37d97c6427dc83952f169de9ac8f105382fdf6b61722d", 2, [P("oldRate", U("12498573140804015")), P("newRate", U("12497621991826824"))])
    handleUpdateInterestRate(e)
  }
}

function block31(): void {
  {
    const e = changetype<PositionTransfer>(newMockEvent())
    place(e, manager2, 31, "1750000372", "0x15095371be1b2f3c6a58a6310e0f1596c967d4ce705d9cd35afd0fc092004607", 0, [P("from", A("0x0000000000000000000000000000000000000000")), P("to", A(other)), P("tokenId", U("1"))])
    handleTransfer(e)
  }
  {
    const e = changetype<PositionMint>(newMockEvent())
    place(e, manager2, 31, "1750000372", "0x15095371be1b2f3c6a58a6310e0f1596c967d4ce705d9cd35afd0fc092004607", 1, [P("lender", A(other)), P("pool", A(P3)), P("tokenId", U("1"))])
    handleMint(e)
  }
}

function block32(): void {
  {
    const e = changetype<IncreaseLPAllowance>(newMockEvent())
    place(e, P3, 32, "1750000384", "0x180008f5ae389f0d96537355cf070e8676dd65688f3229ea1e8666ff64f02455", 0, [P("owner", A(other)), P("spender", A(manager2)), P("indexes", UA(["4200"])), P("amounts", UA(["115792089237316195423570985008687907853269984665640564039457584007913129639935"]))])
    handleIncreaseLPAllowance(e)
  }
}

function block33(): void {
  returns(P3, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(other)], [U("0"), U("1750000360")])
  returns(P3, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(manager2)], [U("300000000000000000000"), U("1750000360")])
  reverts(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4200"), A(manager2)])
  returns(P3, "lenderExit", SIG_LENDER_EXIT, [U("4200"), A(manager2)], [L(false), U("0"), U("0"), U("0"), U("0"), U("0"), U("0")])
  returns(manager2, "getPositionInfo", SIG_GET_POSITION_INFO, [U("1"), U("4200")], [U("300000000000000000000"), U("1750000360")])
  {
    const e = changetype<TransferLP>(newMockEvent())
    place(e, P3, 33, "1750000396", "0xa3207ba59ab2104f9f8cbb9c622ed3c9e26b0273ccac9ad7fcc0858c2d1fb95e", 0, [P("owner", A(other)), P("newOwner", A(manager2)), P("indexes", UA(["4200"])), P("lp", U("300000000000000000000"))])
    handleTransferLP(e)
  }
  {
    const e = changetype<PositionMemorializePosition>(newMockEvent())
    place(e, manager2, 33, "1750000396", "0xa3207ba59ab2104f9f8cbb9c622ed3c9e26b0273ccac9ad7fcc0858c2d1fb95e", 1, [P("lender", A(other)), P("tokenId", U("1")), P("indexes", UA(["4200"]))])
    handleMemorializePosition(e)
  }
}

function block37(): void {
  returns(P3, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4156")], [U("100000000000000000000")])
  returns(P3, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("100000000000000000000")])
  returns(P3, "inflatorInfo", SIG_INFLATOR_INFO, [], [U("1000000000000000000"), U("1750002232")])
  returns(P3, "loanDetails", SIG_LOAN_DETAILS, [F(beforeReadersLoan)], [A(other), U("100000000000000000000"), U("210000001000000000001"), U("499999997619047631"), U("4156"), U("1750607032"), U("1000000000000000000")])
  {
    const e = changetype<DrawDebt>(newMockEvent())
    place(e, P3, 37, "1750002232", "0xe4936d3e30ebbdcfd3bbedc6d48efabf114066028bbc7389bd43dc376a2375ab", 0, [P("borrower", A(other)), P("loanId", F(beforeReadersLoan)), P("bucketIndex", U("4156")), P("amountBorrowed", U("100000000000000000000")), P("collateralPledged", U("210000001000000000001"))])
    handleDrawDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P3, 37, "1750002232", "0xe4936d3e30ebbdcfd3bbedc6d48efabf114066028bbc7389bd43dc376a2375ab", 3, [P("oldRate", U("12497621991826824")), P("newRate", U("14931287535734255"))])
    handleUpdateInterestRate(e)
  }
}

function block39(): void {
  {
    const e = changetype<IncreaseLPAllowance>(newMockEvent())
    place(e, P3, 39, "1750088644", "0x3d23f56fe3e7d695630e71dc3bc5eab2d99f02a4497bebe397f5999eeb882f84", 0, [P("owner", A(lenderA)), P("spender", A(keeper)), P("indexes", UA(["4156"])), P("amounts", UA(["10000000000000000000"]))])
    handleIncreaseLPAllowance(e)
  }
}

function block40(): void {
  returns(P3, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(lenderA)], [U("990000000000000000000"), U("1750000276")])
  returns(P3, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(keeper)], [U("10000000000000000000"), U("1750000276")])
  reverts(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(keeper)])
  returns(P3, "lenderExit", SIG_LENDER_EXIT, [U("4156"), A(keeper)], [L(false), U("0"), U("0"), U("0"), U("0"), U("0"), U("0")])
  {
    const e = changetype<TransferLP>(newMockEvent())
    place(e, P3, 40, "1750088656", "0x7199860cbca3aa3bc94f45c9e837b9e3a8dcacdab86d4a60b0a62887badaf5b2", 0, [P("owner", A(lenderA)), P("newOwner", A(keeper)), P("indexes", UA(["4156"])), P("lp", U("10000000000000000000"))])
    handleTransferLP(e)
  }
}

function block43(): void {
  returns(info2, "bucketInfo", SIG_BUCKET_INFO, [A(P3), U("4156")], [U("1000000000000000000"), U("1400000000000000000000"), U("0"), U("1400000000000000000000"), U("1000000000000000000")])
  returns(info2, "bucketInfo", SIG_BUCKET_INFO, [A(P3), U("4200")], [U("802958838110392259"), U("300000000000000000000"), U("0"), U("300000000000000000000"), U("1000000000000000000")])
  returns(multicall2, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P3)], [T([U("1700003929940773456640"), U("1000040936883056840"), U("1000040936883056840")]), T([U("13137153966711475"), U("14931287535734255"), U("49842334344326373"), U("58825801474347022")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall2, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P3)], [T([U("100004093688305684000"), U("100000000000000000000"), U("1600000000000000000000"), U("210000001000000000001"), U("1700003929940773456640"), U("0"), U("1600000000000000000000")])])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(lenderA)], [U("990000000000000000000"), L(false), U("990000000000000000000"), U("990002779029546944338"), U("0")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(lenderB)], [U("400000000000000000000"), L(false), U("400000000000000000000"), U("400001122840220987611"), U("0")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4200"), A(other)], [U("0"), L(false), U("0"), U("0"), U("0")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4200"), A(manager2)], [U("300000000000000000000"), L(false), U("300000000000000000000"), U("300000000000000000000"), U("0")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(keeper)], [U("10000000000000000000"), L(false), U("10000000000000000000"), U("10000028071005524690"), U("0")])
  {
    const e = changetype<IncreaseLPAllowance>(newMockEvent())
    place(e, P3, 43, "1750088692", "0x8ad8f59aca13d070c79353b6f46edca6dad5c199ad0b5ace7c1f7107cf3cf1a7", 0, [P("owner", A(lenderA)), P("spender", A(delegate)), P("indexes", UA(["4156"])), P("amounts", UA(["10000000000000000000"]))])
    handleIncreaseLPAllowance(e)
  }
}

function block44(): void {
  returns(multicall2, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P3)], [T([U("1700003930486230947872"), U("1000040942564905707"), U("1000040942564905707")]), T([U("13136920555746866"), U("14931287535734255"), U("49842334344326373"), U("58825801789698006")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall2, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P3)], [T([U("100004094256490570700"), U("100000000000000000000"), U("1600000000000000000000"), U("210000001000000000001"), U("1700003930486230947872"), U("0"), U("1600000000000000000000")])])
  returns(P3, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(lenderA)], [U("980000000000000000000"), U("1750000276")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(lenderA)], [U("980000000000000000000"), L(false), U("980000000000000000000"), U("980002751340361663510"), U("0")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(lenderB)], [U("400000000000000000000"), L(false), U("400000000000000000000"), U("400001122996065985106"), U("0")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(keeper)], [U("10000000000000000000"), L(false), U("10000000000000000000"), U("10000028074901649627"), U("0")])
  returns(P3, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(delegate)], [U("10000000000000000000"), U("1750000276")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(delegate)], [U("10000000000000000000"), L(false), U("10000000000000000000"), U("10000028074901649627"), U("0")])
  {
    const e = changetype<TransferLP>(newMockEvent())
    place(e, P3, 44, "1750088704", "0xd6c1311861dc49ae0d510bfdf988c596aab57748dac97d5326b95f4869ef9c71", 0, [P("owner", A(lenderA)), P("newOwner", A(delegate)), P("indexes", UA(["4156"])), P("lp", U("10000000000000000000"))])
    handleTransferLP(e)
  }
}

function block53(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("10000000000000000000000"), U("0"), U("10000000000000000000000"), U("1000000000000000000")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4156")], [U("0")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("10000000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("10861686334851131"), U("10861686334851131"), U("43446745339404524"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("0"), U("0"), U("10000000000000000000000"), U("0"), U("10000000000000000000000"), U("0"), U("10000000000000000000000")])])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(lenderA)], [U("10000000000000000000000"), U("1750088812")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("10000000000000000000000"), L(false), U("10000000000000000000000"), U("10000000000000000000000"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P1, 53, "1750088812", "0x4ad4cfb16793ffa0a84354ae23a3432acf2f69cf0a803c3d052d5767b5a4aa62", 0, [P("lender", A(lenderA)), P("index", U("4156")), P("amount", U("10000000000000000000000")), P("lpAwarded", U("10000000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 53, "1750088812", "0x4ad4cfb16793ffa0a84354ae23a3432acf2f69cf0a803c3d052d5767b5a4aa62", 2, [P("oldRate", U("50000000000000000")), P("newRate", U("10861686334851131"))])
    handleUpdateInterestRate(e)
  }
}

function block54(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("15000000000000000000000"), U("0"), U("15000000000000000000000"), U("1000000000000000000")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("15000000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("10861479683728433"), U("10861479683728433"), U("43445918734913735"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("0"), U("0"), U("15000000000000000000000"), U("0"), U("15000000000000000000000"), U("0"), U("15000000000000000000000")])])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(lenderB)], [U("5000000000000000000000"), U("1750088824")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("5000000000000000000000"), L(false), U("5000000000000000000000"), U("5000000000000000000000"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P1, 54, "1750088824", "0x137b88a9429c5811a00dd33cf073d5fd5e11d1adc7e36f7c5916fec68600a0ae", 0, [P("lender", A(lenderB)), P("index", U("4156")), P("amount", U("5000000000000000000000")), P("lpAwarded", U("5000000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 54, "1750088824", "0x137b88a9429c5811a00dd33cf073d5fd5e11d1adc7e36f7c5916fec68600a0ae", 2, [P("oldRate", U("10861686334851131")), P("newRate", U("10861479683728433"))])
    handleUpdateInterestRate(e)
  }
}

function block55(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8000000000000000000000"), U("0"), U("8000000000000000000000"), U("1000000000000000000")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4100")], [U("0")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("23000000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("10861273036537417"), U("10861273036537417"), U("43445092146149670"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("0"), U("0"), U("23000000000000000000000"), U("0"), U("23000000000000000000000"), U("0"), U("23000000000000000000000")])])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4100"), A(lenderA)], [U("8000000000000000000000"), U("1750088836")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("8000000000000000000000"), L(false), U("8000000000000000000000"), U("8000000000000000000000"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P1, 55, "1750088836", "0xc2cf60a626e9237421c1736fc6908e0ba4b0b6129ec4e2eb8971ba6902243f08", 0, [P("lender", A(lenderA)), P("index", U("4100")), P("amount", U("8000000000000000000000")), P("lpAwarded", U("8000000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 55, "1750088836", "0xc2cf60a626e9237421c1736fc6908e0ba4b0b6129ec4e2eb8971ba6902243f08", 2, [P("oldRate", U("10861479683728433")), P("newRate", U("10861273036537417"))])
    handleUpdateInterestRate(e)
  }
}

function block56(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4200")], [U("802958838110392259"), U("3000000000000000000000"), U("0"), U("3000000000000000000000"), U("1000000000000000000")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4200")], [U("0")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("26000000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("10861066393278007"), U("10861066393278007"), U("43444265573112030"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("0"), U("0"), U("26000000000000000000000"), U("0"), U("26000000000000000000000"), U("0"), U("26000000000000000000000")])])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(lenderB)], [U("3000000000000000000000"), U("1750088848")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("3000000000000000000000"), L(false), U("3000000000000000000000"), U("3000000000000000000000"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P1, 56, "1750088848", "0x57dd1c415028caf97dc1e38fd934fe72371dc2acdd0955c7a9ce16a56ba44403", 0, [P("lender", A(lenderB)), P("index", U("4200")), P("amount", U("3000000000000000000000")), P("lpAwarded", U("3000000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 56, "1750088848", "0x57dd1c415028caf97dc1e38fd934fe72371dc2acdd0955c7a9ce16a56ba44403", 2, [P("oldRate", U("10861273036537417")), P("newRate", U("10861066393278007"))])
    handleUpdateInterestRate(e)
  }
}

function block57(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("10000000000000000000000"), U("0"), U("10000000000000000000000"), U("1000000000000000000")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("28000000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("10860859753950129"), U("10860859753950129"), U("43443439015800516"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("0"), U("0"), U("28000000000000000000000"), U("0"), U("28000000000000000000000"), U("0"), U("28000000000000000000000")])])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4100"), A(positionOwner)], [U("2000000000000000000000"), U("1750088860")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000000000000000000"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P1, 57, "1750088860", "0x3a68f07e48d66546d51cbdacf3f0a15150fc2460bb4431b03d930b8f1b614413", 0, [P("lender", A(positionOwner)), P("index", U("4100")), P("amount", U("2000000000000000000000")), P("lpAwarded", U("2000000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 57, "1750088860", "0x3a68f07e48d66546d51cbdacf3f0a15150fc2460bb4431b03d930b8f1b614413", 2, [P("oldRate", U("10861066393278007")), P("newRate", U("10860859753950129"))])
    handleUpdateInterestRate(e)
  }
}

function block58(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4200")], [U("802958838110392259"), U("3500000000000000000000"), U("0"), U("3500000000000000000000"), U("1000000000000000000")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("28500000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("10860653118553707"), U("10860653118553707"), U("43442612474214829"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("0"), U("0"), U("28500000000000000000000"), U("0"), U("28500000000000000000000"), U("0"), U("28500000000000000000000")])])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(positionOwner)], [U("500000000000000000000"), U("1750088872")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("500000000000000000000"), L(false), U("500000000000000000000"), U("500000000000000000000"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P1, 58, "1750088872", "0x54d2a0feeac3f9f56d87a5e3faa3fd3942a422c7930379561b475eb0b81a6575", 0, [P("lender", A(positionOwner)), P("index", U("4200")), P("amount", U("500000000000000000000")), P("lpAwarded", U("500000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 58, "1750088872", "0x54d2a0feeac3f9f56d87a5e3faa3fd3942a422c7930379561b475eb0b81a6575", 2, [P("oldRate", U("10860859753950129")), P("newRate", U("10860653118553707"))])
    handleUpdateInterestRate(e)
  }
}

function block59(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("1000000000000000000000"), U("0"), U("1000000000000000000000"), U("1000000000000000000")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4250")], [U("0")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("29500000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("10860446487088667"), U("10860446487088667"), U("43441785948354669"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("0"), U("0"), U("29500000000000000000000"), U("0"), U("29500000000000000000000"), U("0"), U("29500000000000000000000")])])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4250"), A(positionOwner)], [U("1000000000000000000000"), U("1750088884")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(positionOwner)], [U("1000000000000000000000"), L(false), U("1000000000000000000000"), U("1000000000000000000000"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P1, 59, "1750088884", "0xfd61b7e83cba5d7d74ad654243a23f7091be283aea4f80037eeef0004e95b8f0", 0, [P("lender", A(positionOwner)), P("index", U("4250")), P("amount", U("1000000000000000000000")), P("lpAwarded", U("1000000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 59, "1750088884", "0xfd61b7e83cba5d7d74ad654243a23f7091be283aea4f80037eeef0004e95b8f0", 2, [P("oldRate", U("10860653118553707")), P("newRate", U("10860446487088667"))])
    handleUpdateInterestRate(e)
  }
}

function block62(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4200")], [U("802958838110392259"), U("3500000000000000000000"), U("2000000000000000000"), U("3501605917676220784518"), U("1000000000000000000")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("29500000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("10859826616281091"), U("10859826616281091"), U("43439306465124364"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("0"), U("0"), U("29500000000000000000000"), U("2000000000000000000"), U("29500000000000000000000"), U("0"), U("29500000000000000000000")])])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(lenderA)], [U("1605917676220784518"), U("1750088920")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderA)], [U("1605917676220784518"), L(false), U("1605917676220784518"), U("1605917676220784518"), U("0")])
  {
    const e = changetype<AddCollateral>(newMockEvent())
    place(e, P1, 62, "1750088920", "0xd931d8c5ddd4aee9e1c9a1d70a7c44fa3b7a30df3b5d63c14643ef8ab2740786", 0, [P("actor", A(lenderA)), P("index", U("4200")), P("amount", U("2000000000000000000")), P("lpAwarded", U("1605917676220784518"))])
    handleAddCollateral(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 62, "1750088920", "0xd931d8c5ddd4aee9e1c9a1d70a7c44fa3b7a30df3b5d63c14643ef8ab2740786", 2, [P("oldRate", U("10860446487088667")), P("newRate", U("10859826616281091"))])
    handleUpdateInterestRate(e)
  }
}

function block63(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4200")], [U("802958838110392259"), U("3500000000000000000000"), U("1000000000000000000"), U("3500802958838110392259"), U("1000000000000000000")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("29500000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("10859620000540830"), U("10859620000540830"), U("43438480002163322"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("0"), U("0"), U("29500000000000000000000"), U("1000000000000000000"), U("29500000000000000000000"), U("0"), U("29500000000000000000000")])])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(lenderA)], [U("802958838110392259"), U("1750088920")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderA)], [U("802958838110392259"), L(false), U("802958838110392259"), U("802958838110392259"), U("0")])
  {
    const e = changetype<RemoveCollateral>(newMockEvent())
    place(e, P1, 63, "1750088932", "0x1c4d5c232ee4e4f3183d1186023a09f6c9b3d04b0479178084b7e417db3fd9ce", 0, [P("claimer", A(lenderA)), P("index", U("4200")), P("amount", U("1000000000000000000")), P("lpRedeemed", U("802958838110392259"))])
    handleRemoveCollateral(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 63, "1750088932", "0x1c4d5c232ee4e4f3183d1186023a09f6c9b3d04b0479178084b7e417db3fd9ce", 2, [P("oldRate", U("10859826616281091")), P("newRate", U("10859620000540830"))])
    handleUpdateInterestRate(e)
  }
}

function block66(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P2), U("4156")], [U("1000000000000000000"), U("5000000000000000000000"), U("0"), U("5000000000000000000000"), U("1000000000000000000")])
  returns(P2, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4156")], [U("0")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P2)], [T([U("5000000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("434368271234130408"), U("434368271234130408"), U("1737473084936521634"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P2)], [T([U("0"), U("0"), U("5000000000000000000000"), U("0"), U("5000000000000000000000"), U("0"), U("5000000000000000000000")])])
  returns(P2, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(lenderA)], [U("5000000000000000000000"), U("1750088968")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P2), U("4156"), A(lenderA)], [U("5000000000000000000000"), L(false), U("5000000000000000000000"), U("5000000000000000000000"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P2, 66, "1750088968", "0xdb3771eb41f9e7b182206e47980dd4f1c27a1987e82c318da14fc4073f0dbd51", 0, [P("lender", A(lenderA)), P("index", U("4156")), P("amount", U("5000000000000000000000")), P("lpAwarded", U("5000000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P2, 66, "1750088968", "0xdb3771eb41f9e7b182206e47980dd4f1c27a1987e82c318da14fc4073f0dbd51", 2, [P("oldRate", U("2000000000000000000")), P("newRate", U("434368271234130408"))])
    handleUpdateInterestRate(e)
  }
}

function block68(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("17000000000000000000000"), U("0"), U("17000000000000000000000"), U("1000000000000000000")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8000000000000000000000"), U("0"), U("8000000000000000000000"), U("1000000000000000000")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("29500000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("10827848047629170"), U("10827848047629170"), U("43311392190516682"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(lenderA)], [U("12000000000000000000000"), U("1750088836")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(false), U("12000000000000000000000"), U("12000000000000000000000"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4100"), A(lenderA)], [U("6000000000000000000000"), U("1750088836")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000000000000000000"), U("0")])
  {
    const e = changetype<MoveQuoteToken>(newMockEvent())
    place(e, P1, 68, "1750090780", "0x489af410a58833d48c8298e375f31bace9ec4330be232490468875a21367c120", 0, [P("lender", A(lenderA)), P("from", U("4100")), P("to", U("4156")), P("amount", U("2000000000000000000000")), P("lpRedeemedFrom", U("2000000000000000000000")), P("lpAwardedTo", U("2000000000000000000000"))])
    handleMoveQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 68, "1750090780", "0x489af410a58833d48c8298e375f31bace9ec4330be232490468875a21367c120", 1, [P("oldRate", U("10859620000540830")), P("newRate", U("10827848047629170"))])
    handleUpdateInterestRate(e)
  }
}

function block69(): void {
  returns(info2, "bucketInfo", SIG_BUCKET_INFO, [A(P3), U("4156")], [U("1000000000000000000"), U("1650004025395881580608"), U("0"), U("1649999281181373667418"), U("1000002875282772558")])
  returns(multicall2, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P3)], [T([U("1950004025395881580608"), U("1000041931207099798"), U("1000000000000000000")]), T([U("12818531110315932"), U("12818531110315932"), U("43716885341126872"), U("51284095734319087")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall2, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P3)], [T([U("100004193120709979800"), U("100004193120709979800"), U("1850000000000000000000"), U("210000001000000000001"), U("1950004025395881580608"), U("0"), U("1850000000000000000000")])])
  returns(P3, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(lenderA)], [U("1229999281181373667418"), U("1750090792")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(lenderA)], [U("1229999281181373667418"), L(false), U("1229999281181373667418"), U("1230002817777117106425"), U("0")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(lenderB)], [U("400000000000000000000"), L(false), U("400000000000000000000"), U("400001150113109023031"), U("0")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(keeper)], [U("10000000000000000000"), L(false), U("10000000000000000000"), U("10000028752827725575"), U("0")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(delegate)], [U("10000000000000000000"), L(false), U("10000000000000000000"), U("10000028752827725575"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P3, 69, "1750090792", "0x4fefbc0edbbbfdcf65fe971cb572e4a6f672d587e749bf6730ba093b141a1263", 0, [P("lender", A(lenderA)), P("index", U("4156")), P("amount", U("250000000000000000000")), P("lpAwarded", U("249999281181373667418"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P3, 69, "1750090792", "0x4fefbc0edbbbfdcf65fe971cb572e4a6f672d587e749bf6730ba093b141a1263", 2, [P("oldRate", U("14931287535734255")), P("newRate", U("12818531110315932"))])
    handleUpdateInterestRate(e)
  }
}

function block86(): void {
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4156")], [U("6000000000000000000000")])
  returns(P1, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("6000000000000000000000")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("29500000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("18244994801295711"), U("18244994801295711"), U("43296562061508883"), U("203389830508474576")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("6000000000000000000000"), U("6000000000000000000000"), U("23500000000000000000000"), U("9451000001000000000001"), U("29500000000000000000000"), U("0"), U("23500000000000000000000")])])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(roomyLoan)], [A(borrowerA), U("6000000000000000000000"), U("9450000001000000000001"), U("666666666596119930"), U("4156"), U("1752682996"), U("1000000000000000000")])
  {
    const e = changetype<DrawDebt>(newMockEvent())
    place(e, P1, 86, "1750090996", "0x6c302f3f512f96a800fbdf68a33514b3b4b397ca6fc69ce46f4ca6a8f5f4119a", 0, [P("borrower", A(borrowerA)), P("loanId", F(roomyLoan)), P("bucketIndex", U("4156")), P("amountBorrowed", U("6000000000000000000000")), P("collateralPledged", U("9450000001000000000001"))])
    handleDrawDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 86, "1750090996", "0x6c302f3f512f96a800fbdf68a33514b3b4b397ca6fc69ce46f4ca6a8f5f4119a", 3, [P("oldRate", U("10827848047629170")), P("newRate", U("18244994801295711"))])
    handleUpdateInterestRate(e)
  }
}

function block87(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("17000000039989029829760"), U("0"), U("17000000000000000000000"), U("1000000002352295873")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4156")], [U("9999999972229840588796")])
  returns(P1, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("9999999972229840588796")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("29500000039989029829760"), U("1000000006942539901"), U("1000000000000000000")]), T([U("23191890615173191"), U("23191890615173191"), U("43295926562184503"), U("338983051799987662")]), T([U("1"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("10000000041655239406001"), U("10000000041655239406001"), U("19500000000000000000000"), U("13651000002000000000002"), U("29500000039989029829760"), U("0"), U("19500000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(false), U("12000000000000000000000"), U("12000000028227550468065"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("5000000000000000000000"), L(false), U("5000000000000000000000"), U("5000000011761479361694"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(eightDecimalsLoan)], [A(borrowerB), U("3999999972229840588796"), U("4200000001000000000001"), U("999999992819364911"), U("4156"), U("1752683008"), U("1000000006942539901")])
  {
    const e = changetype<DrawDebt>(newMockEvent())
    place(e, P1, 87, "1750091008", "0xf417d7b4c05134968cd5723f271f985fe7ed255340f365aef0c1623485226ea4", 0, [P("borrower", A(borrowerB)), P("loanId", F(eightDecimalsLoan)), P("bucketIndex", U("4156")), P("amountBorrowed", U("4000000000000000000000")), P("collateralPledged", U("4200000001000000000001"))])
    handleDrawDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 87, "1750091008", "0xf417d7b4c05134968cd5723f271f985fe7ed255340f365aef0c1623485226ea4", 3, [P("oldRate", U("18244994801295711")), P("newRate", U("23191890615173191"))])
    handleUpdateInterestRate(e)
  }
}

function block88(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("17000000124708265664893"), U("0"), U("17000000000000000000000"), U("1000000007335780334")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4100")], [U("999999984232539923613")])
  returns(P1, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("10999999956462380512409")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("29500000124708265664893"), U("1000000015767460325"), U("1000000000000000000")]), T([U("24428393826412555"), U("24428393826412555"), U("43295416569351725"), U("372881358759425622")]), T([U("2"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("11000000129904443400932"), U("11000000129904443400932"), U("18500000000000000000000"), U("14842190170008288868820"), U("29500000124708265664893"), U("0"), U("18500000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(false), U("12000000000000000000000"), U("12000000088029363998747"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("5000000000000000000000"), L(false), U("5000000000000000000000"), U("5000000036678901666144"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(repaidLoan)], [A(borrowerA), U("999999984232539923613"), U("1191190168008288868818"), U("881471331483371109"), U("4100"), U("1752683020"), U("1000000015767460325")])
  {
    const e = changetype<DrawDebt>(newMockEvent())
    place(e, P1, 88, "1750091020", "0x67f6f06225a3067b671e99f71a150d7a98a00a09f919c2ac6e5057ce9af13a1a", 0, [P("borrower", A(borrowerA)), P("loanId", F(repaidLoan)), P("bucketIndex", U("4100")), P("amountBorrowed", U("1000000000000000000000")), P("collateralPledged", U("1191190168008288868818"))])
    handleDrawDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 88, "1750091020", "0x67f6f06225a3067b671e99f71a150d7a98a00a09f919c2ac6e5057ce9af13a1a", 3, [P("oldRate", U("23191890615173191")), P("newRate", U("24428393826412555"))])
    handleUpdateInterestRate(e)
  }
}

function block89(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("17000000213944409055482"), U("0"), U("17000000000000000000000"), U("1000000012584965239")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8000000008923614223138"), U("0"), U("8000000000000000000000"), U("1000000001115451778")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4200")], [U("1999999949874217348298")])
  returns(P1, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("12999999906336597860707")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("29500000222868023278620"), U("1000000025062891954"), U("1000000000000000000")]), T([U("26901649150149712"), U("26901649150149712"), U("43294937956506012"), U("440677970642073311")]), T([U("3"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("13000000232154190915232"), U("13000000232154190915232"), U("16500000000000000000000"), U("17980582676818836733610"), U("29500000222868023278620"), U("0"), U("16500000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(false), U("12000000000000000000000"), U("12000000151019582862693"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("5000000000000000000000"), L(false), U("5000000000000000000000"), U("5000000062924826192788"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000006692710667353"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000002230903555784"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(improvedLoan)], [A(borrowerB), U("1999999949874217348298"), U("3138392506810547864790"), U("669132348108393177"), U("4200"), U("1752683032"), U("1000000025062891954")])
  {
    const e = changetype<DrawDebt>(newMockEvent())
    place(e, P1, 89, "1750091032", "0x2b44c6210e44aa93f27625afde752ac5743dddb3fad9880a3589c9e5625f118d", 0, [P("borrower", A(borrowerB)), P("loanId", F(improvedLoan)), P("bucketIndex", U("4200")), P("amountBorrowed", U("2000000000000000000000")), P("collateralPledged", U("3138392506810547864790"))])
    handleDrawDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 89, "1750091032", "0x2b44c6210e44aa93f27625afde752ac5743dddb3fad9880a3589c9e5625f118d", 3, [P("oldRate", U("24428393826412555")), P("newRate", U("26901649150149712"))])
    handleUpdateInterestRate(e)
  }
}

function block90(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("29500000350620150021862"), U("1000000035299440645"), U("1000000010236548434")]), T([U("26901390847094529"), U("26901649150149712"), U("43294937956506012"), U("440677973244703249")]), T([U("2"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("13000000365229322939442"), U("13000000232154190915232"), U("16500000000000000000000"), U("17980582676818836733610"), U("29500000350620150021862"), U("0"), U("16500000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(false), U("12000000000000000000000"), U("12000000220387253799658"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("5000000000000000000000"), L(false), U("5000000000000000000000"), U("5000000091828022416524"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000014063025608661"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("3000000000000000000000"), L(false), U("3000000000000000000000"), U("3000000016842570026265"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000004687675202887"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("500000000000000000000"), L(false), U("500000000000000000000"), U("500000002807095004377"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderA)], [U("802958838110392259"), L(false), U("802958838110392259"), U("802958842618355745"), U("0")])
  {
    const e = changetype<SetBorrowerDelegates>(newMockEvent())
    place(e, P1, 90, "1750091044", "0x6edcd108a373575eb7ee32d5e808b3ed05737acd6412eea9bb1dd018db16bf9c", 0, [P("borrower", A(borrowerA)), P("delegates", AA([delegate, other])), P("approved", L(true))])
    handleSetBorrowerDelegates(e)
  }
}

function block91(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("29500000478372278075503"), U("1000000045535989441"), U("1000000020473096974")]), T([U("26901132546522503"), U("26901649150149712"), U("43294937956506012"), U("440677975847333190")]), T([U("3"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("13000000498304456328652"), U("13000000232154190915232"), U("16500000000000000000000"), U("17980582676818836733610"), U("29500000478372278075503"), U("0"), U("16500000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(false), U("12000000000000000000000"), U("12000000289754925448152"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("5000000000000000000000"), L(false), U("5000000000000000000000"), U("5000000120731218936730"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000021433340625570"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("3000000000000000000000"), L(false), U("3000000000000000000000"), U("3000000033685140225291"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000007144446875190"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("500000000000000000000"), L(false), U("500000000000000000000"), U("500000005614190037548"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderA)], [U("802958838110392259"), L(false), U("802958838110392259"), U("802958847126319277"), U("0")])
  {
    const e = changetype<SetBorrowerDelegates>(newMockEvent())
    place(e, P1, 91, "1750091056", "0xe656ddf1742c0b758b3d6041bd0ff617327f80e1002190bb764d6b028337bd84", 0, [P("borrower", A(borrowerA)), P("delegates", AA([other])), P("approved", L(false))])
    handleSetBorrowerDelegates(e)
  }
}

function block92(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("17000000508757013571184"), U("0"), U("17000000000000000000000"), U("1000000029926883152")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4156")], [U("10499999944343572972584")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8000000038404874291733"), U("0"), U("8000000000000000000000"), U("1000000004800609287")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4200")], [U("802958838110392259"), U("3500000058962519589109"), U("1000000000000000000"), U("3500802958838110392259"), U("1000000016842570200")])
  returns(P1, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("13499999878450330244495")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("29500000606124407452025"), U("1000000055772538343"), U("1000000000000000000")]), T([U("27519237743457860"), U("27519237743457860"), U("43293690387835594"), U("457627130644088735")]), T([U("3"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("13500000631379591095862"), U("13500000631379591095862"), U("16000000000000000000000"), U("18768082677818836733611"), U("29500000606124407452025"), U("0"), U("16000000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(false), U("12000000000000000000000"), U("12000000359122597814953"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("5000000000000000000000"), L(false), U("5000000000000000000000"), U("5000000149634415756230"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000028803655718799"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("3000000000000000000000"), L(false), U("3000000000000000000000"), U("3000000050527710598723"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000009601218572933"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("500000000000000000000"), L(false), U("500000000000000000000"), U("500000008421285099787"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderA)], [U("802958838110392259"), L(false), U("802958838110392259"), U("802958851634282857"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(movedLoan)], [A(borrowerA), U("499999972113732383788"), U("787500001000000000001"), U("666666628638415714"), U("4156"), U("1752683068"), U("1000000055772538343")])
  {
    const e = changetype<DrawDebt>(newMockEvent())
    place(e, P1, 92, "1750091068", "0xa7176dc0fb3e9b8fd45370017f22f0fc163367221fd2e0cc0c496f62a214c8e4", 0, [P("borrower", A(borrowerA)), P("loanId", F(movedLoan)), P("bucketIndex", U("4156")), P("amountBorrowed", U("500000000000000000000")), P("collateralPledged", U("787500001000000000001"))])
    handleDrawDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 92, "1750091068", "0xa7176dc0fb3e9b8fd45370017f22f0fc163367221fd2e0cc0c496f62a214c8e4", 3, [P("oldRate", U("26901649150149712")), P("newRate", U("27519237743457860"))])
    handleUpdateInterestRate(e)
  }
}

function block93(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("17000000614310260094887"), U("0"), U("17000000000000000000000"), U("1000000036135897653")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8000000048457564331628"), U("0"), U("8000000000000000000000"), U("1000000006057195542")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4200")], [U("802958838110392259"), U("3500000079067899482010"), U("1000000000000000000"), U("3500802958838110392259"), U("1000000022585646897")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("29500000741835723908525"), U("1000000066244090633"), U("1000000000000000000")]), T([U("27518983482274023"), U("27518983482274023"), U("43293290225997823"), U("457627133330894576")]), T([U("1"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("13500000772745545738048"), U("13500000772745545738048"), U("16000000000000000000000"), U("18768332677818836733611"), U("29500000741835723908525"), U("0"), U("16000000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(false), U("12000000000000000000000"), U("12000000433630771831684"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("5000000000000000000000"), L(false), U("5000000000000000000000"), U("5000000180679488263202"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000036343173248720"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("3000000000000000000000"), L(false), U("3000000000000000000000"), U("3000000067756940689045"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000012114391082906"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("500000000000000000000"), L(false), U("500000000000000000000"), U("500000011292823448174"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderA)], [U("802958838110392259"), L(false), U("802958838110392259"), U("802958856245737048"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(roomyLoan)], [A(borrowerA), U("6000000000000000000000"), U("9450250001000000000001"), U("666649030378386918"), U("4156"), U("1752682996"), U("1000000000000000000")])
  {
    const e = changetype<DrawDebt>(newMockEvent())
    place(e, P1, 93, "1750091080", "0xe2475b46fb95c97259ae585de6cfcf40f4e85c4cbd528f05e719d83d6235e5d4", 0, [P("borrower", A(borrowerA)), P("loanId", F(roomyLoan)), P("bucketIndex", U("4156")), P("amountBorrowed", U("0")), P("collateralPledged", U("250000000000000000"))])
    handleDrawDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 93, "1750091080", "0xe2475b46fb95c97259ae585de6cfcf40f4e85c4cbd528f05e719d83d6235e5d4", 2, [P("oldRate", U("27519237743457860")), P("newRate", U("27518983482274023"))])
    handleUpdateInterestRate(e)
  }
}

function block94(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("16000000719862532487396"), U("0"), U("16000000042344853059113"), U("1000000042344854853")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8000000058510161597124"), U("0"), U("8000000000000000000000"), U("1000000007313770200")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4200")], [U("802958838110392259"), U("3500000099173093826115"), U("1000000000000000000"), U("3500802958838110392259"), U("1000000028328670592")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("28500000877545787910635"), U("1000000076715546283"), U("1000000000000000000")]), T([U("28104536458261208"), U("28104536458261208"), U("43292890067861218"), U("473684228015108654")]), T([U("1"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("13500000914110195740246"), U("13500000914110195740246"), U("15000000000000000000000"), U("18768332677818836733611"), U("28500000877545787910635"), U("0"), U("15000000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(false), U("12000000000000000000000"), U("12000000508138258226397"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(lenderB)], [U("4000000042344853059113"), U("1750088824")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000211724274260998"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000043882621197842"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("3000000000000000000000"), L(false), U("3000000000000000000000"), U("3000000084986011774021"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000014627540399280"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("500000000000000000000"), L(false), U("500000000000000000000"), U("500000014164335295670"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderA)], [U("802958838110392259"), L(false), U("802958838110392259"), U("802958860857148682"), U("0")])
  {
    const e = changetype<RemoveQuoteToken>(newMockEvent())
    place(e, P1, 94, "1750091092", "0xae487a67a24a30f0a4e0193c6a22d5a16d6bac05f0d9d3e7520c35b4561c3b8f", 0, [P("lender", A(lenderB)), P("index", U("4156")), P("amount", U("1000000000000000000000")), P("lpRedeemed", U("999999957655146940887"))])
    handleRemoveQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 94, "1750091092", "0xae487a67a24a30f0a4e0193c6a22d5a16d6bac05f0d9d3e7520c35b4561c3b8f", 2, [P("oldRate", U("27518983482274023")), P("newRate", U("28104536458261208"))])
    handleUpdateInterestRate(e)
  }
}

function block95(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("28500001016143512060345"), U("1000000087409815218"), U("1000000010694268115")]), T([U("28104286436973551"), U("28104536458261208"), U("43292890067861218"), U("473684230777251480")]), T([U("2"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("13500001058482825062861"), U("13500000914110195740246"), U("15000000000000000000000"), U("18768332677818836733611"), U("28500001016143512060345"), U("0"), U("15000000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(false), U("12000000000000000000000"), U("12000000588986930732479"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000238673832048319"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000051582494709635"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("3000000000000000000000"), L(false), U("3000000000000000000000"), U("3000000102581685751112"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000017194164903211"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("500000000000000000000"), L(false), U("500000000000000000000"), U("500000017096947625185"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderA)], [U("802958838110392259"), L(false), U("802958838110392259"), U("802958865566682659"), U("0")])
  {
    const e = changetype<SetExitDelegates>(newMockEvent())
    place(e, P1, 95, "1750091104", "0x61df0874c1f9346ea70f1b2025056083ee910b4443e51a067e0c540fc1aea023", 0, [P("lender", A(lenderA)), P("delegates", AA([delegate, other])), P("approved", L(true))])
    handleSetExitDelegates(e)
  }
}

function block96(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("28500001154741237713416"), U("1000000098104084269"), U("1000000021388536345")]), T([U("28104036417913434"), U("28104536458261208"), U("43292890067861218"), U("473684233539394309")]), T([U("1"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("13500001202855455951476"), U("13500000914110195740246"), U("15000000000000000000000"), U("18768332677818836733611"), U("28500001154741237713416"), U("0"), U("15000000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(false), U("12000000000000000000000"), U("12000000669835604115521"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000265623390127960"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000059282368304948"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("3000000000000000000000"), L(false), U("3000000000000000000000"), U("3000000120177359919063"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000019760789434982"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("500000000000000000000"), L(false), U("500000000000000000000"), U("500000020029559986510"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderA)], [U("802958838110392259"), L(false), U("802958838110392259"), U("802958870276216688"), U("0")])
  {
    const e = changetype<SetExitDelegates>(newMockEvent())
    place(e, P1, 96, "1750091116", "0x5e185f5f3b2c38a81e0101acb3ea704fcf853304283c93a3d544410a6bd2577e", 0, [P("lender", A(lenderA)), P("delegates", AA([other])), P("approved", L(false))])
    handleSetExitDelegates(e)
  }
}

function block97(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("10500001044257226855286"), U("0"), U("10500000387408459054812"), U("1000000062557023197")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8000000089309655976453"), U("0"), U("8000000000000000000000"), U("1000000011163706998")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4200")], [U("802958838110392259"), U("3500000160772082012186"), U("1000000000000000000"), U("3500802958838110392259"), U("1000000045924344759")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("23000001294338964843926"), U("1000000108798353434"), U("1000000000000000000")]), T([U("32236164023683844"), U("32236164023683844"), U("43291734196434246"), U("586956547282928633")]), T([U("2"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("13500001347228088379092"), U("13500001347228088379092"), U("15000000000000000000000"), U("18768332677818836733611"), U("23000001294338964843926"), U("5499999999000000000000"), U("9500000001000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("6500000345063605995699"), U("6500000751684278360403"), U("5499999999000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000292572948494882"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000066982241982339"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("3000000000000000000000"), L(false), U("3000000000000000000000"), U("3000000137773034274581"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000022327413994113"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("500000000000000000000"), L(false), U("500000000000000000000"), U("500000022962172379096"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderA)], [U("802958838110392259"), L(false), U("802958838110392259"), U("802958874985750767"), U("0")])
  {
    const e = changetype<ExitQueueFunded>(newMockEvent())
    place(e, P1, 97, "1750091128", "0xe3d04b56f8465b31e8ccdbd59e9b207ef493adbc9fa6e00abf5ea719de31e092", 0, [P("index", U("4156")), P("lp", U("5499999654936394004301")), P("quote", U("5499999999000000000000")), P("collateral", U("0")), P("queueHead", U("5499999654936394004301"))])
    handleExitQueueFunded(e)
  }
  {
    const e = changetype<MarkForWithdrawal>(newMockEvent())
    place(e, P1, 97, "1750091128", "0xe3d04b56f8465b31e8ccdbd59e9b207ef493adbc9fa6e00abf5ea719de31e092", 1, [P("lender", A(lenderA)), P("index", U("4156")), P("marker", A(delegate)), P("lp", U("12000000000000000000000")), P("queueStart", U("0"))])
    handleMarkForWithdrawal(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 97, "1750091128", "0xe3d04b56f8465b31e8ccdbd59e9b207ef493adbc9fa6e00abf5ea719de31e092", 2, [P("oldRate", U("28104536458261208")), P("newRate", U("32236164023683844"))])
    handleUpdateInterestRate(e)
  }
}

function block98(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("9500001171902801045969"), U("0"), U("9500000465741244964879"), U("1000000074332791733")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4156")], [U("9500000065408337825905")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8000000101085424823740"), U("0"), U("8000000000000000000000"), U("1000000012635678103")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4200")], [U("802958838110392259"), U("3500000184323619487837"), U("1000000000000000000"), U("3500802958838110392259"), U("1000000052651812072")])
  returns(P1, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("12499999999515095097816")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("22000001457311845357545"), U("1000000121064779510"), U("1000000000000000000")]), T([U("31551024878735720"), U("31551024878735720"), U("43291453741481236"), U("568181849309395436")]), T([U("4564889031715"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12500001512824838914112"), U("12500001512824838914112"), U("16000000000000000000000"), U("18768332677818836733611"), U("22000001457311845357545"), U("6499999995000000000000"), U("9500000005000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5500000423396391905766"), U("5500000832226777908195"), U("6499999995000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000339676023137773"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000075814068617804"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("3000000000000000000000"), L(false), U("3000000000000000000000"), U("3000000157955436214278"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000025271356205934"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("500000000000000000000"), L(false), U("500000000000000000000"), U("500000026325906035713"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderA)], [U("802958838110392259"), L(false), U("802958838110392259"), U("802958880387630104"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(eightDecimalsLoan)], [A(borrowerB), U("3000000093294605442117"), U("4200000001000000000001"), U("750000023145079927"), U("4156"), U("1752683008"), U("1000000006942539901")])
  {
    const e = changetype<ExitQueueFunded>(newMockEvent())
    place(e, P1, 98, "1750091140", "0xf33befb4d8d71f338de7d2618fb2c52d13ae08b5a20b729924cdb47582c22a67", 0, [P("index", U("4156")), P("lp", U("999999921667214089933")), P("quote", U("999999996000000000000")), P("collateral", U("0")), P("queueHead", U("6499999576603608094234"))])
    handleExitQueueFunded(e)
  }
  {
    const e = changetype<RepayDebt>(newMockEvent())
    place(e, P1, 98, "1750091140", "0xf33befb4d8d71f338de7d2618fb2c52d13ae08b5a20b729924cdb47582c22a67", 1, [P("borrower", A(borrowerB)), P("loanId", F(eightDecimalsLoan)), P("bucketIndex", U("4156")), P("quoteRepaid", U("1000000000000000000000")), P("collateralPulled", U("0"))])
    handleRepayDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 98, "1750091140", "0xf33befb4d8d71f338de7d2618fb2c52d13ae08b5a20b729924cdb47582c22a67", 3, [P("oldRate", U("32236164023683844")), P("newRate", U("31551024878735720"))])
    handleUpdateInterestRate(e)
  }
}

function block99(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("9500001281394956836312"), U("0"), U("9500000465741244964879"), U("1000000085858281251")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8000000112610914645852"), U("0"), U("8000000000000000000000"), U("1000000014076364331")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4100")], [U("0")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4200")], [U("802958838110392259"), U("3500000207374598917793"), U("1000000000000000000"), U("3500802958838110392259"), U("1000000059236295604")])
  returns(P1, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("11500000015282555174203")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("22000001601380470399956"), U("1000000133070498264"), U("1000000000000000000")]), T([U("29892566442870912"), U("29892566442870912"), U("43291155913262950"), U("522727304932181353")]), T([U("9953974385863"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("11500001545593287243861"), U("11500001545593287243861"), U("17000000118000000000000"), U("18172737593814692299202"), U("22000001601380470399956"), U("6499999995000000000000"), U("10500000123000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5500000423396391905766"), U("5500000895616975137883"), U("6499999995000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000385777981698428"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000084458185984388"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("3000000000000000000000"), L(false), U("3000000000000000000000"), U("3000000177708886809172"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000028152728661462"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("500000000000000000000"), L(false), U("500000000000000000000"), U("500000029618147801528"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderA)], [U("802958838110392259"), L(false), U("802958838110392259"), U("802958885674699350"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(repaidLoan)], [A(borrowerA), U("0"), U("595595084004144434409"), U("0"), U("4100"), U("1752683020"), U("1000000015767460325")])
  {
    const e = changetype<LoanClosed>(newMockEvent())
    place(e, P1, 99, "1750091152", "0x8a2bef9dbfa1a60c0f08f18548b3a56864912f08c5577fa1a9540b45883906a9", 0, [P("borrower", A(borrowerA)), P("loanId", F(repaidLoan)), P("deleted", L(false))])
    handleLoanClosed(e)
  }
  {
    const e = changetype<RepayDebt>(newMockEvent())
    place(e, P1, 99, "1750091152", "0x8a2bef9dbfa1a60c0f08f18548b3a56864912f08c5577fa1a9540b45883906a9", 1, [P("borrower", A(borrowerA)), P("loanId", F(repaidLoan)), P("bucketIndex", U("4100")), P("quoteRepaid", U("1000000117303036089430")), P("collateralPulled", U("595595084004144434409"))])
    handleRepayDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 99, "1750091152", "0x8a2bef9dbfa1a60c0f08f18548b3a56864912f08c5577fa1a9540b45883906a9", 4, [P("oldRate", U("31551024878735720")), P("newRate", U("29892566442870912"))])
    handleUpdateInterestRate(e)
  }
}

function block100(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("9500001385131732198709"), U("0"), U("9500000465741244964879"), U("1000000096777941281")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4100")], [U("499999927777438128699")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4200")], [U("802958838110392259"), U("3500000229213919348996"), U("1000000000000000000"), U("3500802958838110392259"), U("1000000065474670253")])
  returns(P1, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("11999999943059993302902")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("22000001726956566193557"), U("1000000144445144607"), U("1000000000000000000")]), T([U("30721445988913407"), U("30721445988913407"), U("43290816021412009"), U("545454578837516085")]), T([U("9953974385863"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000001676401720362195"), U("12000001676401720362195"), U("16500000118000000000000"), U("18172737593814692299202"), U("22000001726956566193557"), U("6499999995000000000000"), U("10000000123000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5500000423396391905766"), U("5500000955675109921400"), U("6499999995000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000429456622277308"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("3000000000000000000000"), L(false), U("3000000000000000000000"), U("3000000196424010757580"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("500000000000000000000"), L(false), U("500000000000000000000"), U("500000032737335126263"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderA)], [U("802958838110392259"), L(false), U("802958838110392259"), U("802958890683857410"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(repaidLoan)], [A("0x0000000000000000000000000000000000000000"), U("0"), U("0"), U("0"), U("0"), U("0"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(redrawnLoan)], [A(borrowerA), U("499999927777438128699"), U("595595084004144434409"), U("881471218057697796"), U("4100"), U("1752683164"), U("1000000144445144607")])
  {
    const e = changetype<LoanClosed>(newMockEvent())
    place(e, P1, 100, "1750091164", "0xc7f0196784b35ea44a43e8d7f18137590f88a4ef4e40bb0af2d3794dc1d88dbb", 0, [P("borrower", A(borrowerA)), P("loanId", F(repaidLoan)), P("deleted", L(true))])
    handleLoanClosed(e)
  }
  {
    const e = changetype<DrawDebt>(newMockEvent())
    place(e, P1, 100, "1750091164", "0xc7f0196784b35ea44a43e8d7f18137590f88a4ef4e40bb0af2d3794dc1d88dbb", 1, [P("borrower", A(borrowerA)), P("loanId", F(redrawnLoan)), P("bucketIndex", U("4100")), P("amountBorrowed", U("500000000000000000000")), P("collateralPledged", U("0"))])
    handleDrawDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 100, "1750091164", "0xc7f0196784b35ea44a43e8d7f18137590f88a4ef4e40bb0af2d3794dc1d88dbb", 3, [P("oldRate", U("29892566442870912")), P("newRate", U("30721445988913407"))])
    handleUpdateInterestRate(e)
  }
}

function block101(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("9000001443744986169391"), U("0"), U("9000000471741438574975"), U("1000000108000388517")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4156")], [U("9000000093294605442117")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8000000118222137689897"), U("0"), U("8000000000000000000000"), U("1000000014777767212")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4100")], [U("999999899891170512487")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4200")], [U("802958838110392259"), U("3500000251658814204702"), U("1000000000000000000"), U("3500802958838110392259"), U("1000000071886026482")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500001813625938063991"), U("1000000156135194304"), U("1000000000000000000")]), T([U("31183977863324458"), U("31183977863324458"), U("43290497164901809"), U("558139572298879566")]), T([U("11961227393133"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000001816682316060563"), U("12000001816682316060563"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500001813625938063991"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000000969398574472058"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000474346411697332"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000088666603267422"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("3000000000000000000000"), L(false), U("3000000000000000000000"), U("3000000215658079443773"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000029555534422474"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("500000000000000000000"), L(false), U("500000000000000000000"), U("500000035943013240628"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderA)], [U("802958838110392259"), L(false), U("802958838110392259"), U("802958895831912558"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(movedLoan)], [A("0x0000000000000000000000000000000000000000"), U("0"), U("0"), U("0"), U("0"), U("0"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(movedToLoan)], [A(borrowerA), U("499999972113732383788"), U("787500001000000000001"), U("666666628638415714"), U("4100"), U("1752683176"), U("1000000156135194304")])
  {
    const e = changetype<ExitQueueFunded>(newMockEvent())
    place(e, P1, 101, "1750091176", "0x77268126ec20c9a25f75499be2d1900432511a0eba0f4ce3b63afa7a6f9bb274", 0, [P("index", U("4156")), P("lp", U("499999993999806389904")), P("quote", U("500000048000000000000")), P("collateral", U("0")), P("queueHead", U("6999999570603414484138"))])
    handleExitQueueFunded(e)
  }
  {
    const e = changetype<MoveLoan>(newMockEvent())
    place(e, P1, 101, "1750091176", "0x77268126ec20c9a25f75499be2d1900432511a0eba0f4ce3b63afa7a6f9bb274", 1, [P("borrower", A(borrowerA)), P("fromLoanId", F(movedLoan)), P("toLoanId", F(movedToLoan)), P("fromBucketIndex", U("4156")), P("toBucketIndex", U("4100")), P("debtMoved", U("500000050181325181760")), P("collateralMoved", U("787500001000000000001"))])
    handleMoveLoan(e)
  }
  {
    const e = changetype<LoanClosed>(newMockEvent())
    place(e, P1, 101, "1750091176", "0x77268126ec20c9a25f75499be2d1900432511a0eba0f4ce3b63afa7a6f9bb274", 2, [P("borrower", A(borrowerA)), P("loanId", F(movedLoan)), P("deleted", L(true))])
    handleLoanClosed(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 101, "1750091176", "0x77268126ec20c9a25f75499be2d1900432511a0eba0f4ce3b63afa7a6f9bb274", 3, [P("oldRate", U("30721445988913407")), P("newRate", U("31183977863324458"))])
    handleUpdateInterestRate(e)
  }
}

function block102(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("9000001546267670792468"), U("0"), U("9000000471741438574975"), U("1000000119391797322")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8000000129613545833997"), U("0"), U("8000000000000000000000"), U("1000000016201693230")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4200")], [U("802958838110392259"), U("3500000274441632202659"), U("1000000000000000000"), U("3500802958838110392259"), U("1000000078393910035")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500001950322848829124"), U("1000000168001245642"), U("1000000000000000000")]), T([U("31183756747484685"), U("31183756747484685"), U("43290190049827079"), U("558139575373142546")]), T([U("12198548406657"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000001959074931440910"), U("12000001959074931440910"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500001950322848829124"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000001026355623390866"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000519912047401601"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000097210159375497"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("3000000000000000000000"), L(false), U("3000000000000000000000"), U("3000000235181730102636"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000032403386458499"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("500000000000000000000"), L(false), U("500000000000000000000"), U("500000039196955017106"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderA)], [U("802958838110392259"), L(false), U("802958838110392259"), U("802958901057475175"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(movedToLoan)], [A("0x0000000000000000000000000000000000000000"), U("0"), U("0"), U("0"), U("0"), U("0"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(renewedLoan)], [A(borrowerA), U("499999972113732383788"), U("787500001000000000001"), U("666666628638415714"), U("4100"), U("1752683188"), U("1000000168001245642")])
  {
    const e = changetype<MoveLoan>(newMockEvent())
    place(e, P1, 102, "1750091188", "0x6889402bbd0c7041e001fa0ec3fcf0358c198e73a5b7a7f3e83f3bf81d766532", 0, [P("borrower", A(borrowerA)), P("fromLoanId", F(movedToLoan)), P("toLoanId", F(renewedLoan)), P("fromBucketIndex", U("4100")), P("toBucketIndex", U("4100")), P("debtMoved", U("500000056114350519860")), P("collateralMoved", U("787500001000000000001"))])
    handleMoveLoan(e)
  }
  {
    const e = changetype<LoanClosed>(newMockEvent())
    place(e, P1, 102, "1750091188", "0x6889402bbd0c7041e001fa0ec3fcf0358c198e73a5b7a7f3e83f3bf81d766532", 1, [P("borrower", A(borrowerA)), P("loanId", F(movedToLoan)), P("deleted", L(true))])
    handleLoanClosed(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 102, "1750091188", "0x6889402bbd0c7041e001fa0ec3fcf0358c198e73a5b7a7f3e83f3bf81d766532", 2, [P("oldRate", U("31183977863324458")), P("newRate", U("31183756747484685"))])
    handleUpdateInterestRate(e)
  }
}

function block103(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("9000001648789629664178"), U("0"), U("9000000471741438574975"), U("1000000130783125489")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8000000141004873339065"), U("0"), U("8000000000000000000000"), U("1000000017625609168")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4200")], [U("802958838110392259"), U("3500000297224288922540"), U("1000000000000000000"), U("3500802958838110392259"), U("1000000084901747519")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500002087018791925782"), U("1000000179867212981"), U("1000000000000000000")]), T([U("31183535633214029"), U("31183535633214029"), U("43289882936933956"), U("558139578447383725")]), T([U("12198548406657"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000002101466538833262"), U("12000002101466538833262"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500002087018791925782"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000001083312269114457"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000565477360549720"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000105753655004298"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("3000000000000000000000"), L(false), U("3000000000000000000000"), U("3000000254705242554856"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000035251218334766"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("500000000000000000000"), L(false), U("500000000000000000000"), U("500000042450873759142"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderA)], [U("802958838110392259"), L(false), U("802958838110392259"), U("802958906283000799"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(roomyLoan)], [A(borrowerA), U("6000000000000000000000"), U("9450150001000000000001"), U("666656084753505915"), U("4156"), U("1752682996"), U("1000000000000000000")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(redrawnLoan)], [A(borrowerA), U("499999927777438128699"), U("595695084004144434409"), U("881323244498451240"), U("4100"), U("1752683164"), U("1000000144445144607")])
  {
    const e = changetype<MoveLoan>(newMockEvent())
    place(e, P1, 103, "1750091200", "0x4010aee51299dd15b5fa980028feb5a0e388daa66ff9cd205e03a8af2cada316", 0, [P("borrower", A(borrowerA)), P("fromLoanId", F(roomyLoan)), P("toLoanId", F(redrawnLoan)), P("fromBucketIndex", U("4156")), P("toBucketIndex", U("4100")), P("debtMoved", U("0")), P("collateralMoved", U("100000000000000000"))])
    handleMoveLoan(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 103, "1750091200", "0x4010aee51299dd15b5fa980028feb5a0e388daa66ff9cd205e03a8af2cada316", 1, [P("oldRate", U("31183756747484685")), P("newRate", U("31183535633214029"))])
    handleUpdateInterestRate(e)
  }
}

function block104(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("9000001751310862801800"), U("0"), U("9000000471741438574975"), U("1000000142174373018")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8000000152396120207020"), U("0"), U("8000000000000000000000"), U("1000000019049515026")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4100")], [U("2999999849765387860785")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4200")], [U("802958838110392259"), U("3500000320006784368184"), U("1000000000000000000"), U("3500802958838110392259"), U("1000000091409538935")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4200")], [U("0")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500002223713767377004"), U("1000000191733096323"), U("1000000000000000000")]), T([U("31183314520512479"), U("31183314520512479"), U("43289575826222424"), U("558139581521603102")]), T([U("25532164421998"), U("4032162198284"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000002243857138261619"), U("12000002243857138261619"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500002223713767377004"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000001140268511652431"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000611042351149368"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000114297090155264"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("3000000000000000000000"), L(false), U("3000000000000000000000"), U("3000000274228616803721"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000038099030051754"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("500000000000000000000"), L(false), U("500000000000000000000"), U("500000045704769467286"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderA)], [U("802958838110392259"), L(false), U("802958838110392259"), U("802958911508489434"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(improvedLoan)], [A("0x0000000000000000000000000000000000000000"), U("0"), U("0"), U("0"), U("0"), U("0"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(improvedToLoan)], [A(borrowerB), U("1999999949874217348298"), U("3138392506810547864790"), U("669132348108393177"), U("4100"), U("1752683212"), U("1000000191733096323")])
  {
    const e = changetype<MoveLoan>(newMockEvent())
    place(e, P1, 104, "1750091212", "0xe6089ef823154c223be105e70023ccb75c28e073d3187b0c525884b09c1c865e", 0, [P("borrower", A(borrowerB)), P("fromLoanId", F(improvedLoan)), P("toLoanId", F(improvedToLoan)), P("fromBucketIndex", U("4200")), P("toBucketIndex", U("4100")), P("debtMoved", U("2000000333340400383526")), P("collateralMoved", U("3138392506810547864790"))])
    handleMoveLoan(e)
  }
  {
    const e = changetype<LoanClosed>(newMockEvent())
    place(e, P1, 104, "1750091212", "0xe6089ef823154c223be105e70023ccb75c28e073d3187b0c525884b09c1c865e", 1, [P("borrower", A(borrowerB)), P("loanId", F(improvedLoan)), P("deleted", L(true))])
    handleLoanClosed(e)
  }
  {
    const e = changetype<ImproveLoan>(newMockEvent())
    place(e, P1, 104, "1750091212", "0xe6089ef823154c223be105e70023ccb75c28e073d3187b0c525884b09c1c865e", 2, [P("caller", A(keeper)), P("fromLoanId", F(improvedLoan)), P("toLoanId", F(improvedToLoan))])
    handleImproveLoan(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 104, "1750091212", "0xe6089ef823154c223be105e70023ccb75c28e073d3187b0c525884b09c1c865e", 3, [P("oldRate", U("31183535633214029")), P("newRate", U("31183314520512479"))])
    handleUpdateInterestRate(e)
  }
}

function block105(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500002360407775194312"), U("1000000203598895669"), U("1000000011865797071")]), T([U("31183093409380023"), U("31183314520512479"), U("43289575826222424"), U("558139584595800679")]), T([U("25532164421997"), U("4032162198284"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000002386246729737980"), U("12000002243857138261619"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500002360407775194312"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000001197224351009586"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000656607019204387"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000139927215459113"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000046642405153037"), U("0")])
  {
    const e = changetype<ApproveLPTransferors>(newMockEvent())
    place(e, P1, 105, "1750091224", "0x7e55e717ad5863a4ee2ddb9b0aa02b7e96d202c47cd96720af2906ac255558c5", 0, [P("lender", A(lenderB)), P("transferors", AA([delegate, keeper]))])
    handleApproveLPTransferors(e)
  }
}

function block106(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500002497101784658978"), U("1000000215464695158"), U("1000000023731594285")]), T([U("31182872299819496"), U("31183314520512479"), U("43289575826222424"), U("558139587669998254")]), T([U("25532164421998"), U("4032162198284"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000002528636322930341"), U("12000002243857138261619"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500002497101784658978"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000001254180191053141"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000702171687808527"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000165557341071842"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000055185780357280"), U("0")])
  {
    const e = changetype<RevokeLPTransferors>(newMockEvent())
    place(e, P1, 106, "1750091236", "0x8e9cfe16ab6c75580f1f4563414cd713bc1146911aaf0f0e9297f1642a9140ef", 0, [P("lender", A(lenderB)), P("transferors", AA([delegate]))])
    handleRevokeLPTransferors(e)
  }
}

function block107(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500002633795795724925"), U("1000000227330494786"), U("1000000035597391638")]), T([U("31182651191830886"), U("31183314520512479"), U("43289575826222424"), U("558139590744195826")]), T([U("25532164421998"), U("4032162198284"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000002671025917790703"), U("12000002243857138261619"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500002633795795724925"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000001311136031763897"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000747736356946425"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000191187466984811"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000063729155661603"), U("0")])
  {
    const e = changetype<IncreaseLPAllowance>(newMockEvent())
    place(e, P1, 107, "1750091248", "0x080347ec5ec4df5ba52466710e1e42f2776dd4072ce9d0a708cc237dc2ccd158", 0, [P("owner", A(lenderB)), P("spender", A(other)), P("indexes", UA(["4200"])), P("amounts", UA(["100000000000000000000"]))])
    handleIncreaseLPAllowance(e)
  }
}

function block108(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500002770489808415191"), U("1000000239196294555"), U("1000000047463189132")]), T([U("31182430085414180"), U("31183314520512479"), U("43289575826222424"), U("558139593818393395")]), T([U("25532164421999"), U("4032162198284"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000002813415514343064"), U("12000002243857138261619"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500002770489808415191"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000001368091873151452"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000793301026625765"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000216817593202341"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000072272531067447"), U("0")])
  {
    const e = changetype<DecreaseLPAllowance>(newMockEvent())
    place(e, P1, 108, "1750091260", "0xfb3baa335253336ed58916cb6aab7ad6e160725df0b6f7f6e697c9d3cb6072c5", 0, [P("owner", A(lenderB)), P("spender", A(other)), P("indexes", UA(["4200"])), P("amounts", UA(["40000000000000000000"]))])
    handleDecreaseLPAllowance(e)
  }
}

function block109(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500002907183822729779"), U("1000000251062094465"), U("1000000059328986767")]), T([U("31182208980569371"), U("31183314520512479"), U("43289575826222424"), U("558139596892590961")]), T([U("25532164421997"), U("4032162198284"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000002955805112587425"), U("12000002243857138261619"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500002907183822729779"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000001425047715215808"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000838865696846543"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000242447719724431"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000080815906574810"), U("0")])
  {
    const e = changetype<RevokeLPAllowance>(newMockEvent())
    place(e, P1, 109, "1750091272", "0xc120b136b83624095d3b6efa0f05d840181a58dcba3a699554ceeef9df39945f", 0, [P("owner", A(lenderB)), P("spender", A(other)), P("indexes", UA(["4200"]))])
    handleRevokeLPAllowance(e)
  }
}

function block110(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500003043877838680205"), U("1000000262927894517"), U("1000000071194784544")]), T([U("31181987877296442"), U("31183314520512479"), U("43289575826222424"), U("558139599966788525")]), T([U("25532164421998"), U("4032162198284"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000003098194712535786"), U("12000002243857138261619"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500003043877838680205"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000001482003557961763"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000884430367612602"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000268077846553240"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000089359282184413"), U("0")])
  {
    const e = changetype<IncreaseLPAllowance>(newMockEvent())
    place(e, P1, 110, "1750091284", "0x396af036d90e0811273dfe1e55d3cb8b59e7fdbf6ac33047d78ea7de6fbafb3a", 0, [P("owner", A(lenderB)), P("spender", A(other)), P("indexes", UA(["1099511627776", "4200"])), P("amounts", UA(["1000000000000000000", "7000000000000000000"]))])
    handleIncreaseLPAllowance(e)
  }
}

function block111(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500003180571856243432"), U("1000000274793694709"), U("1000000083060582461")]), T([U("31181766775595388"), U("31183314520512479"), U("43289575826222424"), U("558139603040986087")]), T([U("25532164421998"), U("4032162198284"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000003240584314164148"), U("12000002243857138261619"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500003180571856243432"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000001538959401379719"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000929995038916261"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000293707973684449"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000097902657894816"), U("0")])
  {
    const e = changetype<IncreaseLPAllowance>(newMockEvent())
    place(e, P1, 111, "1750091296", "0x5120a0a903e561fddb735258d3d1fa14681364fa389b8e10db29b0e25f25a38a", 0, [P("owner", A(lenderB)), P("spender", A(other)), P("indexes", UA(["4200", "4250"])), P("amounts", UA(["1000000000000000000000", "5000000000000000000"]))])
    handleIncreaseLPAllowance(e)
  }
}

function block112(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500003317265875430978"), U("1000000286659495042"), U("1000000094926380518")]), T([U("31181545675466192"), U("31183314520512479"), U("43289575826222424"), U("558139606115183646")]), T([U("25532164421999"), U("4032162198284"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000003382973917484509"), U("12000002243857138261619"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500003317265875430978"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000001595915245474474"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000000975559710761360"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000319338101120218"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(lenderB)], [U("1993000000000000000000"), U("1750088848")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("1993000000000000000000"), L(false), U("1993000000000000000000"), U("1993000182179211096605"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000106446033706739"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4250"), A(lenderB)], [U("0"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(lenderB)], [U("0"), L(false), U("0"), U("0"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(other)], [U("1007000000000000000000"), U("1750088848")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(other)], [U("1007000000000000000000"), L(false), U("1007000000000000000000"), U("1007000092049405707115"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4250"), A(other)], [U("0"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(other)], [U("0"), L(false), U("0"), U("0"), U("0")])
  {
    const e = changetype<TransferLP>(newMockEvent())
    place(e, P1, 112, "1750091308", "0x012533e21e89755e9d8fd46e1dcfd8aef4abcb6152ed55dd98d3e0943fe43614", 0, [P("owner", A(lenderB)), P("newOwner", A(other)), P("indexes", UA(["4200", "4250"])), P("lp", U("1007000000000000000000"))])
    handleTransferLP(e)
  }
}

function block113(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500003453959896231326"), U("1000000298525295515"), U("1000000106792178716")]), T([U("31181324576908848"), U("31183314520512479"), U("43289575826222424"), U("558139609189381202")]), T([U("25532164421997"), U("4032162198284"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000003525363522484870"), U("12000002243857138261619"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500003453959896231326"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000001652871090241230"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000001021124383144060"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000344968228858387"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000114989409619462"), U("0")])
  {
    const e = changetype<IncreaseLPAllowance>(newMockEvent())
    place(e, P1, 113, "1750091320", "0xe9e6424e1c7ad11244ffbdd8f20fff742a7f539191bc5b258e1ad4d9ac6ed247", 0, [P("owner", A(lenderB)), P("spender", A(other)), P("indexes", UA(["4250"])), P("amounts", UA(["5000000000000000000"]))])
    handleIncreaseLPAllowance(e)
  }
}

function block114(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500003590653918667512"), U("1000000310391096130"), U("1000000118657977056")]), T([U("31181103479923339"), U("31183314520512479"), U("43289575826222424"), U("558139612263578755")]), T([U("25532164421998"), U("4032162198284"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000003667753129189231"), U("12000002243857138261619"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500003590653918667512"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000001709826935689586"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000001066689056072038"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000370598356903277"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000123532785634425"), U("0")])
  {
    const e = changetype<TransferLP>(newMockEvent())
    place(e, P1, 114, "1750091332", "0xe5eef7f0f28c4fbaf7870d0cb2890996e65936cec328e70d0004e748465cdd31", 0, [P("owner", A(lenderB)), P("newOwner", A(other)), P("indexes", UA(["4250"])), P("lp", U("0"))])
    handleTransferLP(e)
  }
}

function block115(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500003727347942716499"), U("1000000322256896885"), U("1000000130523775536")]), T([U("31180882384509662"), U("31183314520512479"), U("43289575826222424"), U("558139615337776306")]), T([U("25532164421999"), U("4032162198284"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000003810142737573593"), U("12000002243857138261619"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500003727347942716499"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000001766782781809941"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000001112253729537617"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000396228485250566"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000132076161750188"), U("0")])
  {
    const e = changetype<IncreaseLPAllowance>(newMockEvent())
    place(e, P1, 115, "1750091344", "0x8a66871aaa1e47fe273bc8234dbc3420dbbc5da6bd868aacf2bd9299fce115a0", 0, [P("owner", A(lenderB)), P("spender", A(keeper)), P("indexes", UA(["4200"])), P("amounts", UA(["12500000000000000000"]))])
    handleIncreaseLPAllowance(e)
  }
}

function block117(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500004000735995687433"), U("1000000345988498818"), U("1000000154255372919")]), T([U("31180440198397738"), U("31183314520512479"), U("43289575826222424"), U("558139621486171400")]), T([U("25532164421998"), U("4032162198284"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000004094921959418315"), U("12000002243857138261619"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500004000735995687433"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000001880694476081052"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000001203383078093095"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000447488742858824"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000149162914286274"), U("0")])
  {
    const e = changetype<Flashloan>(newMockEvent())
    place(e, P1, 117, "1750091368", "0x4b639c65ddafb4705e3d9e4e5088bbd839166bc5e2453fd4f5a1892b35e27cb0", 3, [P("receiver", A("0x4826533b4897376654bb4d4ad88b7fafd0c98528")), P("token", A(quoteToken)), P("amount", U("250000000"))])
    handleFlashloan(e)
  }
}

function block118(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500004137430024609380"), U("1000000357854299996"), U("1000000166121171822")]), T([U("31180219107699470"), U("31183314520512479"), U("43289575826222424"), U("558139624560368944")]), T([U("25532164421997"), U("4032162198284"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000004237311572878676"), U("12000002243857138261619"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500004137430024609380"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000001937650324231809"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000001248947753182994"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000473118872119793"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000157706290706597"), U("0")])
  {
    const e = changetype<IncreaseLPAllowance>(newMockEvent())
    place(e, P1, 118, "1750091380", "0x62daad8338f0cb2dbc4210b86301bd143e4905383df4b4e7079bc140b97ecc09", 0, [P("owner", A(positionOwner)), P("spender", A(manager1)), P("indexes", UA(["4100", "4200", "4250", "4156"])), P("amounts", UA(["115792089237316195423570985008687907853269984665640564039457584007913129639935", "115792089237316195423570985008687907853269984665640564039457584007913129639935", "115792089237316195423570985008687907853269984665640564039457584007913129639935", "115792089237316195423570985008687907853269984665640564039457584007913129639935"]))])
    handleIncreaseLPAllowance(e)
  }
}

function block119(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500004274124055132606"), U("1000000369720101313"), U("1000000177986970864")]), T([U("31179998018572990"), U("31183314520512479"), U("43289575826222424"), U("558139627634566484")]), T([U("25532164421998"), U("4032162198284"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000004379701188007037"), U("12000002243857138261619"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500004274124055132606"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000001994606173049764"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000001294512428806653"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000498749001681002"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000166249667227000"), U("0")])
  {
    const e = changetype<ApproveLPTransferors>(newMockEvent())
    place(e, P1, 119, "1750091392", "0x2c4d57d72e1225136a844a47d88e2304c1aaeeda80b6a948163736d4ff67d439", 0, [P("lender", A(positionOwner)), P("transferors", AA([manager1]))])
    handleApproveLPTransferors(e)
  }
}

function block120(): void {
  {
    const e = changetype<PositionTransfer>(newMockEvent())
    place(e, manager1, 120, "1750091404", "0x8be1f70ac54c4a130a7610f71a9486c005d086b68fb9cd63424c15fa76513dcd", 0, [P("from", A("0x0000000000000000000000000000000000000000")), P("to", A(positionOwner)), P("tokenId", U("1"))])
    handleTransfer(e)
  }
  {
    const e = changetype<PositionMint>(newMockEvent())
    place(e, manager1, 120, "1750091404", "0x8be1f70ac54c4a130a7610f71a9486c005d086b68fb9cd63424c15fa76513dcd", 1, [P("lender", A(positionOwner)), P("pool", A(P1)), P("tokenId", U("1"))])
    handleMint(e)
  }
}

function block121(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500004547512121075059"), U("1000000393451704372"), U("1000000201718569373")]), T([U("31179555845035325"), U("31183314520512479"), U("43289575826222424"), U("558139633782961557")]), T([U("25532164421999"), U("4032162198284"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12000004664480423363760"), U("12000002243857138261619"), U("16500000118000000000000"), U("18172737593814692299202"), U("21500004547512121075059"), U("7000000043000000000000"), U("9500000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000002108517872725677"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000001385641781685970"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000550009261721420"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4100"), A(positionOwner)], [U("0"), U("1750088860")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionOwner)], [U("0"), L(false), U("0"), U("0"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(positionOwner)], [U("0"), U("1750088872")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("0"), L(false), U("0"), U("0"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4250"), A(positionOwner)], [U("0"), U("1750088884")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(positionOwner)], [U("0"), L(false), U("0"), U("0"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(positionOwner)], [U("0"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(positionOwner)], [U("0"), L(false), U("0"), U("0"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4100"), A(manager1)], [U("2000000000000000000000"), U("1750088860")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(manager1)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000183336420573806"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(manager1)], [U("500000000000000000000"), U("1750088872")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(manager1)], [U("500000000000000000000"), L(false), U("500000000000000000000"), U("500000045704769467286"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4250"), A(manager1)], [U("1000000000000000000000"), U("1750088884")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("1000000000000000000000"), L(false), U("1000000000000000000000"), U("1000000000000000000000"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(manager1)], [U("0"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(manager1)], [U("0"), L(false), U("0"), U("0"), U("0")])
  returns(manager1, "getPositionInfo", SIG_GET_POSITION_INFO, [U("1"), U("4100")], [U("2000000000000000000000"), U("1750088860")])
  returns(manager1, "getPositionInfo", SIG_GET_POSITION_INFO, [U("1"), U("4200")], [U("500000000000000000000"), U("1750088872")])
  returns(manager1, "getPositionInfo", SIG_GET_POSITION_INFO, [U("1"), U("4250")], [U("1000000000000000000000"), U("1750088884")])
  returns(manager1, "getPositionInfo", SIG_GET_POSITION_INFO, [U("1"), U("4156")], [U("0"), U("0")])
  {
    const e = changetype<TransferLP>(newMockEvent())
    place(e, P1, 121, "1750091416", "0x3e94ba1ac5e2821d1af662bb858d90f2af6c841b8d2d247320c3ceeb81174f8f", 0, [P("owner", A(positionOwner)), P("newOwner", A(manager1)), P("indexes", UA(["4100", "4200", "4250", "4156"])), P("lp", U("3500000000000000000000"))])
    handleTransferLP(e)
  }
  {
    const e = changetype<PositionMemorializePosition>(newMockEvent())
    place(e, manager1, 121, "1750091416", "0x3e94ba1ac5e2821d1af662bb858d90f2af6c841b8d2d247320c3ceeb81174f8f", 1, [P("lender", A(positionOwner)), P("tokenId", U("1")), P("indexes", UA(["4100", "4200", "4250", "4156"]))])
    handleMemorializePosition(e)
  }
}

function block122(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("9000003596680182516622"), U("0"), U("9000000471741438574975"), U("1000000347215397794")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8000000767519189597960"), U("0"), U("8000000000000000000000"), U("1000000095939898700")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4250")], [U("799999675746126535372")])
  returns(P1, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("12799999618806119838274")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500004684206156482766"), U("1000000405317506113"), U("1000000000000000000")]), T([U("32536555730885591"), U("32536555730885591"), U("43284048206884435"), U("595348931075949552")]), T([U("25532164421999"), U("4032159737792"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12800004806870043580122"), U("12800004806870043580122"), U("15700000118000000000000"), U("19917886316518870910929"), U("21500004684206156482766"), U("7000000043000000000000"), U("8700000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000002165473723578832"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000001431206458937789"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000575639392198469"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(manager1)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000191879797399489"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(fromPositionLoan)], [A(borrowerB), U("799999675746126535372"), U("1745148722704178611727"), U("481334139953309754"), U("4250"), U("1752683428"), U("1000000405317506113")])
  {
    const e = changetype<DrawDebt>(newMockEvent())
    place(e, P1, 122, "1750091428", "0x8f420694a3b2ee85fd4431ea54cdde04389084906652ee3beb8dd43e59f438aa", 0, [P("borrower", A(borrowerB)), P("loanId", F(fromPositionLoan)), P("bucketIndex", U("4250")), P("amountBorrowed", U("800000000000000000000")), P("collateralPledged", U("1745148722704178611727"))])
    handleDrawDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 122, "1750091428", "0x8f420694a3b2ee85fd4431ea54cdde04389084906652ee3beb8dd43e59f438aa", 3, [P("oldRate", U("31183314520512479")), P("newRate", U("32536555730885591"))])
    handleUpdateInterestRate(e)
  }
}

function block123(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("9000003703649725929796"), U("0"), U("9000000471741438574975"), U("1000000359100901995")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8200000803175701913784"), U("0"), U("8199999979920609468064"), U("1000000100396962740")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("800000009508399906464"), U("0"), U("800000001901679963211"), U("1000000009508399907")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500004836340612118228"), U("1000000417698240176"), U("1000000000000000000")]), T([U("32536350903186444"), U("32536350903186444"), U("43283775567145410"), U("595348934234102597")]), T([U("25532164422000"), U("4032159585658"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12800004965343434867062"), U("12800004965343434867062"), U("15700000118000000000000"), U("19917886316518870910929"), U("21500004836340612118228"), U("7000000043000000000000"), U("8700000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000002224901249685921"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000001478748476243874"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000602381776435338"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4100"), A(manager1)], [U("2199999979920609468064"), U("1750088884")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(manager1)], [U("2199999979920609468064"), L(false), U("2199999979920609468064"), U("2200000200793925478445"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4250"), A(manager1)], [U("800000001901679963211"), U("1750088884")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("800000009508399906463"), U("0")])
  returns(manager1, "getPositionInfo", SIG_GET_POSITION_INFO, [U("1"), U("4100")], [U("2199999979920609468064"), U("1750088884")])
  returns(manager1, "getPositionInfo", SIG_GET_POSITION_INFO, [U("1"), U("4250")], [U("800000001901679963211"), U("1750088884")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 123, "1750091440", "0xd468389d851cef845f1fb056018da7c9a0b458a655796d52aff77b63ec40a2cc", 0, [P("oldRate", U("32536555730885591")), P("newRate", U("32536350903186444"))])
    handleUpdateInterestRate(e)
  }
  {
    const e = changetype<MoveQuoteToken>(newMockEvent())
    place(e, P1, 123, "1750091440", "0xd468389d851cef845f1fb056018da7c9a0b458a655796d52aff77b63ec40a2cc", 1, [P("lender", A(manager1)), P("from", U("4250")), P("to", U("4100")), P("amount", U("199999999999999999999")), P("lpRedeemedFrom", U("199999998098320036789")), P("lpAwardedTo", U("199999979920609468064"))])
    handleMoveQuoteToken(e)
  }
  {
    const e = changetype<PositionMoveLiquidity>(newMockEvent())
    place(e, manager1, 123, "1750091440", "0xd468389d851cef845f1fb056018da7c9a0b458a655796d52aff77b63ec40a2cc", 2, [P("lender", A(positionOwner)), P("tokenId", U("1")), P("fromIndex", U("4250")), P("toIndex", U("4100")), P("lpRedeemedFrom", U("199999998098320036789")), P("lpAwardedTo", U("199999979920609468064"))])
    handleMoveLiquidity(e)
  }
}

function block124(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("9000003810618597254642"), U("0"), U("9000000471741438574975"), U("1000000370986331519")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8700000884536759667467"), U("0"), U("8699999973252734338940"), U("1000000104745290590")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4200")], [U("802958838110392259"), U("3000000274302014900898"), U("1000000000000000000"), U("3000802958838110392259"), U("1000000091409538935")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("800000019016740071767"), U("0"), U("800000001901679963211"), U("1000000021393825085")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500004988474111894775"), U("1000000430078896451"), U("1000000000000000000")]), T([U("32536146076778222"), U("32536146076778222"), U("43283502929126624"), U("595348937392235755")]), T([U("25532164421999"), U("4032159433525"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12800005123815830467631"), U("12800005123815830467631"), U("15700000118000000000000"), U("19917886316518870910929"), U("21500004988474111894775"), U("7000000043000000000000"), U("8700000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000002284328402410593"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000001526290194844048"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000628471743538053"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("1993000000000000000000"), L(false), U("1993000000000000000000"), U("1993000182179211096606"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(other)], [U("1007000000000000000000"), L(false), U("1007000000000000000000"), U("1007000092049405707116"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4100"), A(manager1)], [U("2699999973252734338940"), U("1750088884")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(manager1)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2700000256065016129413"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(manager1)], [U("0"), U("1750088872")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(manager1)], [U("0"), L(false), U("0"), U("0"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("800000019016740071766"), U("0")])
  returns(manager1, "getPositionInfo", SIG_GET_POSITION_INFO, [U("1"), U("4100")], [U("2699999973252734338940"), U("1750088884")])
  returns(manager1, "getPositionInfo", SIG_GET_POSITION_INFO, [U("1"), U("4200")], [U("0"), U("0")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 124, "1750091452", "0x864e32e34dbea0bb7d9405f73f82048fdc09487bc59ead2061165aa089591dfc", 0, [P("oldRate", U("32536350903186444")), P("newRate", U("32536146076778222"))])
    handleUpdateInterestRate(e)
  }
  {
    const e = changetype<MoveQuoteToken>(newMockEvent())
    place(e, P1, 124, "1750091452", "0x864e32e34dbea0bb7d9405f73f82048fdc09487bc59ead2061165aa089591dfc", 1, [P("lender", A(manager1)), P("from", U("4200")), P("to", U("4100")), P("amount", U("500000045704769467286")), P("lpRedeemedFrom", U("500000000000000000000")), P("lpAwardedTo", U("499999993332124870876"))])
    handleMoveQuoteToken(e)
  }
  {
    const e = changetype<PositionMoveLiquidity>(newMockEvent())
    place(e, manager1, 124, "1750091452", "0x864e32e34dbea0bb7d9405f73f82048fdc09487bc59ead2061165aa089591dfc", 2, [P("lender", A(positionOwner)), P("tokenId", U("1")), P("fromIndex", U("4200")), P("toIndex", U("4100")), P("lpRedeemedFrom", U("500000000000000000000")), P("lpAwardedTo", U("499999993332124870876"))])
    handleMoveLiquidity(e)
  }
}

function block125(): void {
  {
    const e = changetype<PositionApproval>(newMockEvent())
    place(e, manager1, 125, "1750091464", "0xd9ea281d59d5e9be3fd407e9626939c3ea6c29052cb5d2fc56cb11e2241ef8da", 0, [P("owner", A(positionOwner)), P("approved", A(positionBuyer)), P("tokenId", U("1"))])
    handleApproval(e)
  }
}

function block126(): void {
  {
    const e = changetype<PositionApprovalForAll>(newMockEvent())
    place(e, manager1, 126, "1750091476", "0xbe8618bf6439e0e7ca67fa2030286d26a075616aac0301240a4564f1c81edd19", 0, [P("owner", A(positionOwner)), P("operator", A(delegate)), P("approved", L(true))])
    handleApprovalForAll(e)
  }
}

function block127(): void {
  {
    const e = changetype<PositionApprovalForAll>(newMockEvent())
    place(e, manager1, 127, "1750091488", "0x915a92653600f8b0dd0b8c2425308df918616dc2e61d38f27e8373a93a21e0c5", 0, [P("owner", A(positionOwner)), P("operator", A(delegate)), P("approved", L(false))])
    handleApprovalForAll(e)
  }
}

function block128(): void {
  {
    const e = changetype<PositionTransfer>(newMockEvent())
    place(e, manager1, 128, "1750091500", "0x6239378c9c1e271c3b5971c931712c11f703ff7fc310dd09e31585724cdb08ca", 0, [P("from", A(positionOwner)), P("to", A(positionBuyer)), P("tokenId", U("1"))])
    handleTransfer(e)
  }
}

function block129(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500005749136850467890"), U("1000000491981790431"), U("1000000061902867357")]), T([U("32535121964129918"), U("32536146076778222"), U("43283502929126624"), U("595348953182802055")]), T([U("25532164422000"), U("4032159433525"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12800005916172849814627"), U("12800005123815830467631"), U("15700000118000000000000"), U("19917886316518870910929"), U("21500005749136850467890"), U("7000000043000000000000"), U("8700000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000002581462306537873"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000001763997300248166"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000751423692698429"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(manager1)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2700000311393392703478"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("800000066558143379043"), U("0")])
  {
    const e = changetype<ApproveLPTransferors>(newMockEvent())
    place(e, P1, 129, "1750091512", "0x752be57d652940670bc8a4e43d238e5504c2e1480920597bf7d4c84d11061b66", 0, [P("lender", A(positionBuyer)), P("transferors", AA([manager1]))])
    handleApproveLPTransferors(e)
  }
}

function block130(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21500005901269403859569"), U("1000000504362369689"), U("1000000074283441290")]), T([U("32534917145481681"), U("32536146076778222"), U("43283502929126624"), U("595348956340915298")]), T([U("25532164422000"), U("4032159433525"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12800006074644259597626"), U("12800005123815830467631"), U("15700000118000000000000"), U("19917886316518870910929"), U("21500005901269403859569"), U("7000000043000000000000"), U("8700000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000002640889089580928"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000001811538723103070"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000776014083448132"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4100"), A(manager1)], [U("0"), U("1750088884")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(manager1)], [U("0"), L(false), U("0"), U("0"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("800000076066424395314"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4100"), A(positionBuyer)], [U("2699999973252734338940"), U("1750088884")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2700000322459068431223"), U("0")])
  returns(manager1, "getPositionInfo", SIG_GET_POSITION_INFO, [U("1"), U("4100")], [U("0"), U("0")])
  {
    const e = changetype<IncreaseLPAllowance>(newMockEvent())
    place(e, P1, 130, "1750091524", "0x866c28f2bf435d05b4b11aba3b0b79ffdbb1ed74c033a6d16e97f3d5f1eeb40c", 0, [P("owner", A(manager1)), P("spender", A(positionBuyer)), P("indexes", UA(["4100"])), P("amounts", UA(["2699999973252734338940"]))])
    handleIncreaseLPAllowance(e)
  }
  {
    const e = changetype<TransferLP>(newMockEvent())
    place(e, P1, 130, "1750091524", "0x866c28f2bf435d05b4b11aba3b0b79ffdbb1ed74c033a6d16e97f3d5f1eeb40c", 1, [P("owner", A(manager1)), P("newOwner", A(positionBuyer)), P("indexes", UA(["4100"])), P("lp", U("2699999973252734338940"))])
    handleTransferLP(e)
  }
  {
    const e = changetype<PositionRedeemPosition>(newMockEvent())
    place(e, manager1, 130, "1750091524", "0x866c28f2bf435d05b4b11aba3b0b79ffdbb1ed74c033a6d16e97f3d5f1eeb40c", 2, [P("lender", A(positionBuyer)), P("tokenId", U("1")), P("indexes", UA(["4100"]))])
    handleRedeemPosition(e)
  }
}

function block131(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("9000004559396019886600"), U("0"), U("9000000471741438574975"), U("1000000454183818562")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8700001134129218791684"), U("0"), U("8699999973252734338940"), U("1000000133434079083")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4200")], [U("802958838110392259"), U("3300000274302014900898"), U("1000000000000000000"), U("3300802931415251218597"), U("1000000091409538935")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("800000085574705527554"), U("0"), U("800000001901679963211"), U("1000000104591281707")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21800006053401959106736"), U("1000000516742949098"), U("1000000000000000000")]), T([U("32235891580365106"), U("32235891580365106"), U("43281594511222272"), U("587156086184581142")]), T([U("25532164422000"), U("3732158368597"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12800006233115671313425"), U("12800006233115671313425"), U("16000000118000000000000"), U("19917886316518870910929"), U("21800006053401959106736"), U("7000000043000000000000"), U("9000000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000002700315873348785"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000001859080146537814"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000800604474497752"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(positionOwner)], [U("299999972577140826338"), U("1750091536")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("299999972577140826338"), L(false), U("299999972577140826338"), U("299999999999999999999"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("800000085574705527553"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2700000333524744293931"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P1, 131, "1750091536", "0x45544fa511060fdb17c86f5f86735fa8830edbfe935f9fb8fdde972d6d7a055b", 0, [P("lender", A(positionOwner)), P("index", U("4200")), P("amount", U("300000000000000000000")), P("lpAwarded", U("299999972577140826338"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 131, "1750091536", "0x45544fa511060fdb17c86f5f86735fa8830edbfe935f9fb8fdde972d6d7a055b", 2, [P("oldRate", U("32536146076778222")), P("newRate", U("32235891580365106"))])
    handleUpdateInterestRate(e)
  }
}

function block132(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21800006204130585832001"), U("1000000529009276508"), U("1000000012266321071")]), T([U("32235683000118711"), U("32235891580365106"), U("43281594511222272"), U("587156089327137845")]), T([U("25532164422000"), U("3732158368597"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12800006390124657485576"), U("12800006233115671313425"), U("16000000118000000000000"), U("19917886316518870910929"), U("21800006204130585832001"), U("7000000043000000000000"), U("9000000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000002759194247497405"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000001906182842310201"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000824967937449680"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("800000094995241160125"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2700000344488302513690"), U("0")])
  {
    const e = changetype<IncreaseLPAllowance>(newMockEvent())
    place(e, P1, 132, "1750091548", "0x2431575fb4408bb23f06242c34c4aad7e47f34d652dbe963b8c170b36a17381d", 0, [P("owner", A(positionOwner)), P("spender", A(manager1)), P("indexes", UA(["4200"])), P("amounts", UA(["115792089237316195423570985008687907853269984665640564039457584007913129639935"]))])
    handleIncreaseLPAllowance(e)
  }
}

function block133(): void {
  {
    const e = changetype<PositionTransfer>(newMockEvent())
    place(e, manager1, 133, "1750091560", "0xba109c2e9b87a346b404cd9bcde997b669927c0825cc879a460038a8e78eb772", 0, [P("from", A("0x0000000000000000000000000000000000000000")), P("to", A(positionOwner)), P("tokenId", U("2"))])
    handleTransfer(e)
  }
  {
    const e = changetype<PositionMint>(newMockEvent())
    place(e, manager1, 133, "1750091560", "0xba109c2e9b87a346b404cd9bcde997b669927c0825cc879a460038a8e78eb772", 1, [P("lender", A(positionOwner)), P("pool", A(P1)), P("tokenId", U("2"))])
    handleMint(e)
  }
}

function block134(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21800006505587844861283"), U("1000000553541931782"), U("1000000036798963668")]), T([U("32235265843687721"), U("32235891580365106"), U("43281594511222272"), U("587156095612251238")]), T([U("25532164422000"), U("3732158368597"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12800006704142635641078"), U("12800006233115671313425"), U("16000000118000000000000"), U("19917886316518870910929"), U("21800006505587844861283"), U("7000000043000000000000"), U("9000000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000002876950997973843"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000002000388235598336"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000873694864255274"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(positionOwner)], [U("0"), U("1750091536")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("0"), L(false), U("0"), U("0"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(manager1)], [U("299999972577140826338"), U("1750091536")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(manager1)], [U("299999972577140826338"), L(false), U("299999972577140826338"), U("299999999999999999999"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("800000113836312773941"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2700000366415419358988"), U("0")])
  returns(manager1, "getPositionInfo", SIG_GET_POSITION_INFO, [U("2"), U("4200")], [U("299999972577140826338"), U("1750091536")])
  {
    const e = changetype<TransferLP>(newMockEvent())
    place(e, P1, 134, "1750091572", "0xe5382bd1023cddcdee4803c0acd60102378e41e672a0fc49eb5e24af5351a3fd", 0, [P("owner", A(positionOwner)), P("newOwner", A(manager1)), P("indexes", UA(["4200"])), P("lp", U("299999972577140826338"))])
    handleTransferLP(e)
  }
  {
    const e = changetype<PositionMemorializePosition>(newMockEvent())
    place(e, manager1, 134, "1750091572", "0xe5382bd1023cddcdee4803c0acd60102378e41e672a0fc49eb5e24af5351a3fd", 1, [P("lender", A(positionOwner)), P("tokenId", U("2")), P("indexes", UA(["4200"]))])
    handleMemorializePosition(e)
  }
}

function block135(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21800006656316477128436"), U("1000000565808259643"), U("1000000049065285191")]), T([U("32235057267503105"), U("32235891580365106"), U("43281594511222272"), U("587156098754807926")]), T([U("25532164422000"), U("3732158368597"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12800006861151627586029"), U("12800006233115671313425"), U("16000000118000000000000"), U("19917886316518870910929"), U("21800006656316477128436"), U("7000000043000000000000"), U("9000000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000002935829374287263"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000002047490933102563"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000898058328102981"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(positionOwner)], [U("299999972577140826338"), U("1750091536")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(positionOwner)], [U("299999972577140826338"), L(false), U("299999972577140826338"), U("299999999999999999999"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(manager1)], [U("0"), U("1750091536")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(manager1)], [U("0"), L(false), U("0"), U("0"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("800000123256848752881"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2700000377378977981847"), U("0")])
  returns(manager1, "getPositionInfo", SIG_GET_POSITION_INFO, [U("2"), U("4200")], [U("0"), U("0")])
  {
    const e = changetype<IncreaseLPAllowance>(newMockEvent())
    place(e, P1, 135, "1750091584", "0x91a165f4b9f59d522436915667f1ab46dcb9bfccb3616ccacc81ab32d496596f", 0, [P("owner", A(manager1)), P("spender", A(positionOwner)), P("indexes", UA(["4200"])), P("amounts", UA(["299999972577140826338"]))])
    handleIncreaseLPAllowance(e)
  }
  {
    const e = changetype<TransferLP>(newMockEvent())
    place(e, P1, 135, "1750091584", "0x91a165f4b9f59d522436915667f1ab46dcb9bfccb3616ccacc81ab32d496596f", 1, [P("owner", A(manager1)), P("newOwner", A(positionOwner)), P("indexes", UA(["4200"])), P("lp", U("299999972577140826338"))])
    handleTransferLP(e)
  }
  {
    const e = changetype<PositionRedeemPosition>(newMockEvent())
    place(e, manager1, 135, "1750091584", "0x91a165f4b9f59d522436915667f1ab46dcb9bfccb3616ccacc81ab32d496596f", 2, [P("lender", A(positionOwner)), P("tokenId", U("2")), P("indexes", UA(["4200"]))])
    handleRedeemPosition(e)
  }
}

function block136(): void {
  {
    const e = changetype<PositionTransfer>(newMockEvent())
    place(e, manager1, 136, "1750091596", "0x4bfe0a3d54e5485324c3100f54d2f01fa9789fa2dc755e91e5d276e14f2d66bd", 0, [P("from", A(positionOwner)), P("to", A("0x0000000000000000000000000000000000000000")), P("tokenId", U("2"))])
    handleTransfer(e)
  }
  {
    const e = changetype<PositionBurn>(newMockEvent())
    place(e, manager1, 136, "1750091596", "0x4bfe0a3d54e5485324c3100f54d2f01fa9789fa2dc755e91e5d276e14f2d66bd", 1, [P("lender", A(positionOwner)), P("tokenId", U("2"))])
    handleBurn(e)
  }
}

function block137(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21800006957773747241494"), U("1000000590340915819"), U("1000000073597928690")]), T([U("32234640119195596"), U("32235891580365106"), U("43281594511222272"), U("587156105039921289")]), T([U("25532164421999"), U("3732158368597"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12800007175169617287130"), U("12800006233115671313425"), U("16000000118000000000000"), U("19917886316518870910929"), U("21800006957773747241494"), U("7000000043000000000000"), U("9000000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000003053586129093302"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000002141696329854378"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000946785256700132"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("800000142097921059432"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2700000399306095633347"), U("0")])
  {
    const e = changetype<IncreaseLPAllowance>(newMockEvent())
    place(e, P1, 137, "1750091608", "0x82b6605ae458e4d57027f87d53210f191769999fdb2c040608823b657f2d4078", 0, [P("owner", A(positionOwner)), P("spender", A(manager1)), P("indexes", UA(["4200"])), P("amounts", UA(["115792089237316195423570985008687907853269984665640564039457584007913129639935"]))])
    handleIncreaseLPAllowance(e)
  }
}

function block138(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21800007108502385075110"), U("1000000602607244133"), U("1000000085864250665")]), T([U("32234431547072682"), U("32235891580365106"), U("43281594511222272"), U("587156108182477963")]), T([U("25532164422000"), U("3732158368597"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12800007332178615030481"), U("12800006233115671313425"), U("16000000118000000000000"), U("19917886316518870910929"), U("21800007108502385075110"), U("7000000043000000000000"), U("9000000075000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("5000000429396585515862"), U("5000003112464507581122"), U("7000000043000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000002188799029098125"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000000971148721447592"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("800000151518457386276"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2700000410269654661094"), U("0")])
  returns(manager1, "getPositionInfo", SIG_GET_POSITION_INFO, [U("3"), U("4200")], [U("0"), U("0")])
  {
    const e = changetype<PositionTransfer>(newMockEvent())
    place(e, manager1, 138, "1750091620", "0xb042f34330d377a2237cd2db93b13f502f29e92cdd30348c840ea6ac0f32df76", 0, [P("from", A("0x0000000000000000000000000000000000000000")), P("to", A(positionOwner)), P("tokenId", U("3"))])
    handleTransfer(e)
  }
  {
    const e = changetype<PositionMint>(newMockEvent())
    place(e, manager1, 138, "1750091620", "0xb042f34330d377a2237cd2db93b13f502f29e92cdd30348c840ea6ac0f32df76", 1, [P("lender", A(positionOwner)), P("pool", A(P1)), P("tokenId", U("3"))])
    handleMint(e)
  }
  {
    const e = changetype<TransferLP>(newMockEvent())
    place(e, P1, 138, "1750091620", "0xb042f34330d377a2237cd2db93b13f502f29e92cdd30348c840ea6ac0f32df76", 2, [P("owner", A(positionOwner)), P("newOwner", A(manager1)), P("indexes", UA(["4200"])), P("lp", U("299999972577140826338"))])
    handleTransferLP(e)
  }
  {
    const e = changetype<PositionMemorializePosition>(newMockEvent())
    place(e, manager1, 138, "1750091620", "0xb042f34330d377a2237cd2db93b13f502f29e92cdd30348c840ea6ac0f32df76", 3, [P("lender", A(positionOwner)), P("tokenId", U("3")), P("indexes", UA(["4200"]))])
    handleMemorializePosition(e)
  }
  {
    const e = changetype<IncreaseLPAllowance>(newMockEvent())
    place(e, P1, 138, "1750091620", "0xb042f34330d377a2237cd2db93b13f502f29e92cdd30348c840ea6ac0f32df76", 4, [P("owner", A(manager1)), P("spender", A(positionOwner)), P("indexes", UA(["4200"])), P("amounts", UA(["299999972577140826338"]))])
    handleIncreaseLPAllowance(e)
  }
  {
    const e = changetype<TransferLP>(newMockEvent())
    place(e, P1, 138, "1750091620", "0xb042f34330d377a2237cd2db93b13f502f29e92cdd30348c840ea6ac0f32df76", 5, [P("owner", A(manager1)), P("newOwner", A(positionOwner)), P("indexes", UA(["4200"])), P("lp", U("299999972577140826338"))])
    handleTransferLP(e)
  }
  {
    const e = changetype<PositionRedeemPosition>(newMockEvent())
    place(e, manager1, 138, "1750091620", "0xb042f34330d377a2237cd2db93b13f502f29e92cdd30348c840ea6ac0f32df76", 6, [P("lender", A(positionOwner)), P("tokenId", U("3")), P("indexes", UA(["4200"]))])
    handleRedeemPosition(e)
  }
  {
    const e = changetype<PositionTransfer>(newMockEvent())
    place(e, manager1, 138, "1750091620", "0xb042f34330d377a2237cd2db93b13f502f29e92cdd30348c840ea6ac0f32df76", 7, [P("from", A(positionOwner)), P("to", A("0x0000000000000000000000000000000000000000")), P("tokenId", U("3"))])
    handleTransfer(e)
  }
  {
    const e = changetype<PositionBurn>(newMockEvent())
    place(e, manager1, 138, "1750091620", "0xb042f34330d377a2237cd2db93b13f502f29e92cdd30348c840ea6ac0f32df76", 8, [P("lender", A(positionOwner)), P("tokenId", U("3"))])
    handleBurn(e)
  }
}

function block139(): void {
  returns(multicall2, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P3)], [T([U("1950004058175240691680"), U("1000042272658757205"), U("1000000341437340527")]), T([U("12802453675561080"), U("12818531110315932"), U("43716885341126872"), U("51284112382543901")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall2, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P3)], [T([U("100004227265875720500"), U("100004193120709979800"), U("1850000000000000000000"), U("210000001000000000001"), U("1950004058175240691680"), U("0"), U("1850000000000000000000")])])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(lenderA)], [U("1229999281181373667418"), L(false), U("1229999281181373667418"), U("1230002842212635717886"), U("0")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(lenderB)], [U("400000000000000000000"), L(false), U("400000000000000000000"), U("400001158059623784565"), U("0")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(keeper)], [U("10000000000000000000"), L(false), U("10000000000000000000"), U("10000028951490594614"), U("0")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(delegate)], [U("10000000000000000000"), L(false), U("10000000000000000000"), U("10000028951490594614"), U("0")])
  {
    const e = changetype<IncreaseLPAllowance>(newMockEvent())
    place(e, P3, 139, "1750091632", "0xa447ed212107c86c4ce858c5ec17609309a5541549cc88143e862d79d2485b72", 0, [P("owner", A(lenderA)), P("spender", A(manager2)), P("indexes", UA(["4156"])), P("amounts", UA(["115792089237316195423570985008687907853269984665640564039457584007913129639935"]))])
    handleIncreaseLPAllowance(e)
  }
}

function block140(): void {
  {
    const e = changetype<PositionTransfer>(newMockEvent())
    place(e, manager2, 140, "1750091644", "0x41ccdaa9298b54fbe1829dbc3d58152fe5fef71de212d3e1fd9e9dbdedad9ed5", 0, [P("from", A("0x0000000000000000000000000000000000000000")), P("to", A(lenderA)), P("tokenId", U("2"))])
    handleTransfer(e)
  }
  {
    const e = changetype<PositionMint>(newMockEvent())
    place(e, manager2, 140, "1750091644", "0x41ccdaa9298b54fbe1829dbc3d58152fe5fef71de212d3e1fd9e9dbdedad9ed5", 1, [P("lender", A(lenderA)), P("pool", A(P3)), P("tokenId", U("2"))])
    handleMint(e)
  }
}

function block141(): void {
  returns(multicall2, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P3)], [T([U("1950004059111793973664"), U("1000042282414520559"), U("1000000351192694827")]), T([U("12801994616712173"), U("12818531110315932"), U("43716885341126872"), U("51284112858207543")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall2, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P3)], [T([U("100004228241452055900"), U("100004193120709979800"), U("1850000000000000000000"), U("210000001000000000001"), U("1950004059111793973664"), U("0"), U("1850000000000000000000")])])
  returns(P3, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(lenderA)], [U("0"), U("1750090792")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(lenderA)], [U("0"), L(false), U("0"), U("0"), U("0")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(lenderB)], [U("400000000000000000000"), L(false), U("400000000000000000000"), U("400001158286667103351"), U("0")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(keeper)], [U("10000000000000000000"), L(false), U("10000000000000000000"), U("10000028957166677583"), U("0")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(delegate)], [U("10000000000000000000"), L(false), U("10000000000000000000"), U("10000028957166677583"), U("0")])
  returns(P3, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(manager2)], [U("1229999281181373667418"), U("1750090792")])
  returns(info2, "lenderPosition", SIG_LENDER_POSITION, [A(P3), U("4156"), A(manager2)], [U("1229999281181373667418"), L(false), U("1229999281181373667418"), U("1230002842910793515145"), U("0")])
  returns(manager2, "getPositionInfo", SIG_GET_POSITION_INFO, [U("2"), U("4156")], [U("1229999281181373667418"), U("1750090792")])
  {
    const e = changetype<TransferLP>(newMockEvent())
    place(e, P3, 141, "1750091656", "0x8a19fb08edeeedc9b28955829722fae8300f30b3879d2a2869369951e3a2949e", 0, [P("owner", A(lenderA)), P("newOwner", A(manager2)), P("indexes", UA(["4156"])), P("lp", U("1229999281181373667418"))])
    handleTransferLP(e)
  }
  {
    const e = changetype<PositionMemorializePosition>(newMockEvent())
    place(e, manager2, 141, "1750091656", "0x8a19fb08edeeedc9b28955829722fae8300f30b3879d2a2869369951e3a2949e", 1, [P("lender", A(lenderA)), P("tokenId", U("2")), P("indexes", UA(["4156"]))])
    handleMemorializePosition(e)
  }
}

function block144(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P2)], [T([U("5000000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("432496334783440432"), U("432496334783440432"), U("1729985339133761729"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(P2, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(other)], [U("0"), U("1750091692")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P2), U("4156"), A(other)], [U("0"), L(false), U("0"), U("0"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P2, 144, "1750091692", "0x24de207a87f231d9856aabde1a911dc6d37708cb569bc8b28049f2e00fdb4010", 0, [P("lender", A(other)), P("index", U("4156")), P("amount", U("500000000000000000000")), P("lpAwarded", U("500000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P2, 144, "1750091692", "0x24de207a87f231d9856aabde1a911dc6d37708cb569bc8b28049f2e00fdb4010", 2, [P("oldRate", U("434368271234130408")), P("newRate", U("432496334783440432"))])
    handleUpdateInterestRate(e)
  }
  {
    const e = changetype<RemoveQuoteToken>(newMockEvent())
    place(e, P2, 144, "1750091692", "0x24de207a87f231d9856aabde1a911dc6d37708cb569bc8b28049f2e00fdb4010", 3, [P("lender", A(other)), P("index", U("4156")), P("amount", U("500000000000000000000")), P("lpRedeemed", U("500000000000000000000"))])
    handleRemoveQuoteToken(e)
  }
}

function block149(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P2)], [T([U("5000000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("432455193633908234"), U("432455193633908234"), U("1729820774535632937"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(P2, "loanDetails", SIG_LOAN_DETAILS, [F(oneBlockLoan)], [A("0x0000000000000000000000000000000000000000"), U("0"), U("0"), U("0"), U("0"), U("0"), U("0")])
  {
    const e = changetype<DrawDebt>(newMockEvent())
    place(e, P2, 149, "1750091752", "0x4b7cb237cee9132a6eaac8e80c73bb717b2b44863fb847ce12089ecdeed1c8bc", 0, [P("borrower", A(borrowerB)), P("loanId", F(oneBlockLoan)), P("bucketIndex", U("4156")), P("amountBorrowed", U("100000000000000000000")), P("collateralPledged", U("157500001010000000000"))])
    handleDrawDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P2, 149, "1750091752", "0x4b7cb237cee9132a6eaac8e80c73bb717b2b44863fb847ce12089ecdeed1c8bc", 3, [P("oldRate", U("432496334783440432")), P("newRate", U("461609476350800926"))])
    handleUpdateInterestRate(e)
  }
  {
    const e = changetype<LoanClosed>(newMockEvent())
    place(e, P2, 149, "1750091752", "0x4b7cb237cee9132a6eaac8e80c73bb717b2b44863fb847ce12089ecdeed1c8bc", 4, [P("borrower", A(borrowerB)), P("loanId", F(oneBlockLoan)), P("deleted", L(true))])
    handleLoanClosed(e)
  }
  {
    const e = changetype<RepayDebt>(newMockEvent())
    place(e, P2, 149, "1750091752", "0x4b7cb237cee9132a6eaac8e80c73bb717b2b44863fb847ce12089ecdeed1c8bc", 5, [P("borrower", A(borrowerB)), P("loanId", F(oneBlockLoan)), P("bucketIndex", U("4156")), P("quoteRepaid", U("100000000000000000000")), P("collateralPulled", U("157500001010000000000"))])
    handleRepayDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P2, 149, "1750091752", "0x4b7cb237cee9132a6eaac8e80c73bb717b2b44863fb847ce12089ecdeed1c8bc", 8, [P("oldRate", U("461609476350800926")), P("newRate", U("432455193633908234"))])
    handleUpdateInterestRate(e)
  }
}

function block150(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("8900006576036570813892"), U("0"), U("8900000542533555166079"), U("1000000677921645827")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4156")], [U("8900000168274868784876")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8700001805342695196437"), U("0"), U("8699999973252734338940"), U("1000000210585053620")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4200")], [U("802958838110392259"), U("3500000274302014900898"), U("1500000000000000000"), U("3501204392515701253718"), U("1000000091409538935")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("800000264564902317806"), U("0"), U("800000001901679963211"), U("1000000328329027163")])
  returns(P1, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("12699999693786383181033")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("21900008920246183229034"), U("1000000749803195632"), U("1000000000000000000")]), T([U("31967629217512998"), U("31967629217512998"), U("43276270934172913"), U("579908860427257500")]), T([U("28531374955710"), U("6631366035464"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("12700009216286738107485"), U("12700009216286738107485"), U("16300000118000000000000"), U("19918386316518870910929"), U("21900008920246183229034"), U("7100000040000000000000"), U("9200000078000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("4900000500188702106966"), U("4900003822005105743759"), U("7100000040000000000000")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4000002754031465070132"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6000001263510321717290"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(lenderB)], [U("2192999981718093884225"), U("1750091764")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(lenderB)], [U("2192999981718093884225"), L(false), U("2192999981718093884225"), U("2193000182179211096607"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(other)], [U("1007401479382356150896"), U("1750091764")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4200"), A(other)], [U("1007401479382356150896"), L(false), U("1007401479382356150896"), U("1007401571468460903245"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("800000264564902317805"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2700000541832373479146"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(roomyLoan)], [A(borrowerA), U("5900000074980263342759"), U("9450150001000000000001"), U("655545158338622282"), U("4156"), U("1752682996"), U("1000000000000000000")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P1, 150, "1750091764", "0x4e9ce5feee8d6a2e6026b8c98ab64ddf741b435a82373b8f69f3f847d52c0bf3", 0, [P("lender", A(lenderB)), P("index", U("4200")), P("amount", U("200000000000000000000")), P("lpAwarded", U("199999981718093884225"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 150, "1750091764", "0x4e9ce5feee8d6a2e6026b8c98ab64ddf741b435a82373b8f69f3f847d52c0bf3", 2, [P("oldRate", U("32235891580365106")), P("newRate", U("32037266492885347"))])
    handleUpdateInterestRate(e)
  }
  {
    const e = changetype<AddCollateral>(newMockEvent())
    place(e, P1, 150, "1750091764", "0x8126ebcbce2e35a7a4d833e90b8db13088369beb3fc66669d222385aaf525863", 3, [P("actor", A(other)), P("index", U("4200")), P("amount", U("500000000000000000")), P("lpAwarded", U("401479382356150896"))])
    handleAddCollateral(e)
  }
  {
    const e = changetype<ExitQueueFunded>(newMockEvent())
    place(e, P1, 150, "1750091764", "0xecfd0a3d4570210425dbf302ec2875956232ca29075b56b4b8dbb5ff84e6d05a", 5, [P("index", U("4156")), P("lp", U("99999929207883408896")), P("quote", U("99999997000000000000")), P("collateral", U("0")), P("queueHead", U("7099999499811297893034"))])
    handleExitQueueFunded(e)
  }
  {
    const e = changetype<RepayDebt>(newMockEvent())
    place(e, P1, 150, "1750091764", "0xecfd0a3d4570210425dbf302ec2875956232ca29075b56b4b8dbb5ff84e6d05a", 6, [P("borrower", A(borrowerA)), P("loanId", F(roomyLoan)), P("bucketIndex", U("4156")), P("quoteRepaid", U("100000000000000000000")), P("collateralPulled", U("0"))])
    handleRepayDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 150, "1750091764", "0xecfd0a3d4570210425dbf302ec2875956232ca29075b56b4b8dbb5ff84e6d05a", 8, [P("oldRate", U("32037266492885347")), P("newRate", U("31967629217512998"))])
    handleUpdateInterestRate(e)
  }
}

function block151(): void {
  returns(P2, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4156")], [U("300000000000000000000")])
  returns(P2, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("300000000000000000000")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P2)], [T([U("5000000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("519898258369441167"), U("519898258369441167"), U("1729754953079636033"), U("60000000000000000")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P2)], [T([U("300000000000000000000"), U("300000000000000000000"), U("4700000000000000000000"), U("441000001010000000000"), U("5000000000000000000000"), U("0"), U("4700000000000000000000")])])
  returns(P2, "loanDetails", SIG_LOAN_DETAILS, [F(eightDecimalsLoan)], [A(borrowerB), U("300000000000000000000"), U("441000001010000000000"), U("714285712649821838"), U("4156"), U("1752683776"), U("1000000000000000000")])
  {
    const e = changetype<DrawDebt>(newMockEvent())
    place(e, P2, 151, "1750091776", "0xe690570acb7d1b266f5e77ed96227ad235aeb9edd48ab8b6641a4cd29636fad0", 0, [P("borrower", A(borrowerB)), P("loanId", F(eightDecimalsLoan)), P("bucketIndex", U("4156")), P("amountBorrowed", U("300000000000000000000")), P("collateralPledged", U("441000001010000000000"))])
    handleDrawDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P2, 151, "1750091776", "0xe690570acb7d1b266f5e77ed96227ad235aeb9edd48ab8b6641a4cd29636fad0", 3, [P("oldRate", U("432455193633908234")), P("newRate", U("519898258369441167"))])
    handleUpdateInterestRate(e)
  }
}

function block155(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("5915403599403537524751"), U("0"), U("5900000322738563297260"), U("1002610724715659777")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4156")], [U("5900000074980263342759")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8707831945661887102423"), U("0"), U("8699999973252734338940"), U("1000900226716463376")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802088301241600843398"), U("0"), U("800000001901679963211"), U("1002610374168695980")])
  returns(P1, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("9699999600491777738916")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("18925324120609040371471"), U("1002719548661289830"), U("1000000000000000000")]), T([U("6754449400783715"), U("6754449400783715"), U("9888067176493163"), U("513934617945491763")]), T([U("28531374955711"), U("9606050835102"), U("0"), U("0"), U("0")]), T([U("75530313504703588132"), U("75530313504703588132"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("9726379221419807038892"), U("9726379221419807038892"), U("16300000118000000000000"), U("19843182348030566057143"), U("18925324120609040371471"), U("7100000040000000000000"), U("9200000078000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("1900000280393710238147"), U("1904960658085494603653"), U("10107832434515795417108")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4010442941318042921095"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005401360298780252843"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802088301241600843395"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2702430585363106849578"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(eightDecimalsLoan)], [A(borrowerB), U("0"), U("1041433324491196140975"), U("0"), U("4156"), U("1752683008"), U("1000000006942539901")])
  {
    const e = changetype<LoanClosed>(newMockEvent())
    place(e, P1, 155, "1752770212", "0xec6d1b849b29ff964b3c2194d818130f34f4a4dc7fd52d3326303597da8c67cf", 0, [P("borrower", A(borrowerB)), P("loanId", F(eightDecimalsLoan)), P("deleted", L(false))])
    handleLoanClosed(e)
  }
  {
    const e = changetype<ExitQueueFunded>(newMockEvent())
    place(e, P1, 155, "1752770212", "0xec6d1b849b29ff964b3c2194d818130f34f4a4dc7fd52d3326303597da8c67cf", 1, [P("index", U("4156")), P("lp", U("3000000219794991868819")), P("quote", U("0")), P("collateral", U("3007832394515795417108")), P("queueHead", U("10099999719606289761853"))])
    handleExitQueueFunded(e)
  }
  {
    const e = changetype<LoanCalled>(newMockEvent())
    place(e, P1, 155, "1752770212", "0xec6d1b849b29ff964b3c2194d818130f34f4a4dc7fd52d3326303597da8c67cf", 2, [P("loanId", F(eightDecimalsLoan)), P("caller", A(keeper)), P("debt", U("3008158739532194151453")), P("lenderCollateral", U("3007832394515795417108")), P("callerCollateral", U("75203968488304853786")), P("surplusCollateral", U("75530313504703588132"))])
    handleLoanCalled(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 155, "1752770212", "0xec6d1b849b29ff964b3c2194d818130f34f4a4dc7fd52d3326303597da8c67cf", 4, [P("oldRate", U("31967629217512998")), P("newRate", U("6754449400783715"))])
    handleUpdateInterestRate(e)
  }
}

function block156(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4156")], [U("1000000000000000000"), U("609972609067"), U("4010442950604425745219"), U("4000000042344853059113"), U("1002610727189748609")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4156")], [U("0")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8707831953084153538730"), U("0"), U("8699999973252734338940"), U("1000900227569597452")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802088303220871189965"), U("0"), U("800000001901679963211"), U("1002610376642783908")])
  returns(P1, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("3799999525511514396157")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("13009920531217012238660"), U("1002719551238465805"), U("1000000000000000000")]), T([U("4912433664455009"), U("4912433664455009"), U("9887987683718578"), U("292879100205453081")]), T([U("28531374955712"), U("15521454424494"), U("0"), U("0"), U("0")]), T([U("224073263292416131341"), U("224073263292416131341"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("3810333818927288706496"), U("3810333818927288706496"), U("16300000118000000000000"), U("19695281212343287950636"), U("13009920531217012238660"), U("7100000040000000000000"), U("9200000078000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("12000000000000000000000"), L(true), U("0"), U("0"), U("12012793097302059495481")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderB)], [U("4000000042344853059113"), L(false), U("4000000042344853059113"), U("4010442951214398354283"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005401365417584707412"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802088303220871189962"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2702430587666568831316"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(roomyLoan)], [A(borrowerA), U("0"), U("3238302302134319526693"), U("0"), U("4156"), U("1752682996"), U("1000000000000000000")])
  {
    const e = changetype<LoanClosed>(newMockEvent())
    place(e, P1, 156, "1752770224", "0xc2b7e4621264c27449080ce330c8188ad9b30a1ebefb3e30469bbfb198409e40", 0, [P("borrower", A(borrowerA)), P("loanId", F(roomyLoan)), P("deleted", L(false))])
    handleLoanClosed(e)
  }
  {
    const e = changetype<ExitQueueFunded>(newMockEvent())
    place(e, P1, 156, "1752770224", "0xc2b7e4621264c27449080ce330c8188ad9b30a1ebefb3e30469bbfb198409e40", 1, [P("index", U("4156")), P("lp", U("1900000280393710238147")), P("quote", U("0")), P("collateral", U("1904960662786264078373")), P("queueHead", U("12000000000000000000000"))])
    handleExitQueueFunded(e)
  }
  {
    const e = changetype<LoanCalled>(newMockEvent())
    place(e, P1, 156, "1752770224", "0xc2b7e4621264c27449080ce330c8188ad9b30a1ebefb3e30469bbfb198409e40", 2, [P("loanId", F(roomyLoan)), P("caller", A(keeper)), P("debt", U("5916045427491124260293")), P("lenderCollateral", U("5915403613390689823592")), P("callerCollateral", U("147901135687278106507")), P("surplusCollateral", U("148542949787712543209"))])
    handleLoanCalled(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 156, "1752770224", "0xc2b7e4621264c27449080ce330c8188ad9b30a1ebefb3e30469bbfb198409e40", 4, [P("oldRate", U("6754449400783715")), P("newRate", U("4912433664455009"))])
    handleUpdateInterestRate(e)
  }
}

function block157(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8707831958482282889841"), U("0"), U("8699999973252734338940"), U("1000900228190072092")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802088304660371838895"), U("0"), U("800000001901679963211"), U("1002610378442159715")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("13009920538054642238701"), U("1002719553112816368"), U("1000000000000000000")]), T([U("4912370961483289"), U("4912370961483289"), U("9887861465497879"), U("292879100598993711")]), T([U("28531374955711"), U("15521454417656"), U("0"), U("0"), U("0")]), T([U("224073263292416131341"), U("224073263292416131341"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("3810333826049819956538"), U("3810333826049819956538"), U("16300000118000000000000"), U("16456978910208968423943"), U("13009920538054642238701"), U("7100000040000000000000"), U("9200000078000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005401369140432547210"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802088304660371838892"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2702430589341850342629"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(roomyLoan)], [A("0x0000000000000000000000000000000000000000"), U("0"), U("0"), U("0"), U("0"), U("0"), U("0")])
  {
    const e = changetype<LoanClosed>(newMockEvent())
    place(e, P1, 157, "1752770236", "0x1324c829c190e0002cc0176a2dd0b2b295c082f3df54e8757ed147a78af110ec", 0, [P("borrower", A(borrowerA)), P("loanId", F(roomyLoan)), P("deleted", L(true))])
    handleLoanClosed(e)
  }
  {
    const e = changetype<RepayDebt>(newMockEvent())
    place(e, P1, 157, "1752770236", "0x1324c829c190e0002cc0176a2dd0b2b295c082f3df54e8757ed147a78af110ec", 1, [P("borrower", A(borrowerA)), P("loanId", F(roomyLoan)), P("bucketIndex", U("4156")), P("quoteRepaid", U("0")), P("collateralPulled", U("3238302302134319526693"))])
    handleRepayDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 157, "1752770236", "0x1324c829c190e0002cc0176a2dd0b2b295c082f3df54e8757ed147a78af110ec", 3, [P("oldRate", U("4912433664455009")), P("newRate", U("4912370961483289"))])
    handleUpdateInterestRate(e)
  }
}

function block158(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8707831963880343354236"), U("0"), U("8699999973252734338940"), U("1000900228810538814")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802088306099854118039"), U("0"), U("800000001901679963211"), U("1002610380241512559")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("13009920544892184982240"), U("1002719554987143012"), U("1000000000000000000")]), T([U("4912308259311919"), U("4912308259311919"), U("9887735248888414"), U("292879100992529319")]), T([U("28531374955712"), U("15521454410819"), U("0"), U("0"), U("0")]), T([U("224073263292416131341"), U("224073263292416131341"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("3810333833172260314392"), U("3810333833172260314392"), U("16300000118000000000000"), U("11544185852906908928462"), U("13009920544892184982240"), U("7100000040000000000000"), U("9200000078000000000000")])])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(lenderA)], [U("7087207250027630525120"), U("1750088836")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("7087207250027630525120"), L(true), U("0"), U("0"), U("7100000039999999999999")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005401372863232878928"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802088306099854118036"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2702430591017110475306"), U("0")])
  {
    const e = changetype<RemoveCollateral>(newMockEvent())
    place(e, P1, 158, "1752770248", "0x474d9f9a6b51a3360019ad89215f0093797c26091b77725a6e64a099a446821e", 0, [P("claimer", A(lenderA)), P("index", U("4156")), P("amount", U("4912793057302059495481")), P("lpRedeemed", U("4912792749972369474880"))])
    handleRemoveCollateral(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 158, "1752770248", "0x474d9f9a6b51a3360019ad89215f0093797c26091b77725a6e64a099a446821e", 2, [P("oldRate", U("4912370961483289")), P("newRate", U("4912308259311919"))])
    handleUpdateInterestRate(e)
  }
}

function block159(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8707831969278334923274"), U("0"), U("8699999973252734338940"), U("1000900229430997617")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802088307539318025095"), U("0"), U("800000001901679963211"), U("1002610382040842439")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("13009920551729640458334"), U("1002719556861445734"), U("1000000000000000000")]), T([U("4912245557940888"), U("4912245557940888"), U("9887609033890163"), U("292879101386059903")]), T([U("28531374955712"), U("15521454403981"), U("0"), U("0"), U("0")]), T([U("224073263292416131341"), U("224073263292416131341"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("3810333840294609768657"), U("3810333840294609768657"), U("9200000079000000000000"), U("11544185852906908928462"), U("13009920551729640458334"), U("1000000000000"), U("9200000078000000000000")])])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(lenderA)], [U("0"), U("1750088836")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4156"), A(lenderA)], [U("0"), L(false), U("0"), U("0"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005401376585985696606"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802088307539318025092"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2702430592692349226666"), U("0")])
  {
    const e = changetype<RemoveQuoteToken>(newMockEvent())
    place(e, P1, 159, "1752770260", "0x50ff59c4cf58812baf36e8cc6973ed8a5ada7dfd0fc5a45f292933344d9e2df9", 0, [P("lender", A(lenderA)), P("index", U("4156")), P("amount", U("7100000039000000000000")), P("lpRedeemed", U("7087207250027630525120"))])
    handleRemoveQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 159, "1752770260", "0x50ff59c4cf58812baf36e8cc6973ed8a5ada7dfd0fc5a45f292933344d9e2df9", 2, [P("oldRate", U("4912308259311919")), P("newRate", U("4912245557940888"))])
    handleUpdateInterestRate(e)
  }
}

function block160(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("8707831974676257602717"), U("0"), U("8699999973252734338940"), U("1000900230051448501")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4100")], [U("999999899891170512487")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802088308978763561599"), U("0"), U("800000001901679963211"), U("1002610383840149355")])
  returns(P1, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("1799999575637297047859")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("13009920558567008674279"), U("1002719558735724536"), U("1000000000000000000")]), T([U("3627807912215609"), U("3627807912215609"), U("9887482820503104"), U("138732190721872012")]), T([U("217578676786386576"), U("217565666865828009"), U("0"), U("0"), U("0")]), T([U("224073263292416131341"), U("224073263292416131341"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1804894780207521916730"), U("1804894780207521916730"), U("11205439147000000000000"), U("11544185852906908928462"), U("13009920558567008674279"), U("1000000000000"), U("11205439146000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005401380308691004219"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802088308978763561596"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2702430594367566598496"), U("0")])
  returns(P1, "loanDetails", SIG_LOAN_DETAILS, [F(improvedToLoan)], [A(borrowerB), U("0"), U("3138392506810547864790"), U("0"), U("4100"), U("1752683212"), U("1000000191733096323")])
  {
    const e = changetype<LoanClosed>(newMockEvent())
    place(e, P1, 160, "1752770272", "0xf692103aee3a90297e55454d4e0f5252dce8ef2343d9710b27b2dcd1176c1d9b", 0, [P("borrower", A(borrowerB)), P("loanId", F(improvedToLoan)), P("deleted", L(false))])
    handleLoanClosed(e)
  }
  {
    const e = changetype<RepayDebt>(newMockEvent())
    place(e, P1, 160, "1752770272", "0xf692103aee3a90297e55454d4e0f5252dce8ef2343d9710b27b2dcd1176c1d9b", 1, [P("borrower", A(borrowerB)), P("loanId", F(improvedToLoan)), P("bucketIndex", U("4100")), P("quoteRepaid", U("2005439067209346410203")), P("collateralPulled", U("0"))])
    handleRepayDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 160, "1752770272", "0xf692103aee3a90297e55454d4e0f5252dce8ef2343d9710b27b2dcd1176c1d9b", 3, [P("oldRate", U("4912245557940888")), P("newRate", U("3627807912215609"))])
    handleUpdateInterestRate(e)
  }
}

function block161(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("13009920560958903310181"), U("1002719560119923147"), U("1000000001380444411")]), T([U("3627749650951556"), U("3627807912215609"), U("9887482820503104"), U("138732190887877955")]), T([U("13009920558567"), U("0"), U("217565666865828009"), U("4596313445984547397856747681"), U("259200")]), T([U("0"), U("0"), U("224073263292416131341"), U("4462826065486437206400122"), U("259200")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1804894782699078829128"), U("1804894780207521916730"), U("11205439147000000000000"), U("11544185852906908928462"), U("13009920560958903310181"), U("1000000000000"), U("11205221580333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005401381225125857749"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802088310041827663965"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2702430594779962278499"), U("0")])
  {
    const e = changetype<KickQuoteSurplusAuction>(newMockEvent())
    place(e, P1, 161, "1752770284", "0x5f6f5211fc84cb8d5853ec5bfceb33949799d9c44472febd0511c2e536878943", 0, [P("kicker", A(keeper)), P("lot", U("217565666865828009")), P("rolledOver", U("0")), P("auctionPrice", U("4596313445984547397856747681"))])
    handleKickQuoteSurplusAuction(e)
  }
  {
    const e = changetype<KickCollateralSurplusAuction>(newMockEvent())
    place(e, P1, 161, "1752770284", "0x5f6f5211fc84cb8d5853ec5bfceb33949799d9c44472febd0511c2e536878943", 1, [P("kicker", A(keeper)), P("lot", U("224073263292416131341")), P("rolledOver", U("0")), P("auctionPrice", U("4462826065486437206400122"))])
    handleKickCollateralSurplusAuction(e)
  }
}

function block163(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("13009952136647733462484"), U("1002737833092304134"), U("1000018224793184087")]), T([U("2934708778458465"), U("3627807912215609"), U("9887482820503104"), U("138734382346981090")]), T([U("13009920558567"), U("0"), U("108783666865828009"), U("261270170425663"), U("100788")]), T([U("0"), U("0"), U("224073263292416131341"), U("253682291343"), U("100788")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1804927674041610237777"), U("1804894780207521916730"), U("11205330365000000000000"), U("11544185852906908928462"), U("13009952136647733462484"), U("1000000000000"), U("11205221580333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005413479191873143496"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802102343678928183190"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2702436038864944625830"), U("0")])
  {
    const e = changetype<TakeQuoteSurplus>(newMockEvent())
    place(e, P1, 163, "1752928696", "0xd584d8101b5b9ce7154cd2d0085086bce0b45bda7f515425f0c944fac889cb6b", 0, [P("taker", A(keeper)), P("amount", U("108782000000000000")), P("ajnaBurned", U("28421491679245")), P("lotRemaining", U("108783666865828009")), P("auctionPrice", U("261270170425663"))])
    handleTakeQuoteSurplus(e)
  }
}

function block164(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("13009952139039671690632"), U("1002737834476527972"), U("1000018226173653657")]), T([U("2934661648386860"), U("3627807912215609"), U("9887482820503104"), U("138734382512989253")]), T([U("13009920558568"), U("0"), U("108783666865828009"), U("261270170425663"), U("100776")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1804927676533212558765"), U("1804894780207521916730"), U("11205330365000000000000"), U("11320112589614492797121"), U("13009952139039671690632"), U("1000000000000"), U("11205221580333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005413480108324699038"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802102344742011659888"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2702436039277347821739"), U("0")])
  {
    const e = changetype<TakeCollateralSurplus>(newMockEvent())
    place(e, P1, 164, "1752928708", "0x87f96b0b555ed043dbd9606525753a17a1795b59583d1d279a9e36f7780b2204", 0, [P("taker", A(keeper)), P("amount", U("224073263292416131341")), P("ajnaBurned", U("56843418860724")), P("lotRemaining", U("0")), P("auctionPrice", U("253682291343"))])
    handleTakeCollateralSurplus(e)
  }
}

function block166(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("13010055476244474170033"), U("1002797636113776213"), U("1000077865617930222")]), T([U("1466392137943530"), U("3627807912215609"), U("9887482820503104"), U("138741554388508210")]), T([U("13009920558568"), U("0"), U("108783666865828009"), U("9192556463769359816891026218"), U("259200")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805035319454881808141"), U("1804894780207521916730"), U("11205330365000000000000"), U("11320112589614492797121"), U("13010055476244474170033"), U("1000000000000"), U("11205221580333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005453072912592013662"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802148272380803032960"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2702453856039091613444"), U("0")])
  {
    const e = changetype<KickQuoteSurplusAuction>(newMockEvent())
    place(e, P1, 166, "1753447120", "0xac16a884271cba66decbb2dd757a8084eb3dc02720ca0e160695e5a9c9cbebed", 0, [P("kicker", A(other)), P("lot", U("108783666865828009")), P("rolledOver", U("108783666865828009")), P("auctionPrice", U("9192556463769359816891026218"))])
    handleKickQuoteSurplusAuction(e)
  }
}

function block168(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("13010088489667199813192"), U("1002816741108283616"), U("1000096918796200218")]), T([U("1174885247530584"), U("3627807912215609"), U("9887482820503104"), U("138743845583410145")]), T([U("13009920558568"), U("0"), U("666865828009"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805069708436887686432"), U("1804894780207521916730"), U("11205221582000000000000"), U("11320112589614492797121"), U("13010088489667199813192"), U("1000000000000"), U("11205221580333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005465721735314371105"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802162945010637644730"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(false), U("2699999973252734338940"), U("2702459548009260287389"), U("0")])
  {
    const e = changetype<TakeQuoteSurplus>(newMockEvent())
    place(e, P1, 168, "1753612732", "0x5161f5535c299d76ff1943819388f98f4e23819e40308ddba155fa2340e958af", 0, [P("taker", A(keeper)), P("amount", U("108783000000000000")), P("ajnaBurned", U("14210767599796")), P("lotRemaining", U("666865828009")), P("auctionPrice", U("130634084367917"))])
    handleTakeQuoteSurplus(e)
  }
}

function block169(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("6005465723073533981775"), U("0"), U("6000000000000000000000"), U("1000910953845588997")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802162946073804778869"), U("0"), U("800000001901679963211"), U("1002703680208729102")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("10307628944059326270607"), U("1002816742492616383"), U("1000000000000000000")]), T([U("1273019411873335"), U("1273019411873335"), U("3201977745244768"), U("175119779798536069")]), T([U("13009920558569"), U("2702291614509"), U("666865828009"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805069710928686079573"), U("1805069710928686079573"), U("11205221582000000000000"), U("11320112589614492797121"), U("10307628944059326270607"), U("2702459549000000000000"), U("8502762032333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005465723073533981774"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802162946073804778866"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(positionBuyer)], [U("2699999973252734338940"), L(true), U("0"), U("0"), U("2702459548000000000000")])
  {
    const e = changetype<ExitQueueFunded>(newMockEvent())
    place(e, P1, 169, "1753612744", "0x4fe1e27ce17a70c293c09c6e77051439cbae49ad9936c56d72f665c4c66ec3f1", 0, [P("index", U("4100")), P("lp", U("2699999972831422198201")), P("quote", U("2702459548000000000000")), P("collateral", U("0")), P("queueHead", U("2699999972831422198201"))])
    handleExitQueueFunded(e)
  }
  {
    const e = changetype<ExitQueueFunded>(newMockEvent())
    place(e, P1, 169, "1753612744", "0x4fe1e27ce17a70c293c09c6e77051439cbae49ad9936c56d72f665c4c66ec3f1", 1, [P("index", U("4100")), P("lp", U("421312140739")), P("quote", U("0")), P("collateral", U("0")), P("queueHead", U("2699999973252734338940"))])
    handleExitQueueFunded(e)
  }
  {
    const e = changetype<MarkForWithdrawal>(newMockEvent())
    place(e, P1, 169, "1753612744", "0x4fe1e27ce17a70c293c09c6e77051439cbae49ad9936c56d72f665c4c66ec3f1", 2, [P("lender", A(positionBuyer)), P("index", U("4100")), P("marker", A(positionBuyer)), P("lp", U("2699999973252734338940")), P("queueStart", U("0"))])
    handleMarkForWithdrawal(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 169, "1753612744", "0x4fe1e27ce17a70c293c09c6e77051439cbae49ad9936c56d72f665c4c66ec3f1", 3, [P("oldRate", U("3627807912215609")), P("newRate", U("1273019411873335"))])
    handleUpdateInterestRate(e)
  }
}

function block170(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("6005465723539873724531"), U("0"), U("6000000000000000000000"), U("1000910953923312288")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802162946446876459209"), U("0"), U("800000001901679963211"), U("1002703680675068701")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4251")], [U("622621528277570633"), U("3000000000000000000"), U("0"), U("3000000000000000000"), U("1000000000000000000")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4251")], [U("0")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("10310628944898737693702"), U("1002816742978386997"), U("1000000000000000000")]), T([U("1272862472928791"), U("1272862472928791"), U("3201928812124681"), U("175068826688418943")]), T([U("13009920558568"), U("2699291613668"), U("666865828009"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805069711803072978630"), U("1805069711803072978630"), U("11208221582000000000000"), U("11320112589614492797121"), U("10310628944898737693702"), U("2702459549000000000000"), U("8505762032333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005465723539873724530"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802162946446876459206"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4251"), A(lenderB)], [U("3000000000000000000"), U("1753612756")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4251"), A(lenderB)], [U("3000000000000000000"), L(false), U("3000000000000000000"), U("3000000000000000000"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P1, 170, "1753612756", "0xb72c07feb1fa78652da2c5e88d30f4f1d6fa78f2d38be16ad4facbfe56d3a6ac", 0, [P("lender", A(lenderB)), P("index", U("4251")), P("amount", U("3000000000000000000")), P("lpAwarded", U("3000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 170, "1753612756", "0xb72c07feb1fa78652da2c5e88d30f4f1d6fa78f2d38be16ad4facbfe56d3a6ac", 2, [P("oldRate", U("1273019411873335")), P("newRate", U("1272862472928791"))])
    handleUpdateInterestRate(e)
  }
}

function block171(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("6005465724006155976732"), U("0"), U("6000000000000000000000"), U("1000910954001025997")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802162946819902147119"), U("0"), U("800000001901679963211"), U("1002703681141350810")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4251")], [U("622621528277570633"), U("1499999500000000000"), U("0"), U("1499999500000000000"), U("1000000000000000000")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4252")], [U("619523908733901132"), U("1500000500000000000"), U("0"), U("1500000500000000000"), U("1000000000000000000")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4252")], [U("0")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("10310628945738045633814"), U("1002816743464097725"), U("1000000000000000000")]), T([U("1272843019651138"), U("1272843019651138"), U("3201879876264768"), U("175068826758961918")]), T([U("13009920558567"), U("2699291612829"), U("666865828009"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805069712677352082912"), U("1805069712677352082912"), U("11208221582000000000000"), U("11320112589614492797121"), U("10310628945738045633814"), U("2702459549000000000000"), U("8505762032333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005465724006155976731"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802162946819902147116"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4251"), A(lenderB)], [U("1499999500000000000"), U("1753612756")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4251"), A(lenderB)], [U("1499999500000000000"), L(false), U("1499999500000000000"), U("1499999500000000000"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4252"), A(lenderB)], [U("1500000500000000000"), U("1753612756")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4252"), A(lenderB)], [U("1500000500000000000"), L(false), U("1500000500000000000"), U("1500000500000000000"), U("0")])
  {
    const e = changetype<MoveQuoteToken>(newMockEvent())
    place(e, P1, 171, "1753612768", "0x09f84e6fe7ffcfa69b3fcf78d0ede68f1654072b617483de6cf8665d0c891eb7", 0, [P("lender", A(lenderB)), P("from", U("4251")), P("to", U("4252")), P("amount", U("1500000500000000000")), P("lpRedeemedFrom", U("1500000500000000000")), P("lpAwardedTo", U("1500000500000000000"))])
    handleMoveQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 171, "1753612768", "0x09f84e6fe7ffcfa69b3fcf78d0ede68f1654072b617483de6cf8665d0c891eb7", 1, [P("oldRate", U("1272862472928791")), P("newRate", U("1272843019651138"))])
    handleUpdateInterestRate(e)
  }
}

function block172(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("6005465724472431104773"), U("0"), U("6000000000000000000000"), U("1000910954078738518")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802162947192922135703"), U("0"), U("800000001901679963211"), U("1002703681607625795")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4252")], [U("619523908733901132"), U("1500000500000000000"), U("1000000000000000000"), U("2119524408733901132"), U("1000000000000000000")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("10310628946577340750440"), U("1002816743949801032"), U("1000000000000000000")]), T([U("1272823566670790"), U("1272823566670790"), U("3201830941152758"), U("175068826829503816")]), T([U("13009920558568"), U("2699291611990"), U("666865828009"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805069713551617829398"), U("1805069713551617829398"), U("11208221582000000000000"), U("11321112589614492797121"), U("10310628946577340750440"), U("2702459549000000000000"), U("8505762032333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005465724472431104772"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802162947192922135700"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4252"), A(lenderA)], [U("619523908733901132"), U("1753612780")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4252"), A(lenderA)], [U("619523908733901132"), L(false), U("619523908733901132"), U("619523908733901132"), U("0")])
  {
    const e = changetype<AddCollateral>(newMockEvent())
    place(e, P1, 172, "1753612780", "0x0cd46341445369b117b3cd41e41200490bd684bccd409e4182e1c5d33cc23bfe", 0, [P("actor", A(lenderA)), P("index", U("4252")), P("amount", U("1000000000000000000")), P("lpAwarded", U("619523908733901132"))])
    handleAddCollateral(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 172, "1753612780", "0x0cd46341445369b117b3cd41e41200490bd684bccd409e4182e1c5d33cc23bfe", 2, [P("oldRate", U("1272843019651138")), P("newRate", U("1272823566670790"))])
    handleUpdateInterestRate(e)
  }
}

function block173(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("6005465724938699106736"), U("0"), U("6000000000000000000000"), U("1000910954156449852")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802162947565936423426"), U("0"), U("800000001901679963211"), U("1002703682073893653")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4252")], [U("619523908733901132"), U("880477500000000000"), U("999998533173799557"), U("1500000500000000000"), U("1000000000000000001")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("10310009424416623040125"), U("1002816744435496916"), U("1000000000000000000")]), T([U("1272832497766313"), U("1272832497766313"), U("3201782006788640"), U("175079346693032482")]), T([U("13009920558568"), U("2699911134150"), U("666865828009"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805069714425870214487"), U("1805069714425870214487"), U("11208221582000000000000"), U("11321112589614492797121"), U("10310009424416623040125"), U("2703079072000000000000"), U("8505142509333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005465724938699106735"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802162947565936423423"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4252"), A(lenderA)], [U("619523908733901132"), L(true), U("0"), U("0"), U("619523908733901131")])
  {
    const e = changetype<ExitQueueFunded>(newMockEvent())
    place(e, P1, 173, "1753612792", "0x6c616a5a5b7fdbe16a9d8e6120f83eeb470ee18485188c4355366402802aa29a", 0, [P("index", U("4252")), P("lp", U("619523000000000000")), P("quote", U("619523000000000000")), P("collateral", U("0")), P("queueHead", U("619523000000000000"))])
    handleExitQueueFunded(e)
  }
  {
    const e = changetype<ExitQueueFunded>(newMockEvent())
    place(e, P1, 173, "1753612792", "0x6c616a5a5b7fdbe16a9d8e6120f83eeb470ee18485188c4355366402802aa29a", 1, [P("index", U("4252")), P("lp", U("908733901132")), P("quote", U("0")), P("collateral", U("1466826200443")), P("queueHead", U("619523908733901132"))])
    handleExitQueueFunded(e)
  }
  {
    const e = changetype<MarkForWithdrawal>(newMockEvent())
    place(e, P1, 173, "1753612792", "0x6c616a5a5b7fdbe16a9d8e6120f83eeb470ee18485188c4355366402802aa29a", 2, [P("lender", A(lenderA)), P("index", U("4252")), P("marker", A(lenderA)), P("lp", U("619523908733901132")), P("queueStart", U("0"))])
    handleMarkForWithdrawal(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 173, "1753612792", "0x6c616a5a5b7fdbe16a9d8e6120f83eeb470ee18485188c4355366402802aa29a", 3, [P("oldRate", U("1272823566670790")), P("newRate", U("1272832497766313"))])
    handleUpdateInterestRate(e)
  }
}

function block174(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("6005465725404970380378"), U("0"), U("6000000000000000000000"), U("1000910954234161731")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802162947938953328492"), U("0"), U("800000001901679963211"), U("1002703682540164783")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4252")], [U("619523908733901132"), U("0"), U("0"), U("0"), U("1000000000000000000")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("10309128947755911218833"), U("1002816744921196208"), U("1000000000000000000")]), T([U("1272853390034890"), U("1272853390034890"), U("3201733073892427"), U("175094299862555884")]), T([U("13509920558568"), U("3200791610811"), U("666865828009"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805069715300128733974"), U("1805069715300128733974"), U("11208221582000000000000"), U("11321112589614492797121"), U("10309128947755911218833"), U("2703959549000000000000"), U("8504262032333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005465725404970380377"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802162947938953328489"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4252"), A(lenderB)], [U("1500000500000000000"), L(true), U("0"), U("0"), U("1500000000000000000")])
  {
    const e = changetype<ExitQueueFunded>(newMockEvent())
    place(e, P1, 174, "1753612804", "0x4e82d7519dcff9d4484cb72bf9ee0963cfdc4e8b677bb6d8f21b9d5348eaaf61", 0, [P("index", U("4252")), P("lp", U("880477000000000000")), P("quote", U("880477000000000000")), P("collateral", U("0")), P("queueHead", U("1500000908733901132"))])
    handleExitQueueFunded(e)
  }
  {
    const e = changetype<ExitQueueFunded>(newMockEvent())
    place(e, P1, 174, "1753612804", "0x4e82d7519dcff9d4484cb72bf9ee0963cfdc4e8b677bb6d8f21b9d5348eaaf61", 1, [P("index", U("4252")), P("lp", U("619523000000000001")), P("quote", U("0")), P("collateral", U("999998533173799557")), P("queueHead", U("2119523908733901133"))])
    handleExitQueueFunded(e)
  }
  {
    const e = changetype<ExitQueueFunded>(newMockEvent())
    place(e, P1, 174, "1753612804", "0x4e82d7519dcff9d4484cb72bf9ee0963cfdc4e8b677bb6d8f21b9d5348eaaf61", 2, [P("index", U("4252")), P("lp", U("499999999999")), P("quote", U("0")), P("collateral", U("0")), P("queueHead", U("2119524408733901132"))])
    handleExitQueueFunded(e)
  }
  {
    const e = changetype<ExitRemainderToSurplus>(newMockEvent())
    place(e, P1, 174, "1753612804", "0x4e82d7519dcff9d4484cb72bf9ee0963cfdc4e8b677bb6d8f21b9d5348eaaf61", 3, [P("index", U("4252")), P("quote", U("500000000000"))])
    handleLegacyExitRemainderToSurplus(e)
  }
  {
    const e = changetype<MarkForWithdrawal>(newMockEvent())
    place(e, P1, 174, "1753612804", "0x4e82d7519dcff9d4484cb72bf9ee0963cfdc4e8b677bb6d8f21b9d5348eaaf61", 4, [P("lender", A(lenderB)), P("index", U("4252")), P("marker", A(lenderB)), P("lp", U("1500000500000000000")), P("queueStart", U("619523908733901132"))])
    handleMarkForWithdrawal(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 174, "1753612804", "0x4e82d7519dcff9d4484cb72bf9ee0963cfdc4e8b677bb6d8f21b9d5348eaaf61", 5, [P("oldRate", U("1272832497766313")), P("newRate", U("1272853390034890"))])
    handleUpdateInterestRate(e)
  }
}

function block175(): void {
  returns(P4, "collateralScale", SIG_COLLATERAL_SCALE, [], [U("1")])
  returns(P4, "quoteTokenScale", SIG_QUOTE_TOKEN_SCALE, [], [U("1")])
  returns(P4, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("0")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("0"), U("1000000000000000000"), U("1000000000000000000")]), T([U("500000000000000000"), U("2000000000000000000"), U("2000000000000000000"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("0"), U("0"), U("0"), U("0"), U("0"), U("0"), U("0")])])
  {
    const e = changetype<PoolCreated>(newMockEvent())
    place(e, factory1, 175, "1753612816", "0x16546bb9ad6f6bad576f89949e8626ab3d5bc0d753494c728f801f12819f82b4", 0, [P("pool_", A(P4)), P("collateral_", A(collToken)), P("quote_", A(quote18Token))])
    handleLegacyPoolCreated(e)
  }
}

function block180(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("20000000000000000000000"), U("0"), U("20000000000000000000000"), U("1000000000000000000")])
  returns(P4, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4100")], [U("0")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("20000000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("499952437574352164"), U("499952437574352164"), U("1999809750297408656"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("0"), U("0"), U("20000000000000000000000"), U("0"), U("20000000000000000000000"), U("0"), U("20000000000000000000000")])])
  returns(P4, "lenderInfo", SIG_LENDER_INFO, [U("4100"), A(lenderA)], [U("20000000000000000000000"), U("1753612876")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("20000000000000000000000"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P4, 180, "1753612876", "0xb4b63bdc91f75fb456ae10b557d187eab09a12fbcd4b8d994e249bb5b590eff2", 0, [P("lender", A(lenderA)), P("index", U("4100")), P("amount", U("20000000000000000000000")), P("lpAwarded", U("20000000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 180, "1753612876", "0xb4b63bdc91f75fb456ae10b557d187eab09a12fbcd4b8d994e249bb5b590eff2", 2, [P("oldRate", U("2000000000000000000")), P("newRate", U("499952437574352164"))])
    handleUpdateInterestRate(e)
  }
}

function block181(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("2000000000000000000000"), U("0"), U("2000000000000000000000"), U("1000000000000000000")])
  returns(P4, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4156")], [U("0")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("22000000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("499942925632160609"), U("499942925632160609"), U("1999771702528642439"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("0"), U("0"), U("22000000000000000000000"), U("0"), U("22000000000000000000000"), U("0"), U("22000000000000000000000")])])
  returns(P4, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(lenderA)], [U("2000000000000000000000"), U("1753612888")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2000000000000000000000"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P4, 181, "1753612888", "0x937aa828dd6a625767b989ebe5e2b3588159111ffdf22860154e65e655baa210", 0, [P("lender", A(lenderA)), P("index", U("4156")), P("amount", U("2000000000000000000000")), P("lpAwarded", U("2000000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 181, "1753612888", "0x937aa828dd6a625767b989ebe5e2b3588159111ffdf22860154e65e655baa210", 2, [P("oldRate", U("499952437574352164")), P("newRate", U("499942925632160609"))])
    handleUpdateInterestRate(e)
  }
}

function block183(): void {
  returns(P4, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4100")], [U("19900000000000000000000")])
  returns(P4, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("19900000000000000000000")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("22000000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("1994034788854637492"), U("1994034788854637492"), U("1994034788854637492"), U("904545454545454545")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("19900000000000000000000"), U("19900000000000000000000"), U("2100000000000000000000"), U("1000000000000000000000000"), U("22000000000000000000000"), U("0"), U("2100000000000000000000")])])
  returns(P4, "loanDetails", SIG_LOAN_DETAILS, [F(roomyLoan)], [A(borrowerA), U("19900000000000000000000"), U("1000000000000000000000000"), U("20895000000000000"), U("4100"), U("1756206700"), U("1000000000000000000")])
  {
    const e = changetype<DrawDebt>(newMockEvent())
    place(e, P4, 183, "1753614700", "0x6bdf7ebe431b45fed51a2516a52e1a5e166bbdbfb1120eab9f0b5ab03effc473", 0, [P("borrower", A(borrowerA)), P("loanId", F(roomyLoan)), P("bucketIndex", U("4100")), P("amountBorrowed", U("19900000000000000000000")), P("collateralPledged", U("1000000000000000000000000"))])
    handleDrawDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 183, "1753614700", "0x6bdf7ebe431b45fed51a2516a52e1a5e166bbdbfb1120eab9f0b5ab03effc473", 3, [P("oldRate", U("499942925632160609")), P("newRate", U("1994034788854637492"))])
    handleUpdateInterestRate(e)
  }
}

function block184(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("20000014495454740657568"), U("0"), U("20000000000000000000000"), U("1000000724772737033")])
  returns(P4, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4156")], [U("999999241235147507539")])
  returns(P4, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("20899999241235147507539")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("22000014495454740657568"), U("1000000758765428217"), U("1000000000000000000")]), T([U("4652751855163874697"), U("4652751855163874697"), U("1994034788854637492"), U("950000060397688290")]), T([U("1"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("20900015099432021518301"), U("20900015099432021518301"), U("1100000000000000000000"), U("1001051000000000000000000"), U("22000014495454740657568"), U("0"), U("1100000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("20000014495454740657567"), U("0")])
  returns(P4, "loanDetails", SIG_LOAN_DETAILS, [F("0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000002")], [A(borrowerA), U("999999241235147507539"), U("1051000000000000000000"), U("999047767171174960"), U("4156"), U("1756206712"), U("1000000758765428217")])
  {
    const e = changetype<DrawDebt>(newMockEvent())
    place(e, P4, 184, "1753614712", "0x8003414682b69276592b07fe0ce5b94e7416995836d81276b264f41366f1d142", 0, [P("borrower", A(borrowerA)), P("loanId", F("0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000002")), P("bucketIndex", U("4156")), P("amountBorrowed", U("1000000000000000000000")), P("collateralPledged", U("1051000000000000000000"))])
    handleDrawDebt(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 184, "1753614712", "0x8003414682b69276592b07fe0ce5b94e7416995836d81276b264f41366f1d142", 3, [P("oldRate", U("1994034788854637492")), P("newRate", U("4652751855163874697"))])
    handleUpdateInterestRate(e)
  }
}

function block186(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("20245131442686146771840"), U("0"), U("20000000000000000000000"), U("1012256572134307339")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("2012317425188205115820"), U("0"), U("2000000000000000000000"), U("1006158712594102558")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("22257448867874351887660"), U("1012831419738596460"), U("1000000000000000000")]), T([U("4737353053338805598"), U("4737353053338805598"), U("2000000000000000000"), U("951060295800082084")]), T([U("2"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("21168175904035783216315"), U("21168175904035783216315"), U("1100000000000000000000"), U("1001051000000000000000000"), U("22257448867874351887660"), U("0"), U("1100000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("20245131442686146771827"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2012317425188205115813"), U("0")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 186, "1753701124", "0xbc1fc4877563b8c427e37f2c776453e9296d7b14964dfbc4a8074eae7d634d0b", 0, [P("oldRate", U("4652751855163874697")), P("newRate", U("4737353053338805598"))])
    handleUpdateInterestRate(e)
  }
}

function block188(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("20497936921756199331296"), U("0"), U("20000000000000000000000"), U("1024896846087809967")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("2025021208467106649669"), U("0"), U("2000000000000000000000"), U("1012510604233553325")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("22522958130223305980965"), U("1026064537361610099"), U("1000000000000000000")]), T([U("4808559894979560998"), U("4808559894979560998"), U("2000000000000000000"), U("952128398424693415")]), T([U("1"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("21444748052315943730173"), U("21444748052315943730173"), U("1100000000000000000000"), U("1001051000000000000000000"), U("22522958130223305980965"), U("0"), U("1100000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("20497936921756199331271"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2025021208467106649656"), U("0")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 188, "1753787536", "0x39a74edc55c22072d4b649345d5944c0c1a896f2a41fdd96e00d395c8306a744", 0, [P("oldRate", U("4737353053338805598")), P("newRate", U("4808559894979560998"))])
    handleUpdateInterestRate(e)
  }
}

function block190(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("20757920390304964151840"), U("0"), U("20000000000000000000000"), U("1037896019515248208")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("2038085694461199446486"), U("0"), U("2000000000000000000000"), U("1019042847230599724")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("22796006084766163598326"), U("1039673387264707085"), U("1000000000000000000")]), T([U("4880058504299897132"), U("4880058504299897132"), U("2000000000000000000"), U("953200877564498457")]), T([U("2"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("21729173004964753748258"), U("21729173004964753748258"), U("1100000000000000000000"), U("1001051000000000000000000"), U("22796006084766163598326"), U("0"), U("1100000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("20757920390304964151802"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2038085694461199446466"), U("0")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 190, "1753873948", "0xcdf34bb03cd1127ce6b759012cf9770472853b4f7ff92f85bd7c32b0234a7d39", 0, [P("oldRate", U("4808559894979560998")), P("newRate", U("4880058504299897132"))])
    handleUpdateInterestRate(e)
  }
}

function block192(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("21025295279709310480064"), U("0"), U("20000000000000000000000"), U("1051264763985465525")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("2051521608357163155488"), U("0"), U("2000000000000000000000"), U("1025760804178581578")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("23076816888066473635552"), U("1053669141525822366"), U("1000000000000000000")]), T([U("4951825043630608400"), U("4951825043630608400"), U("2000000000000000000"), U("954277375654459126")]), T([U("2"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("22021684258402576703702"), U("22021684258402576703702"), U("1100000000000000000000"), U("1001051000000000000000000"), U("23076816888066473635552"), U("0"), U("1100000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("21025295279709310480012"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2051521608357163155462"), U("0")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 192, "1753960360", "0x9bbcd74d7420be09b801e86faed12f70d9413baf529241d332357e4f17e77393", 0, [P("oldRate", U("4880058504299897132")), P("newRate", U("4951825043630608400"))])
    handleUpdateInterestRate(e)
  }
}

function block194(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("21300281551227795424160"), U("0"), U("20000000000000000000000"), U("1065014077561389772")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("2065340003476186632771"), U("0"), U("2000000000000000000000"), U("1032670001738093317")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("23365621554703982056931"), U("1068063314029930665"), U("1000000000000000000")]), T([U("5023835211786932000"), U("5023835211786932000"), U("2000000000000000000"), U("955357528176803980")]), T([U("1"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("22322522452816647975971"), U("22322522452816647975971"), U("1100000000000000000000"), U("1001051000000000000000000"), U("23365621554703982056931"), U("0"), U("1100000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("21300281551227795424094"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2065340003476186632738"), U("0")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 194, "1754046772", "0x2cdca5be80b09e99a496baf555556e372ddc49cc4edb48f74896425323105ea4", 0, [P("oldRate", U("4951825043630608400")), P("newRate", U("5023835211786932000"))])
    handleUpdateInterestRate(e)
  }
}

function block196(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("21583105894417656494048"), U("0"), U("20000000000000000000000"), U("1079155294720882825")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("2079552271244663518607"), U("0"), U("2000000000000000000000"), U("1039776135622331760")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("23662658165662320012655"), U("1082867770855195587"), U("1000000000000000000")]), T([U("5096064273605989262"), U("5096064273605989262"), U("2000000000000000000"), U("956440964104089839")]), T([U("2"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("22631935589231583346518"), U("22631935589231583346518"), U("1100000000000000000000"), U("1001051000000000000000000"), U("23662658165662320012655"), U("0"), U("1100000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("21583105894417656493968"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2079552271244663518567"), U("0")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 196, "1754133184", "0xdb52ea61c1ba06b82099b56321a0f1afc5a7b072be354c9b72a1a7683cac7714", 0, [P("oldRate", U("5023835211786932000")), P("newRate", U("5096064273605989262"))])
    handleUpdateInterestRate(e)
  }
}

function block198(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("21874001931336584022272"), U("0"), U("20000000000000000000000"), U("1093700096566829202")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("2094170151455580050507"), U("0"), U("2000000000000000000000"), U("1047085075727790026")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("23968172082792164072779"), U("1098094740961923368"), U("1000000000000000000")]), T([U("5168487090943624130"), U("5168487090943624130"), U("2000000000000000000"), U("957527306364154362")]), T([U("2"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("22950179252908504242480"), U("22950179252908504242480"), U("1100000000000000000000"), U("1001051000000000000000000"), U("23968172082792164072779"), U("0"), U("1100000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("21874001931336584022178"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2094170151455580050459"), U("0")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 198, "1754219596", "0x6ac2fc06705be39f63be492790f114806ace7fadf943bc2225d5782ea75d45da", 0, [P("oldRate", U("5096064273605989262")), P("newRate", U("5168487090943624130"))])
    handleUpdateInterestRate(e)
  }
}

function block200(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("22173210426694212606560"), U("0"), U("20000000000000000000000"), U("1108660521334710631")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("2109205742828883504766"), U("0"), U("2000000000000000000000"), U("1054602871414441753")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("24282416169523096111327"), U("1113756827192955015"), U("1000000000000000000")]), T([U("5241078155061241532"), U("5241078155061241532"), U("2000000000000000000"), U("958616172325918623")]), T([U("1"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("23277516843253225115967"), U("23277516843253225115967"), U("1100000000000000000000"), U("1001051000000000000000000"), U("24282416169523096111327"), U("0"), U("1100000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("22173210426694212606451"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2109205742828883504711"), U("0")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 200, "1754306008", "0x2ac30e998c60164a01841163ed5cf44e4f43f1a4793bf3c876af8cf88aea5f8d", 0, [P("oldRate", U("5168487090943624130")), P("newRate", U("5241078155061241532"))])
    handleUpdateInterestRate(e)
  }
}

function block202(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("22480979504123586842336"), U("0"), U("20000000000000000000000"), U("1124048975206179343")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("2124671513879386801166"), U("0"), U("2000000000000000000000"), U("1062335756939693401")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("24605651018002973643502"), U("1129867017594408859"), U("1000000000000000000")]), T([U("5313811620325702796"), U("5313811620325702796"), U("2000000000000000000"), U("959707174304885542")]), T([U("1"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("23614219810419764211982"), U("23614219810419764211982"), U("1100000000000000000000"), U("1001051000000000000000000"), U("24605651018002973643502"), U("0"), U("1100000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("22480979504123586842211"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2124671513879386801103"), U("0")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 202, "1754392420", "0xe7d9a00b05d7bec1763a9de8a7e0e24059c260f8c6719c58c79290f9dd58621d", 0, [P("oldRate", U("5241078155061241532")), P("newRate", U("5313811620325702796"))])
    handleUpdateInterestRate(e)
  }
}

function block204(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("22797564868748372224832"), U("0"), U("20000000000000000000000"), U("1139878243437418612")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("2140580314101041971603"), U("0"), U("2000000000000000000000"), U("1070290157050520986")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("24938145182849414196435"), U("1146438697065974258"), U("1000000000000000000")]), T([U("5386661339138016800"), U("5386661339138016800"), U("2000000000000000000"), U("960799920087070252")]), T([U("1"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("23960567898801473121287"), U("23960567898801473121287"), U("1100000000000000000000"), U("1001051000000000000000000"), U("24938145182849414196435"), U("0"), U("1100000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("22797564868748372224692"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2140580314101041971532"), U("0")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 204, "1754478832", "0x1f137fae76a045b8344e2c4cec3dbe57b035d86dd37108a3658cce16999ed1bc", 0, [P("oldRate", U("5313811620325702796")), P("newRate", U("5386661339138016800"))])
    handleUpdateInterestRate(e)
  }
}

function block206(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("23123230036227307874912"), U("0"), U("20000000000000000000000"), U("1156161501811365394")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("2156945385476702920648"), U("0"), U("2000000000000000000000"), U("1078472692738351461")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("25280175421704010795560"), U("1163485659350256903"), U("1000000000000000000")]), T([U("5459600897999535530"), U("5459600897999535530"), U("2000000000000000000"), U("961894013469993033")]), T([U("1"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("24316849397608344578709"), U("24316849397608344578709"), U("1100000000000000000000"), U("1001051000000000000000000"), U("25280175421704010795560"), U("0"), U("1100000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("23123230036227307874755"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2156945385476702920569"), U("0")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 206, "1754565244", "0xe79f4c77ab790be2dbb2d221aa833330354aab56bb38dda9e53388f539a01f97", 0, [P("oldRate", U("5386661339138016800")), P("newRate", U("5459600897999535530"))])
    handleUpdateInterestRate(e)
  }
}

function block208(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("23458246568463334272512"), U("0"), U("20000000000000000000000"), U("1172912328423166714")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("2173780374322796223812"), U("0"), U("2000000000000000000000"), U("1086890187161398112")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("25632026942786130496325"), U("1181022119370986928"), U("1000000000000000000")]), T([U("5532603654617672132"), U("5532603654617672132"), U("2000000000000000000"), U("962989054819265082")]), T([U("1"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("24683361398735552600340"), U("24683361398735552600340"), U("1100000000000000000000"), U("1001051000000000000000000"), U("25632026942786130496325"), U("0"), U("1100000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("23458246568463334272339"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2173780374322796223725"), U("0")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 208, "1754651656", "0xb1899372b7a1569da8a302572e21503309e3c5dc882c7c1a433fc9f544a770fa", 0, [P("oldRate", U("5459600897999535530")), P("newRate", U("5532603654617672132"))])
    handleUpdateInterestRate(e)
  }
}

function block210(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("23802894316170983840864"), U("0"), U("20000000000000000000000"), U("1190144715808549193")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("2191099343478627988491"), U("0"), U("2000000000000000000000"), U("1095549671739313995")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("25993993659649611829356"), U("1199062725930223191"), U("1000000000000000000")]), T([U("5605642775946870200"), U("5605642775946870200"), U("2000000000000000000"), U("964084641639203053")]), T([U("1"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("25060410062135012322247"), U("25060410062135012322247"), U("1100000000000000000000"), U("1001051000000000000000000"), U("25993993659649611829356"), U("0"), U("1100000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("23802894316170983840673"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2191099343478627988395"), U("0")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 210, "1754738068", "0x8bcdc01831506a491ee5fa4402223ee7366c88db3cee25f97b567704dad3a40a", 0, [P("oldRate", U("5532603654617672132")), P("newRate", U("5605642775946870200"))])
    handleUpdateInterestRate(e)
  }
}

function block212(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("24157461668501996847392"), U("0"), U("20000000000000000000000"), U("1207873083425099843")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("2208916784850375135046"), U("0"), U("2000000000000000000000"), U("1104458392425187568")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("26366378453352371982439"), U("1217622574775020773"), U("1000000000000000000")]), T([U("5678691277054717328"), U("5678691277054717328"), U("2000000000000000000"), U("965180369155820760")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("25448310888908720815041"), U("25448310888908720815041"), U("1100000000000000000000"), U("1001051000000000000000000"), U("26366378453352371982439"), U("0"), U("1100000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("24157461668501996847184"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2208916784850375134941"), U("0")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 212, "1754824480", "0x826637051f8db1005cfbb32a13204d3075d716fa9ba31ebeefdc337a7aa9e5d4", 0, [P("oldRate", U("5605642775946870200")), P("newRate", U("5678691277054717328"))])
    handleUpdateInterestRate(e)
  }
}

function block214(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("24522245809935727429568"), U("0"), U("20000000000000000000000"), U("1226112290496786372")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("2227247632320141231308"), U("0"), U("2000000000000000000000"), U("1113623816160070616")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("26749493442255868660877"), U("1236717222044374342"), U("1000000000000000000")]), T([U("5751722060697764000"), U("5751722060697764000"), U("2000000000000000000"), U("966275830910466460")]), T([U("1"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("25847389002349863188415"), U("25847389002349863188415"), U("1100000000000000000000"), U("1001051000000000000000000"), U("26749493442255868660877"), U("0"), U("1100000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("24522245809935727429341"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2227247632320141231194"), U("0")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 214, "1754910892", "0xd30a2c07dd16aa8a24109e600413b1a6b0324f1cea0d12d946743401902f34ed", 0, [P("oldRate", U("5678691277054717328")), P("newRate", U("5751722060697764000"))])
    handleUpdateInterestRate(e)
  }
}

function block216(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("24897552984647733527168"), U("0"), U("20000000000000000000000"), U("1244877649232386677")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("2246107275030800177936"), U("0"), U("2000000000000000000000"), U("1123053637515400089")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("27143660259678533705105"), U("1256362698107607492"), U("1000000000000000000")]), T([U("5824707957486831866"), U("5824707957486831866"), U("2000000000000000000"), U("967370619362302478")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("26257979437165139276151"), U("26257979437165139276151"), U("1100000000000000000000"), U("1001051000000000000000000"), U("27143660259678533705105"), U("0"), U("1100000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("24897552984647733526923"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("2000000000000000000000"), L(false), U("2000000000000000000000"), U("2246107275030800177812"), U("0")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 216, "1754997304", "0x389572b4fa5ffd9e493017d740bc4a73547b5bde23a474bafc3bbc809fb2258b", 0, [P("oldRate", U("5751722060697764000")), P("newRate", U("5824707957486831866"))])
    handleUpdateInterestRate(e)
  }
}

function block217(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("24897606181828704093536"), U("0"), U("20000000000000000000000"), U("1244880309091435205")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("1256364418046896236365"), U("0"), U("1118702509664367591757"), U("1123054974126973115")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("26153970599875600329902"), U("1256365482717164159"), U("1000000000000000000")]), T([U("8000000000000000000"), U("8000000000000000000"), U("2000000000000000000"), U("1000000000000000000")]), T([U("1"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("26258037635502760752592"), U("26258037635502760752592"), U("110254469792950007415"), U("1001051000000000000000000"), U("26153970599875600329902"), U("0"), U("110254469792950007415")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("24897606181828704093291"), U("0")])
  returns(P4, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(lenderA)], [U("1118702509664367591757"), U("1753612888")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("1118702509664367591757"), L(false), U("1118702509664367591757"), U("1256364418046896236241"), U("0")])
  {
    const e = changetype<RemoveQuoteToken>(newMockEvent())
    place(e, P4, 217, "1754997316", "0xc513978a6d5fc3ce943a94322f71a5444491f4d831b87ef00435bd8a9e14e178", 0, [P("lender", A(lenderA)), P("index", U("4156")), P("amount", U("989745530207049992585")), P("lpRedeemed", U("881297490335632408243"))])
    handleRemoveQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P4, 217, "1754997316", "0xc513978a6d5fc3ce943a94322f71a5444491f4d831b87ef00435bd8a9e14e178", 2, [P("oldRate", U("5824707957486831866")), P("newRate", U("8000000000000000000"))])
    handleUpdateInterestRate(e)
  }
}

function block218(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("24897679246190086092320"), U("0"), U("20000000000000000000000"), U("1244883962309504305")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("10254469792950007414"), U("1051000000000000000000"), U("1118702509664367591757"), U("948647616881942003")])
  returns(P4, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4156")], [U("0")])
  returns(P4, "totalT0Debt", SIG_TOTAL_T0_DEBT, [], [U("19900000000000000000000")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("24907933715983036099735"), U("1256369307275444205"), U("1000000000000000000")]), T([U("8000000000000000000"), U("8000000000000000000"), U("2000000000000000000"), U("1000000000000000000")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("25001749214781339679500"), U("25001749214781339679500"), U("110254469792950007415"), U("1001051000000000000000000"), U("24907933715983036099735"), U("0"), U("110254469792950007415")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("24897679246190086092075"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("1118702509664367591757"), L(false), U("1118702509664367591757"), U("1061254469792950007465"), U("0")])
  returns(P4, "loanDetails", SIG_LOAN_DETAILS, [F("0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000002")], [A("0x0000000000000000000000000000000000000000"), U("0"), U("0"), U("0"), U("0"), U("0"), U("0")])
  {
    const e = changetype<LoanClosed>(newMockEvent())
    place(e, P4, 218, "1754997328", "0x4349523980add991176191e1eed30642fbb66652123e0492755e9a6d8c031dfc", 0, [P("borrower", A(borrowerA)), P("loanId", F("0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000002")), P("deleted", L(true))])
    handleLoanClosed(e)
  }
  {
    const e = changetype<LoanCalled>(newMockEvent())
    place(e, P4, 218, "1754997328", "0x4349523980add991176191e1eed30642fbb66652123e0492755e9a6d8c031dfc", 1, [P("loanId", F("0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000002")), P("caller", A(keeper)), P("debt", U("1256368353986572094092")), P("lenderCollateral", U("1051000000000000000000")), P("callerCollateral", U("0")), P("surplusCollateral", U("0"))])
    handleLoanCalled(e)
  }
}

function block219(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("24897752310773886583040"), U("0"), U("20000000000000000000000"), U("1244887615538694330")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("0"), U("1051000000000000000000"), U("1107892942855297998925"), U("948647616881942003")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("24897752310773886583041"), U("1256373131845366760"), U("1000000000000000000")]), T([U("8000000000000000000"), U("8000000000000000000"), U("2000000000000000000"), U("1000000000000000000")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("25001825323722798524000"), U("25001825323722798524000"), U("100000000000000000001"), U("1001051000000000000000000"), U("24897752310773886583041"), U("0"), U("100000000000000000001")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("24897752310773886582795"), U("0")])
  returns(P4, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(lenderA)], [U("1107892942855297998925"), U("1753612888")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("1107892942855297998925"), L(false), U("1107892942855297998925"), U("1051000000000000000051"), U("0")])
  {
    const e = changetype<RemoveQuoteToken>(newMockEvent())
    place(e, P4, 219, "1754997340", "0x805a41d09f1d8cf9795f77745535f033347ffddf3bd33dddaed4a0c72a74b4b3", 0, [P("lender", A(lenderA)), P("index", U("4156")), P("amount", U("10254469792950007414")), P("lpRedeemed", U("10809566809069592832"))])
    handleRemoveQuoteToken(e)
  }
}

function block220(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4100")], [U("1322207019182891223"), U("24897825375580106234336"), U("0"), U("20000000000000000000000"), U("1244891268779005312")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P4), U("4156")], [U("1000000000000000000"), U("0"), U("0"), U("0"), U("1000000000000000000")])
  returns(P4, "lenderExit", SIG_LENDER_EXIT, [U("4156"), A("0x0000000000000000000000000000000000000000")], [L(false), U("0"), U("0"), U("0"), U("0"), U("0"), U("0")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P4)], [T([U("24897825375580106234337"), U("1256376956426931859"), U("1000000000000000000")]), T([U("8000000000000000000"), U("8000000000000000000"), U("2000000000000000000"), U("1000000000000000000")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P4)], [T([U("25001901432895943994100"), U("25001901432895943994100"), U("100000000000000000001"), U("1000000000000000000000000"), U("24897825375580106234337"), U("0"), U("100000000000000000001")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4100"), A(lenderA)], [U("20000000000000000000000"), L(false), U("20000000000000000000000"), U("24897825375580106234091"), U("0")])
  returns(P4, "lenderInfo", SIG_LENDER_INFO, [U("4156"), A(lenderA)], [U("0"), U("1753612888")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P4), U("4156"), A(lenderA)], [U("0"), L(false), U("0"), U("0"), U("0")])
  {
    const e = changetype<BucketBankruptcy>(newMockEvent())
    place(e, P4, 220, "1754997352", "0xecd9131733db62967e31beec820a7251cb045807379a85012b97576cdf046a1c", 0, [P("index", U("4156")), P("lpForfeited", U("54"))])
    handleBucketBankruptcy(e)
  }
  {
    const e = changetype<RemoveCollateral>(newMockEvent())
    place(e, P4, 220, "1754997352", "0xecd9131733db62967e31beec820a7251cb045807379a85012b97576cdf046a1c", 1, [P("claimer", A(lenderA)), P("index", U("4156")), P("amount", U("1051000000000000000000")), P("lpRedeemed", U("1107892942855297998871"))])
    handleRemoveCollateral(e)
  }
}

function block223(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("6005519527103573731728"), U("0"), U("6000000000000000000000"), U("1000919921183928956")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802205989284699419142"), U("0"), U("800000001901679963211"), U("1002757484222219505")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4260")], [U("595291357303705548"), U("200000000000000000000"), U("0"), U("200000000000000000000"), U("1000000000000000000")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4260")], [U("0")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("10509225790800260660833"), U("1002872788362851809"), U("1000000000000000000")]), T([U("394750070514733"), U("394750070514733"), U("1000000000000000"), U("171770083677483270")]), T([U("13509920558567"), U("3000694767767"), U("666865828009"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805170593471326069390"), U("1805170593471326069390"), U("11408221582000000000000"), U("11321112589614492797121"), U("10509225790800260660833"), U("2703959549000000000000"), U("8704262032333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005519527103573731727"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802205989284699419139"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4260"), A(positionBuyer)], [U("200000000000000000000"), U("1754997388")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4260"), A(positionBuyer)], [U("200000000000000000000"), L(false), U("200000000000000000000"), U("200000000000000000000"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P1, 223, "1754997388", "0xf32e5e287f98a730350f31a38304a00df6e0ec3b31e69a6527720619e65995bb", 0, [P("lender", A(positionBuyer)), P("index", U("4260")), P("amount", U("200000000000000000000")), P("lpAwarded", U("200000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 223, "1754997388", "0xf32e5e287f98a730350f31a38304a00df6e0ec3b31e69a6527720619e65995bb", 2, [P("oldRate", U("1272853390034890")), P("newRate", U("394750070514733"))])
    handleUpdateInterestRate(e)
  }
}

function block224(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("10509225791060567953703"), U("1002872788513492639"), U("1000000000150209310")]), T([U("394750070532890"), U("394750070514733"), U("1000000000000000"), U("171770083699030093")]), T([U("13509920558568"), U("3000694767767"), U("666865828009"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805170593742479499464"), U("1805170593471326069390"), U("11408221582000000000000"), U("11321112589614492797121"), U("10509225791060567953703"), U("2703959549000000000000"), U("8704262032333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005519527248188914049"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802205989400391529687"), U("0")])
  {
    const e = changetype<IncreaseLPAllowance>(newMockEvent())
    place(e, P1, 224, "1754997400", "0x2e4743c25fcccb7d9138a29cd558ad191e7ae006d40dbcc9fc482b6d09e9dca6", 0, [P("owner", A(positionBuyer)), P("spender", A(manager1)), P("indexes", UA(["4260"])), P("amounts", UA(["115792089237316195423570985008687907853269984665640564039457584007913129639935"]))])
    handleIncreaseLPAllowance(e)
  }
}

function block225(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("10509225791320875246574"), U("1002872788664133469"), U("1000000000300418621")]), T([U("394750070551047"), U("394750070514733"), U("1000000000000000"), U("171770083720576915")]), T([U("13509920558568"), U("3000694767767"), U("666865828009"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805170594013632929538"), U("1805170593471326069390"), U("11408221582000000000000"), U("11321112589614492797121"), U("10509225791320875246574"), U("2703959549000000000000"), U("8704262032333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005519527392804096372"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802205989516083640235"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4260"), A(positionBuyer)], [U("0"), U("1754997388")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4260"), A(positionBuyer)], [U("0"), L(false), U("0"), U("0"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4260"), A(manager1)], [U("200000000000000000000"), U("1754997388")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4260"), A(manager1)], [U("200000000000000000000"), L(false), U("200000000000000000000"), U("200000000000000000000"), U("0")])
  returns(manager1, "getPositionInfo", SIG_GET_POSITION_INFO, [U("1"), U("4260")], [U("200000000000000000000"), U("1754997388")])
  {
    const e = changetype<TransferLP>(newMockEvent())
    place(e, P1, 225, "1754997412", "0xe7758ed097875b7651c889934f59c373bebb4875992bcf7fb57771e4e7051a0f", 0, [P("owner", A(positionBuyer)), P("newOwner", A(manager1)), P("indexes", UA(["4260"])), P("lp", U("200000000000000000000"))])
    handleTransferLP(e)
  }
  {
    const e = changetype<PositionMemorializePosition>(newMockEvent())
    place(e, manager1, 225, "1754997412", "0xe7758ed097875b7651c889934f59c373bebb4875992bcf7fb57771e4e7051a0f", 1, [P("lender", A(positionBuyer)), P("tokenId", U("1")), P("indexes", UA(["4260"]))])
    handleMemorializePosition(e)
  }
}

function block226(): void {
  {
    const e = changetype<PositionTransfer>(newMockEvent())
    place(e, manager1, 226, "1754997424", "0x4fd031163746db326d9c2f5dfd32f3c66d7ebd6ce8806db845a17f977a3d38a6", 0, [P("from", A("0x0000000000000000000000000000000000000000")), P("to", A(positionOwner)), P("tokenId", U("4"))])
    handleTransfer(e)
  }
  {
    const e = changetype<PositionMint>(newMockEvent())
    place(e, manager1, 226, "1754997424", "0x4fd031163746db326d9c2f5dfd32f3c66d7ebd6ce8806db845a17f977a3d38a6", 1, [P("lender", A(positionOwner)), P("pool", A(P1)), P("tokenId", U("4"))])
    handleMint(e)
  }
}

function block227(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("6005519527682034463899"), U("0"), U("6000000000000000000000"), U("1000919921280339078")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802205989747467863638"), U("0"), U("800000001901679963211"), U("1002757484800680059")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4260")], [U("595291357303705548"), U("550000000000000000000"), U("0"), U("550000000000000000000"), U("1000000000000000000")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("10859225791841489837499"), U("1002872788965415132"), U("1000000000000000000")]), T([U("390084680468700"), U("390084680468700"), U("1000000000000000"), U("166233820822858302")]), T([U("13509920558568"), U("2650694766726"), U("666865828009"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805170594555939795085"), U("1805170594555939795085"), U("11758221582000000000000"), U("11321112589614492797121"), U("10859225791841489837499"), U("2703959549000000000000"), U("9054262032333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005519527682034463898"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802205989747467863635"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4260"), A(positionOwner)], [U("350000000000000000000"), U("1754997436")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4260"), A(positionOwner)], [U("350000000000000000000"), L(false), U("350000000000000000000"), U("350000000000000000000"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P1, 227, "1754997436", "0xaf45073358018e6d6015c386192e4e4fa4815e17837dab68cbbff3ce2958910b", 0, [P("lender", A(positionOwner)), P("index", U("4260")), P("amount", U("350000000000000000000")), P("lpAwarded", U("350000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 227, "1754997436", "0xaf45073358018e6d6015c386192e4e4fa4815e17837dab68cbbff3ce2958910b", 2, [P("oldRate", U("394750070514733")), P("newRate", U("390084680468700"))])
    handleUpdateInterestRate(e)
  }
}

function block228(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("10859225792098720665560"), U("1002872789114275600"), U("1000000000148434048")]), T([U("390084680486175"), U("390084680468700"), U("1000000000000000"), U("166233820843595353")]), T([U("13509920558567"), U("2650694766726"), U("666865828009"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805170594823888574314"), U("1805170594555939795085"), U("11758221582000000000000"), U("11321112589614492797121"), U("10859225792098720665560"), U("2703959549000000000000"), U("9054262032333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005519527824940498871"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802205989861792656721"), U("0")])
  {
    const e = changetype<IncreaseLPAllowance>(newMockEvent())
    place(e, P1, 228, "1754997448", "0x1580a93eb2cace29771370c4534efde0f4091384c97b4b711242cb35d61ecf33", 0, [P("owner", A(positionOwner)), P("spender", A(manager1)), P("indexes", UA(["4260"])), P("amounts", UA(["115792089237316195423570985008687907853269984665640564039457584007913129639935"]))])
    handleIncreaseLPAllowance(e)
  }
}

function block229(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("10859225792355951491892"), U("1002872789263136067"), U("1000000000296868096")]), T([U("390084680503650"), U("390084680468700"), U("1000000000000000"), U("166233820864332404")]), T([U("13509920558567"), U("2650694766726"), U("666865828009"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805170595091837351743"), U("1805170594555939795085"), U("11758221582000000000000"), U("11321112589614492797121"), U("10859225792355951491892"), U("2703959549000000000000"), U("9054262032333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005519527967846532885"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802205989976117449039"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4260"), A(manager1)], [U("550000000000000000000"), U("1754997436")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4260"), A(manager1)], [U("550000000000000000000"), L(false), U("550000000000000000000"), U("550000000000000000000"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4260"), A(positionOwner)], [U("0"), U("1754997436")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4260"), A(positionOwner)], [U("0"), L(false), U("0"), U("0"), U("0")])
  returns(manager1, "getPositionInfo", SIG_GET_POSITION_INFO, [U("4"), U("4260")], [U("350000000000000000000"), U("1754997436")])
  {
    const e = changetype<TransferLP>(newMockEvent())
    place(e, P1, 229, "1754997460", "0xf3d2a968147168c45e7713d23cc5ea9931b1e06a13ffdb2a4b708b7a69ef10e0", 0, [P("owner", A(positionOwner)), P("newOwner", A(manager1)), P("indexes", UA(["4260"])), P("lp", U("350000000000000000000"))])
    handleTransferLP(e)
  }
  {
    const e = changetype<PositionMemorializePosition>(newMockEvent())
    place(e, manager1, 229, "1754997460", "0xf3d2a968147168c45e7713d23cc5ea9931b1e06a13ffdb2a4b708b7a69ef10e0", 1, [P("lender", A(positionOwner)), P("tokenId", U("4")), P("indexes", UA(["4260"]))])
    handleMemorializePosition(e)
  }
}

function block230(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("6005519528110752569780"), U("0"), U("6000000000000000000000"), U("1000919921351792095")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802205990090442243665"), U("0"), U("800000001901679963211"), U("1002757485229398033")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4260")], [U("595291357303705548"), U("350000000000000000000"), U("0"), U("350000000000000000000"), U("1000000000000000000")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4261")], [U("592329708759906023"), U("200000000000000000000"), U("0"), U("200000000000000000000"), U("1000000000000000000")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4261")], [U("0")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("10859225792613182323407"), U("1002872789411996537"), U("1000000000000000000")]), T([U("390084680521125"), U("390084680521125"), U("1000000000000000"), U("166233820885069455")]), T([U("13509920558568"), U("2650694765955"), U("666865828009"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805170595359786134572"), U("1805170595359786134572"), U("11758221582000000000000"), U("11321112589614492797121"), U("10859225792613182323407"), U("2703959549000000000000"), U("9054262032333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005519528110752569779"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802205990090442243662"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4260"), A(manager1)], [U("350000000000000000000"), U("1754997436")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4260"), A(manager1)], [U("350000000000000000000"), L(false), U("350000000000000000000"), U("350000000000000000000"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("4261"), A(manager1)], [U("200000000000000000000"), U("1754997436")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4261"), A(manager1)], [U("200000000000000000000"), L(false), U("200000000000000000000"), U("200000000000000000000"), U("0")])
  returns(manager1, "getPositionInfo", SIG_GET_POSITION_INFO, [U("1"), U("4260")], [U("0"), U("0")])
  returns(manager1, "getPositionInfo", SIG_GET_POSITION_INFO, [U("1"), U("4261")], [U("200000000000000000000"), U("1754997436")])
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 230, "1754997472", "0xafbef4e0b9bf77a43ab04addf7cc44763ebeb91351d458c49896607e2122c71f", 0, [P("oldRate", U("390084680468700")), P("newRate", U("390084680521125"))])
    handleUpdateInterestRate(e)
  }
  {
    const e = changetype<MoveQuoteToken>(newMockEvent())
    place(e, P1, 230, "1754997472", "0xafbef4e0b9bf77a43ab04addf7cc44763ebeb91351d458c49896607e2122c71f", 1, [P("lender", A(manager1)), P("from", U("4260")), P("to", U("4261")), P("amount", U("200000000000000000000")), P("lpRedeemedFrom", U("200000000000000000000")), P("lpAwardedTo", U("200000000000000000000"))])
    handleMoveQuoteToken(e)
  }
  {
    const e = changetype<PositionMoveLiquidity>(newMockEvent())
    place(e, manager1, 230, "1754997472", "0xafbef4e0b9bf77a43ab04addf7cc44763ebeb91351d458c49896607e2122c71f", 2, [P("lender", A(positionBuyer)), P("tokenId", U("1")), P("fromIndex", U("4260")), P("toIndex", U("4261")), P("lpRedeemedFrom", U("200000000000000000000")), P("lpAwardedTo", U("200000000000000000000"))])
    handleMoveLiquidity(e)
  }
}

function block231(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("6005519528253658604754"), U("0"), U("6000000000000000000000"), U("1000919921375609768")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802205990204767036750"), U("0"), U("800000001901679963211"), U("1002757485372304024")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("2550")], [U("3010892022197881557845"), U("1000000000000000000000"), U("0"), U("1000000000000000000000"), U("1000000000000000000")])
  returns(P1, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("2550")], [U("0")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("11859225792870413151467"), U("1002872789560857005"), U("1000000000000000000")]), T([U("378272384948207"), U("378272384948207"), U("1000000000000000"), U("152216563471873191")]), T([U("13509920558568"), U("1650694765697"), U("666865828009"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805170595627734913802"), U("1805170595627734913802"), U("12758221582000000000000"), U("11321112589614492797121"), U("11859225792870413151467"), U("2703959549000000000000"), U("10054262032333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005519528253658604753"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802205990204767036747"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("2550"), A(lenderB)], [U("1000000000000000000000"), U("1754997484")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("2550"), A(lenderB)], [U("1000000000000000000000"), L(false), U("1000000000000000000000"), U("1000000000000000000000"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P1, 231, "1754997484", "0x06da27a284017266f59fabaf9a874e8762c02905126598ac51a399f3aee47aeb", 0, [P("lender", A(lenderB)), P("index", U("2550")), P("amount", U("1000000000000000000000")), P("lpAwarded", U("1000000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 231, "1754997484", "0x06da27a284017266f59fabaf9a874e8762c02905126598ac51a399f3aee47aeb", 2, [P("oldRate", U("390084680521125")), P("newRate", U("378272384948207"))])
    handleUpdateInterestRate(e)
  }
}

function block232(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("6005519528392237249121"), U("0"), U("6000000000000000000000"), U("1000919921398706209")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802205990315629918408"), U("0"), U("800000001901679963211"), U("1002757485510882626")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("2550")], [U("3010892022197881557845"), U("1000000000000000000000"), U("1"), U("1000000000000000003010"), U("1000000000000000001")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("11859225793119854677491"), U("1002872789705209774"), U("1000000000000000000")]), T([U("378272384963973"), U("378272384963973"), U("1000000000000000"), U("152216563490581477")]), T([U("13509920558569"), U("1650694765448"), U("666865828009"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805170595887569836744"), U("1805170595887569836744"), U("12758221582000000000000"), U("11321112589614492797122"), U("11859225793119854677491"), U("2703959549000000000000"), U("10054262032333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005519528392237249120"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802205990315629918405"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("2550"), A(lenderA)], [U("3010"), U("1754997496")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("2550"), A(lenderA)], [U("3010"), L(false), U("3010"), U("3010"), U("0")])
  {
    const e = changetype<AddCollateral>(newMockEvent())
    place(e, P1, 232, "1754997496", "0x8afe43961b7d4d161d38064b3c0a1f9f77e0d2e4d71712fff09912f2f0177857", 0, [P("actor", A(lenderA)), P("index", U("2550")), P("amount", U("1")), P("lpAwarded", U("3010"))])
    handleAddCollateral(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 232, "1754997496", "0x8afe43961b7d4d161d38064b3c0a1f9f77e0d2e4d71712fff09912f2f0177857", 2, [P("oldRate", U("378272384948207")), P("newRate", U("378272384963973"))])
    handleUpdateInterestRate(e)
  }
}

function block233(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("6005519528530815893488"), U("0"), U("6000000000000000000000"), U("1000919921421802649")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802205990426492800065"), U("0"), U("800000001901679963211"), U("1002757485649461228")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("2550")], [U("3010892022197881557845"), U("1000000000000000000000"), U("1"), U("1000000000000000000000"), U("1000000000000000004")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("11859225793369296203515"), U("1002872789849562543"), U("1000000000000000000")]), T([U("378272384979738"), U("378272384979738"), U("1000000000000000"), U("152216563509289763")]), T([U("13509920558569"), U("1650694765199"), U("666865828009"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805170596147404759686"), U("1805170596147404759686"), U("12758221582000000000000"), U("11321112589614492797122"), U("11859225793369296203515"), U("2703959549000000000000"), U("10054262032333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005519528530815893487"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802205990426492800062"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("2550"), A(lenderB)], [U("1000000000000000000000"), L(false), U("1000000000000000000000"), U("1000000000000000003010"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("2550"), A(lenderA)], [U("3010"), L(true), U("0"), U("0"), U("0")])
  {
    const e = changetype<ExitQueueFunded>(newMockEvent())
    place(e, P1, 233, "1754997508", "0x9758a3e649cc77712e347afd379422d217461a96a05837ac2499ad9bceb457a6", 0, [P("index", U("2550")), P("lp", U("3010")), P("quote", U("0")), P("collateral", U("0")), P("queueHead", U("3010"))])
    handleExitQueueFunded(e)
  }
  {
    const e = changetype<MarkForWithdrawal>(newMockEvent())
    place(e, P1, 233, "1754997508", "0x9758a3e649cc77712e347afd379422d217461a96a05837ac2499ad9bceb457a6", 1, [P("lender", A(lenderA)), P("index", U("2550")), P("marker", A(lenderA)), P("lp", U("3010")), P("queueStart", U("0"))])
    handleMarkForWithdrawal(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 233, "1754997508", "0x9758a3e649cc77712e347afd379422d217461a96a05837ac2499ad9bceb457a6", 2, [P("oldRate", U("378272384963973")), P("newRate", U("378272384979738"))])
    handleUpdateInterestRate(e)
  }
}

function block234(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4100")], [U("1322207019182891223"), U("6005519528669394537855"), U("0"), U("6000000000000000000000"), U("1000919921444899090")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P1), U("4250")], [U("625734635918958481"), U("802205990537355681723"), U("0"), U("800000001901679963211"), U("1002757485788039829")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P1)], [T([U("11859225793618737729539"), U("1002872789993915312"), U("1000000000000000000")]), T([U("378272384995503"), U("378272384995503"), U("1000000000000000"), U("152216563527998049")]), T([U("13509920558569"), U("1650694764949"), U("666865828009"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P1)], [T([U("1805170596407239682628"), U("1805170596407239682628"), U("12758221582000000000000"), U("11321112589614492797122"), U("11859225793618737729539"), U("2703959549000000000000"), U("10054262032333134171991")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4100"), A(lenderA)], [U("6000000000000000000000"), L(false), U("6000000000000000000000"), U("6005519528669394537854"), U("0")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("4250"), A(manager1)], [U("800000001901679963211"), L(false), U("800000001901679963211"), U("802205990537355681720"), U("0")])
  returns(P1, "lenderInfo", SIG_LENDER_INFO, [U("2550"), A(lenderA)], [U("0"), U("1754997496")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P1), U("2550"), A(lenderA)], [U("0"), L(false), U("0"), U("0"), U("0")])
  {
    const e = changetype<RemoveQuoteToken>(newMockEvent())
    place(e, P1, 234, "1754997520", "0x5d0fa454c5f44e6bff31abf3e3a593601c2c2a9b133063bd3877ab633a2dfdad", 0, [P("lender", A(lenderA)), P("index", U("2550")), P("amount", U("0")), P("lpRedeemed", U("3010"))])
    handleRemoveQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P1, 234, "1754997520", "0x5d0fa454c5f44e6bff31abf3e3a593601c2c2a9b133063bd3877ab633a2dfdad", 1, [P("oldRate", U("378272384979738")), P("newRate", U("378272384995503"))])
    handleUpdateInterestRate(e)
  }
}

function block236(): void {
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P2)], [T([U("5000000000000000000000"), U("1000000000000000000"), U("1000000000000000000")]), T([U("300561797752808"), U("300561797752808"), U("1000000000000000"), U("60000000000000000")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  {
    const e = changetype<InterestUpdateFailure>(newMockEvent())
    place(e, P2, 236, "127898997532", "0x272189e01388eb83ff1c5427e35a71c63560d7efd0b033da1ada8084fc693f3a", 0, [])
    handleInterestUpdateFailure(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P2, 236, "127898997532", "0x272189e01388eb83ff1c5427e35a71c63560d7efd0b033da1ada8084fc693f3a", 1, [P("oldRate", U("519898258369441167")), P("newRate", U("300561797752808"))])
    handleUpdateInterestRate(e)
  }
}

function block237(): void {
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P2), U("4156")], [U("1000000000000000000"), U("5000000000032938278912"), U("0"), U("5000000000000000000000"), U("1000000000006587656")])
  returns(info1, "bucketInfo", SIG_BUCKET_INFO, [A(P2), U("4200")], [U("802958838110392259"), U("50000000000000000000"), U("0"), U("50000000000000000000"), U("1000000000000000000")])
  returns(P2, "bucketT0Debt", SIG_BUCKET_T0_DEBT, [U("4200")], [U("0")])
  returns(multicall1, "poolDetailsMulticall", SIG_POOL_DETAILS_MULTICALL, [A(P2)], [T([U("5050000000032938278912"), U("1000000000114369024"), U("1000000000000000000")]), T([U("300061185899269"), U("300061185899269"), U("1000000000000000"), U("59405940600466134")]), T([U("0"), U("0"), U("0"), U("0"), U("0")]), T([U("0"), U("0"), U("0"), U("0"), U("0")])])
  returns(multicall1, "poolBalanceDetails", SIG_POOL_BALANCE_DETAILS, [A(P2)], [T([U("300000000034310707200"), U("300000000034310707200"), U("4750000000000000000000"), U("441000001010000000000"), U("5050000000032938278912"), U("0"), U("4750000000000000000000")])])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P2), U("4156"), A(lenderA)], [U("5000000000000000000000"), L(false), U("5000000000000000000000"), U("5000000000032938278911"), U("0")])
  returns(P2, "lenderInfo", SIG_LENDER_INFO, [U("4200"), A(lenderA)], [U("50000000000000000000"), U("127898997544")])
  returns(info1, "lenderPosition", SIG_LENDER_POSITION, [A(P2), U("4200"), A(lenderA)], [U("50000000000000000000"), L(false), U("50000000000000000000"), U("50000000000000000000"), U("0")])
  {
    const e = changetype<AddQuoteToken>(newMockEvent())
    place(e, P2, 237, "127898997544", "0xd4e04a27e620b961bf0e6b387d4118dcb41a1c87ef40db98f2d6073d40d2cdc4", 0, [P("lender", A(lenderA)), P("index", U("4200")), P("amount", U("50000000000000000000")), P("lpAwarded", U("50000000000000000000"))])
    handleAddQuoteToken(e)
  }
  {
    const e = changetype<UpdateInterestRate>(newMockEvent())
    place(e, P2, 237, "127898997544", "0xd4e04a27e620b961bf0e6b387d4118dcb41a1c87ef40db98f2d6073d40d2cdc4", 2, [P("oldRate", U("300561797752808")), P("newRate", U("300061185899269"))])
    handleUpdateInterestRate(e)
  }
}

function expectations(): void {
  assert.fieldEquals("MarkForWithdrawal", "0xe3d04b56f8465b31e8ccdbd59e9b207ef493adbc9fa6e00abf5ea719de31e09201000000", "marker", "0x976ea74026e726554db657fa54763abd0c3a0aa9")
  assert.fieldEquals("MoveLoan", "0x6889402bbd0c7041e001fa0ec3fcf0358c198e73a5b7a7f3e83f3bf81d76653200000000", "fromLoan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000007")
  assert.fieldEquals("MoveLoan", "0x6889402bbd0c7041e001fa0ec3fcf0358c198e73a5b7a7f3e83f3bf81d76653200000000", "toLoan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000008")
  assert.fieldEquals("MoveLoan", "0x6889402bbd0c7041e001fa0ec3fcf0358c198e73a5b7a7f3e83f3bf81d76653200000000", "fromBucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313030")
  assert.fieldEquals("MoveLoan", "0x6889402bbd0c7041e001fa0ec3fcf0358c198e73a5b7a7f3e83f3bf81d76653200000000", "toBucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313030")
  assert.fieldEquals("MarkForWithdrawal", "0x4fe1e27ce17a70c293c09c6e77051439cbae49ad9936c56d72f665c4c66ec3f102000000", "marker", "0x23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f")
  assert.fieldEquals("MarkForWithdrawal", "0x6c616a5a5b7fdbe16a9d8e6120f83eeb470ee18485188c4355366402802aa29a02000000", "marker", "0x70997970c51812dc3a010c7d01b50e0d17dc79c8")
  assert.fieldEquals("ExitRemainderToSurplus", "0x4e82d7519dcff9d4484cb72bf9ee0963cfdc4e8b677bb6d8f21b9d5348eaaf6103000000", "quote", "0.0000005")
  assert.fieldEquals("MarkForWithdrawal", "0x4e82d7519dcff9d4484cb72bf9ee0963cfdc4e8b677bb6d8f21b9d5348eaaf6104000000", "marker", "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc")
  assert.fieldEquals("BucketBankruptcy", "0xecd9131733db62967e31beec820a7251cb045807379a85012b97576cdf046a1c00000000", "lpForfeited", "0.000000000000000054")
  assert.fieldEquals("MarkForWithdrawal", "0x9758a3e649cc77712e347afd379422d217461a96a05837ac2499ad9bceb457a601000000", "marker", "0x70997970c51812dc3a010c7d01b50e0d17dc79c8")
  assert.fieldEquals("RemoveQuoteToken", "0x5d0fa454c5f44e6bff31abf3e3a593601c2c2a9b133063bd3877ab633a2dfdad00000000", "amount", "0")
  assert.fieldEquals("RemoveQuoteToken", "0x5d0fa454c5f44e6bff31abf3e3a593601c2c2a9b133063bd3877ab633a2dfdad00000000", "lpRedeemed", "0.00000000000000301")
  assert.fieldEquals("RemoveQuoteToken", "0x5d0fa454c5f44e6bff31abf3e3a593601c2c2a9b133063bd3877ab633a2dfdad00000000", "isExitClaim", "true")
  assert.entityCount("AddCollateral", 4)
  assert.entityCount("AddQuoteToken", 22)
  assert.entityCount("Approval", 1)
  assert.entityCount("ApprovalForAll", 2)
  assert.entityCount("BucketBankruptcy", 1)
  assert.entityCount("Burn", 2)
  assert.entityCount("DrawDebt", 13)
  assert.entityCount("ExitQueueFunded", 14)
  assert.entityCount("ExitRemainderToSurplus", 1)
  assert.entityCount("Flashloan", 1)
  assert.entityCount("ImproveLoan", 1)
  assert.entityCount("InterestUpdateFailure", 1)
  assert.entityCount("LoanCalled", 3)
  assert.entityCount("LoanClosed", 11)
  assert.entityCount("MarkForWithdrawal", 5)
  assert.entityCount("MarkQuoteForWithdrawal", 0)
  assert.entityCount("MemorializePosition", 7)
  assert.entityCount("Mint", 6)
  assert.entityCount("MoveLiquidity", 3)
  assert.entityCount("MoveLoan", 4)
  assert.entityCount("MoveQuoteToken", 5)
  assert.entityCount("PoolCreated", 4)
  assert.entityCount("RedeemPosition", 3)
  assert.entityCount("RemoveCollateral", 3)
  assert.entityCount("RemoveQuoteToken", 6)
  assert.entityCount("RepayDebt", 6)
  assert.entityCount("SetBorrowerDelegates", 2)
  assert.entityCount("SetExitDelegates", 2)
  assert.entityCount("SurplusAuctionKick", 3)
  assert.entityCount("SurplusAuctionTake", 3)
  assert.entityCount("Transfer", 1)
  assert.entityCount("TransferLP", 14)
  assert.entityCount("UpdateInterestRate", 83)
  assert.fieldEquals("PoolFactory", "0x00000000000000000000000000000000000000f1", "loanTerm", "2592000")
  assert.fieldEquals("PoolFactory", "0x00000000000000000000000000000000000000f1", "poolCount", "3")
  assert.fieldEquals("PoolFactory", "0x00000000000000000000000000000000000000f2", "loanTerm", "604800")
  assert.fieldEquals("PoolFactory", "0x00000000000000000000000000000000000000f2", "poolCount", "1")
  assert.entityCount("PoolFactory", 2)
  assert.entityCount("Token", 4)
  assert.fieldEquals("Token", "0xe7f1725e7734ce288f8367e1bb143e90bb3f0512", "name", "Wrapped Collateral")
  assert.fieldEquals("Token", "0xe7f1725e7734ce288f8367e1bb143e90bb3f0512", "symbol", "WCOL")
  assert.fieldEquals("Token", "0xe7f1725e7734ce288f8367e1bb143e90bb3f0512", "decimals", "18")
  assert.fieldEquals("Token", "0xe7f1725e7734ce288f8367e1bb143e90bb3f0512", "poolCount", "3")
  assert.fieldEquals("Token", "0x9fe46736679d2d9a65f0992f2272de9f3c7fa6e0", "name", "Quote Dollar")
  assert.fieldEquals("Token", "0x9fe46736679d2d9a65f0992f2272de9f3c7fa6e0", "symbol", "QUSD")
  assert.fieldEquals("Token", "0x9fe46736679d2d9a65f0992f2272de9f3c7fa6e0", "decimals", "6")
  assert.fieldEquals("Token", "0x9fe46736679d2d9a65f0992f2272de9f3c7fa6e0", "poolCount", "2")
  assert.fieldEquals("Token", "0xcf7ed3acca5a467e9e704c703e8d87f634fb0fc9", "name", "Eight Decimal Collateral")
  assert.fieldEquals("Token", "0xcf7ed3acca5a467e9e704c703e8d87f634fb0fc9", "symbol", "COL8")
  assert.fieldEquals("Token", "0xcf7ed3acca5a467e9e704c703e8d87f634fb0fc9", "decimals", "8")
  assert.fieldEquals("Token", "0xcf7ed3acca5a467e9e704c703e8d87f634fb0fc9", "poolCount", "1")
  assert.fieldEquals("Token", "0xdc64a140aa3e981100a9beca4e685f962f0cf6c9", "name", "Eighteen Decimal Quote")
  assert.fieldEquals("Token", "0xdc64a140aa3e981100a9beca4e685f962f0cf6c9", "symbol", "Q18")
  assert.fieldEquals("Token", "0xdc64a140aa3e981100a9beca4e685f962f0cf6c9", "decimals", "18")
  assert.fieldEquals("Token", "0xdc64a140aa3e981100a9beca4e685f962f0cf6c9", "poolCount", "2")
  assert.entityCount("Pool", 4)
  assert.fieldEquals("Pool", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3", "factory", "0x00000000000000000000000000000000000000f1")
  assert.fieldEquals("Pool", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3", "loanTerm", "2592000")
  assert.fieldEquals("Pool", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3", "collateralToken", "0xe7f1725e7734ce288f8367e1bb143e90bb3f0512")
  assert.fieldEquals("Pool", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3", "quoteToken", "0x9fe46736679d2d9a65f0992f2272de9f3c7fa6e0")
  assert.fieldEquals("Pool", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3", "pledgedCollateral", "7308.169639010067051902")
  assert.fieldEquals("Pool", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3", "lenderCollateral", "4012.94295060442574522")
  assert.fieldEquals("Pool", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3", "t0debt", "1799.999575637297047859")
  assert.fieldEquals("Pool", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3", "interestUpdateFailures", "0")
  assert.fieldEquals("Pool", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3", "quoteTokenScale", "1000000000000")
  assert.fieldEquals("Pool", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3", "collateralScale", "1")
  assert.fieldEquals("Pool", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3", "quoteTokenFlashloaned", "250")
  assert.fieldEquals("Pool", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3", "collateralFlashloaned", "0")
  assert.fieldEquals("Pool", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3", "quoteSurplusAuction", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c51756f74657c31373533343437313230")
  assert.fieldEquals("SurplusAuction", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c51756f74657c31373533343437313230", "kind", "Quote")
  assert.fieldEquals("SurplusAuction", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c51756f74657c31373533343437313230", "kickTime", "1753447120")
  assert.fieldEquals("SurplusAuction", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c51756f74657c31373533343437313230", "lot", "0.108783666865828009")
  assert.fieldEquals("SurplusAuction", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c51756f74657c31373533343437313230", "lotRemaining", "0.000000666865828009")
  assert.fieldEquals("Pool", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3", "collateralSurplusAuction", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c436f6c6c61746572616c7c31373532373730323834")
  assert.fieldEquals("SurplusAuction", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c436f6c6c61746572616c7c31373532373730323834", "kind", "Collateral")
  assert.fieldEquals("SurplusAuction", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c436f6c6c61746572616c7c31373532373730323834", "kickTime", "1752770284")
  assert.fieldEquals("SurplusAuction", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c436f6c6c61746572616c7c31373532373730323834", "lot", "224.073263292416131341")
  assert.fieldEquals("SurplusAuction", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c436f6c6c61746572616c7c31373532373730323834", "lotRemaining", "0")
  assert.fieldEquals("Pool", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3", "totalAjnaBurned", "0.000099475678139765")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313536", "bucketIndex", "4156")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313536", "bankruptcyTime", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313536", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343135367c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343135367c30", "active", "true")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313536", "t0debt", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313536", "queueHead", "12000")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313536", "queueTail", "12000")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313536", "queueHeadWad", "12000000000000000000000")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313536", "queueTailWad", "12000000000000000000000")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313536", "escrowQuote", "0.000001")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313536", "escrowCollateral", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313030", "bucketIndex", "4100")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313030", "bankruptcyTime", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313030", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c30", "active", "true")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313030", "t0debt", "999.999899891170512487")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313030", "queueHead", "2699.99997325273433894")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313030", "queueTail", "2699.99997325273433894")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313030", "queueHeadWad", "2699999973252734338940")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313030", "queueTailWad", "2699999973252734338940")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313030", "escrowQuote", "2702.459548")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334313030", "escrowCollateral", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323030", "bucketIndex", "4200")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323030", "bankruptcyTime", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323030", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c30", "active", "true")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323030", "t0debt", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323030", "queueHead", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323030", "queueTail", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323030", "queueHeadWad", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323030", "queueTailWad", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323030", "escrowQuote", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323030", "escrowCollateral", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323530", "bucketIndex", "4250")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323530", "bankruptcyTime", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323530", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235307c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235307c30", "active", "true")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323530", "t0debt", "799.999675746126535372")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323530", "queueHead", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323530", "queueTail", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323530", "queueHeadWad", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323530", "queueTailWad", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323530", "escrowQuote", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323530", "escrowCollateral", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323531", "bucketIndex", "4251")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323531", "bankruptcyTime", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323531", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235317c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235317c30", "active", "true")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323531", "t0debt", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323531", "queueHead", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323531", "queueTail", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323531", "queueHeadWad", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323531", "queueTailWad", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323531", "escrowQuote", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323531", "escrowCollateral", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323532", "bucketIndex", "4252")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323532", "bankruptcyTime", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323532", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c30", "active", "true")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323532", "t0debt", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323532", "queueHead", "2.119524408733901132")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323532", "queueTail", "2.119524408733901132")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323532", "queueHeadWad", "2119524408733901132")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323532", "queueTailWad", "2119524408733901132")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323532", "escrowQuote", "1.5")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323532", "escrowCollateral", "1")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323630", "bucketIndex", "4260")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323630", "bankruptcyTime", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323630", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236307c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236307c30", "active", "true")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323630", "t0debt", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323630", "queueHead", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323630", "queueTail", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323630", "queueHeadWad", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323630", "queueTailWad", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323630", "escrowQuote", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323630", "escrowCollateral", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323631", "bucketIndex", "4261")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323631", "bankruptcyTime", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323631", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236317c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236317c30", "active", "true")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323631", "t0debt", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323631", "queueHead", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323631", "queueTail", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323631", "queueHeadWad", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323631", "queueTailWad", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323631", "escrowQuote", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32334323631", "escrowCollateral", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32332353530", "bucketIndex", "2550")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32332353530", "bankruptcyTime", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32332353530", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323323535307c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323323535307c30", "active", "true")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32332353530", "t0debt", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32332353530", "queueHead", "0.00000000000000301")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32332353530", "queueTail", "0.00000000000000301")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32332353530", "queueHeadWad", "3010")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32332353530", "queueTailWad", "3010")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32332353530", "escrowQuote", "0")
  assert.fieldEquals("Bucket", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a32332353530", "escrowCollateral", "0")
  assert.notInStore("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343135367c70997970c51812dc3a010c7d01b50e0d17dc79c8")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343135367c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343135367c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343135367c30", "active", "true")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343135367c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "lender", "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343135367c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "bucketIndex", "4156")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343135367c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "lpb", "4000.000042344853059113")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343135367c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "depositTime", "1750088824")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343135367c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "marked", "false")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c30", "active", "true")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "lender", "0x70997970c51812dc3a010c7d01b50e0d17dc79c8")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "bucketIndex", "4100")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "lpb", "6000")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "depositTime", "1750088836")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "marked", "false")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c30", "active", "true")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "lender", "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "bucketIndex", "4200")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "lpb", "2192.999981718093884225")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "depositTime", "1750091764")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "marked", "false")
  assert.notInStore("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c14dc79964da2c08b23698b3d3cc7ca32193d9955")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c14dc79964da2c08b23698b3d3cc7ca32193d9955", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c30", "active", "true")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c14dc79964da2c08b23698b3d3cc7ca32193d9955", "lender", "0x14dc79964da2c08b23698b3d3cc7ca32193d9955")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c14dc79964da2c08b23698b3d3cc7ca32193d9955", "bucketIndex", "4200")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c14dc79964da2c08b23698b3d3cc7ca32193d9955", "lpb", "299.999972577140826338")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c14dc79964da2c08b23698b3d3cc7ca32193d9955", "depositTime", "1750091536")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c14dc79964da2c08b23698b3d3cc7ca32193d9955", "marked", "false")
  assert.notInStore("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235307c14dc79964da2c08b23698b3d3cc7ca32193d9955")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c30", "active", "true")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "lender", "0x70997970c51812dc3a010c7d01b50e0d17dc79c8")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "bucketIndex", "4200")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "lpb", "0.802958838110392259")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "depositTime", "1750088920")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "marked", "false")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307ca0ee7a142d267c1f36714e4a8f75612f20a79720", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c30", "active", "true")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307ca0ee7a142d267c1f36714e4a8f75612f20a79720", "lender", "0xa0ee7a142d267c1f36714e4a8f75612f20a79720")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307ca0ee7a142d267c1f36714e4a8f75612f20a79720", "bucketIndex", "4200")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307ca0ee7a142d267c1f36714e4a8f75612f20a79720", "lpb", "1007.401479382356150896")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307ca0ee7a142d267c1f36714e4a8f75612f20a79720", "depositTime", "1750091764")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307ca0ee7a142d267c1f36714e4a8f75612f20a79720", "marked", "false")
  assert.notInStore("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235307c3c44cdddb6a900fa2b585dd299e03d12fa4293bc")
  assert.notInStore("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235307ca0ee7a142d267c1f36714e4a8f75612f20a79720")
  assert.notInStore("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c00000000000000000000000000000000000000a1")
  assert.notInStore("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343230307c00000000000000000000000000000000000000a1")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235307c00000000000000000000000000000000000000a1", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235307c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235307c30", "active", "true")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235307c00000000000000000000000000000000000000a1", "lender", "0x00000000000000000000000000000000000000a1")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235307c00000000000000000000000000000000000000a1", "bucketIndex", "4250")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235307c00000000000000000000000000000000000000a1", "lpb", "800.000001901679963211")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235307c00000000000000000000000000000000000000a1", "depositTime", "1750088884")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235307c00000000000000000000000000000000000000a1", "marked", "false")
  assert.notInStore("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343135367c14dc79964da2c08b23698b3d3cc7ca32193d9955")
  assert.notInStore("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343135367c00000000000000000000000000000000000000a1")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c30", "active", "true")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f", "lender", "0x23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f", "bucketIndex", "4100")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f", "lpb", "2699.99997325273433894")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f", "depositTime", "1750088884")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f", "marked", "true")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235317c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235317c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235317c30", "active", "true")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235317c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "lender", "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235317c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "bucketIndex", "4251")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235317c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "lpb", "1.4999995")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235317c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "depositTime", "1753612756")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235317c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "marked", "false")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c30", "active", "true")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "lender", "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "bucketIndex", "4252")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "lpb", "1.5000005")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "depositTime", "1753612756")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "marked", "true")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c70997970c51812dc3a010c7d01b50e0d17dc79c8", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c30", "active", "true")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c70997970c51812dc3a010c7d01b50e0d17dc79c8", "lender", "0x70997970c51812dc3a010c7d01b50e0d17dc79c8")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c70997970c51812dc3a010c7d01b50e0d17dc79c8", "bucketIndex", "4252")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c70997970c51812dc3a010c7d01b50e0d17dc79c8", "lpb", "0.619523908733901132")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c70997970c51812dc3a010c7d01b50e0d17dc79c8", "depositTime", "1753612780")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c70997970c51812dc3a010c7d01b50e0d17dc79c8", "marked", "true")
  assert.notInStore("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236307c23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236307c00000000000000000000000000000000000000a1", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236307c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236307c30", "active", "true")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236307c00000000000000000000000000000000000000a1", "lender", "0x00000000000000000000000000000000000000a1")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236307c00000000000000000000000000000000000000a1", "bucketIndex", "4260")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236307c00000000000000000000000000000000000000a1", "lpb", "350")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236307c00000000000000000000000000000000000000a1", "depositTime", "1754997436")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236307c00000000000000000000000000000000000000a1", "marked", "false")
  assert.notInStore("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236307c14dc79964da2c08b23698b3d3cc7ca32193d9955")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236317c00000000000000000000000000000000000000a1", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236317c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236317c30", "active", "true")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236317c00000000000000000000000000000000000000a1", "lender", "0x00000000000000000000000000000000000000a1")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236317c00000000000000000000000000000000000000a1", "bucketIndex", "4261")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236317c00000000000000000000000000000000000000a1", "lpb", "200")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236317c00000000000000000000000000000000000000a1", "depositTime", "1754997436")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236317c00000000000000000000000000000000000000a1", "marked", "false")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323323535307c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323323535307c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323323535307c30", "active", "true")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323323535307c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "lender", "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323323535307c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "bucketIndex", "2550")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323323535307c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "lpb", "1000")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323323535307c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "depositTime", "1754997484")
  assert.fieldEquals("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323323535307c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "marked", "false")
  assert.notInStore("Lend", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323323535307c70997970c51812dc3a010c7d01b50e0d17dc79c8")
  assert.notInStore("ExitQueuePlace", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343135367c70997970c51812dc3a010c7d01b50e0d17dc79c8")
  assert.fieldEquals("ExitQueuePlace", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f", "queueStartWad", "0")
  assert.fieldEquals("ExitQueuePlace", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343130307c23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f", "lpbWad", "2699999973252734338940")
  assert.fieldEquals("ExitQueuePlace", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c70997970c51812dc3a010c7d01b50e0d17dc79c8", "queueStartWad", "0")
  assert.fieldEquals("ExitQueuePlace", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c70997970c51812dc3a010c7d01b50e0d17dc79c8", "lpbWad", "619523908733901132")
  assert.fieldEquals("ExitQueuePlace", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "queueStartWad", "619523908733901132")
  assert.fieldEquals("ExitQueuePlace", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235327c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "lpbWad", "1500000500000000000")
  assert.notInStore("ExitQueuePlace", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323323535307c70997970c51812dc3a010c7d01b50e0d17dc79c8")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "loanId", "0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "borrower", "0x90f79bf6eb2c4f870365e785982e1f101e93b906")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "counter", "1")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "status", "Closed")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "t0debt", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "collateralPledged", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "t0Tp", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "inflatorAtDraw", "1")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "call", "0xc2b7e4621264c27449080ce330c8188ad9b30a1ebefb3e30469bbfb198409e4002000000")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "loanId", "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "borrower", "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "counter", "2")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "status", "DebtFree")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "t0debt", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "collateralPledged", "1041.433324491196140975")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "t0Tp", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "bucketIndex", "4156")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "expiry", "1752683008")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "inflatorAtDraw", "1.000000006942539901")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "call", "0xec6d1b849b29ff964b3c2194d818130f34f4a4dc7fd52d3326303597da8c67cf02000000")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000003", "loanId", "0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000003")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000003", "borrower", "0x90f79bf6eb2c4f870365e785982e1f101e93b906")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000003", "counter", "3")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000003", "status", "Closed")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000003", "t0debt", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000003", "collateralPledged", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000003", "t0Tp", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000003", "inflatorAtDraw", "1.000000015767460325")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000004", "loanId", "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000004")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000004", "borrower", "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000004", "counter", "4")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000004", "status", "Closed")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000004", "t0debt", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000004", "collateralPledged", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000004", "t0Tp", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000004", "inflatorAtDraw", "1.000000025062891954")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000005", "loanId", "0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000005")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000005", "borrower", "0x90f79bf6eb2c4f870365e785982e1f101e93b906")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000005", "counter", "5")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000005", "status", "Closed")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000005", "t0debt", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000005", "collateralPledged", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000005", "t0Tp", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000005", "inflatorAtDraw", "1.000000055772538343")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000006", "loanId", "0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000006")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000006", "borrower", "0x90f79bf6eb2c4f870365e785982e1f101e93b906")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000006", "counter", "6")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000006", "status", "Active")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000006", "t0debt", "499.999927777438128699")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000006", "collateralPledged", "595.695084004144434409")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000006", "t0Tp", "0.88132324449845124")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000006", "bucketIndex", "4100")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000006", "expiry", "1752683164")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000006", "inflatorAtDraw", "1.000000144445144607")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000007", "loanId", "0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000007")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000007", "borrower", "0x90f79bf6eb2c4f870365e785982e1f101e93b906")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000007", "counter", "7")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000007", "status", "Closed")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000007", "t0debt", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000007", "collateralPledged", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000007", "t0Tp", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000007", "inflatorAtDraw", "1.000000156135194304")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000007", "movedFrom", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000005")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000008", "loanId", "0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000008")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000008", "borrower", "0x90f79bf6eb2c4f870365e785982e1f101e93b906")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000008", "counter", "8")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000008", "status", "Active")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000008", "t0debt", "499.999972113732383788")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000008", "collateralPledged", "787.500001000000000001")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000008", "t0Tp", "0.666666628638415714")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000008", "bucketIndex", "4100")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000008", "expiry", "1752683188")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000008", "inflatorAtDraw", "1.000000168001245642")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000008", "movedFrom", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000007")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000009", "loanId", "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000009")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000009", "borrower", "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000009", "counter", "9")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000009", "status", "DebtFree")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000009", "t0debt", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000009", "collateralPledged", "3138.39250681054786479")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000009", "t0Tp", "0")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000009", "bucketIndex", "4100")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000009", "expiry", "1752683212")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000009", "inflatorAtDraw", "1.000000191733096323")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000009", "movedFrom", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000004")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a6500000000000000000000000a", "loanId", "0x15d34aaf54267db7d7c367839aaf71a00a2c6a6500000000000000000000000a")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a6500000000000000000000000a", "borrower", "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a6500000000000000000000000a", "counter", "10")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a6500000000000000000000000a", "status", "Active")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a6500000000000000000000000a", "t0debt", "799.999675746126535372")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a6500000000000000000000000a", "collateralPledged", "1745.148722704178611727")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a6500000000000000000000000a", "t0Tp", "0.481334139953309754")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a6500000000000000000000000a", "bucketIndex", "4250")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a6500000000000000000000000a", "expiry", "1752683428")
  assert.fieldEquals("Loan", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c15d34aaf54267db7d7c367839aaf71a00a2c6a6500000000000000000000000a", "inflatorAtDraw", "1.000000405317506113")
  assert.fieldEquals("Pool", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3", "loansCount", "3")
  assert.fieldEquals("BorrowerDelegate", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b9067c976ea74026e726554db657fa54763abd0c3a0aa9", "delegate", "0x976ea74026e726554db657fa54763abd0c3a0aa9")
  assert.notInStore("BorrowerDelegate", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c90f79bf6eb2c4f870365e785982e1f101e93b9067ca0ee7a142d267c1f36714e4a8f75612f20a79720")
  assert.fieldEquals("ExitDelegate", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c70997970c51812dc3a010c7d01b50e0d17dc79c87c976ea74026e726554db657fa54763abd0c3a0aa9", "lender", "0x70997970c51812dc3a010c7d01b50e0d17dc79c8")
  assert.fieldEquals("ExitDelegate", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c70997970c51812dc3a010c7d01b50e0d17dc79c87c976ea74026e726554db657fa54763abd0c3a0aa9", "delegate", "0x976ea74026e726554db657fa54763abd0c3a0aa9")
  assert.notInStore("ExitDelegate", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c70997970c51812dc3a010c7d01b50e0d17dc79c87ca0ee7a142d267c1f36714e4a8f75612f20a79720")
  assert.notInStore("LPTransferor", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c3c44cdddb6a900fa2b585dd299e03d12fa4293bc7c976ea74026e726554db657fa54763abd0c3a0aa9")
  assert.fieldEquals("LPTransferor", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c3c44cdddb6a900fa2b585dd299e03d12fa4293bc7c9965507d1a55bcc2695c58ba16fb37d819b0a4dc", "lender", "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc")
  assert.fieldEquals("LPTransferor", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c3c44cdddb6a900fa2b585dd299e03d12fa4293bc7c9965507d1a55bcc2695c58ba16fb37d819b0a4dc", "transferor", "0x9965507d1a55bcc2695c58ba16fb37d819b0a4dc")
  assert.fieldEquals("LPTransferor", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c14dc79964da2c08b23698b3d3cc7ca32193d99557c00000000000000000000000000000000000000a1", "lender", "0x14dc79964da2c08b23698b3d3cc7ca32193d9955")
  assert.fieldEquals("LPTransferor", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c14dc79964da2c08b23698b3d3cc7ca32193d99557c00000000000000000000000000000000000000a1", "transferor", "0x00000000000000000000000000000000000000a1")
  assert.fieldEquals("LPTransferor", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f7c00000000000000000000000000000000000000a1", "lender", "0x23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f")
  assert.fieldEquals("LPTransferor", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f7c00000000000000000000000000000000000000a1", "transferor", "0x00000000000000000000000000000000000000a1")
  assert.notInStore("LPAllowance", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c3c44cdddb6a900fa2b585dd299e03d12fa4293bc7ca0ee7a142d267c1f36714e4a8f75612f20a797207c34323030")
  assert.notInStore("LPAllowance", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c3c44cdddb6a900fa2b585dd299e03d12fa4293bc7ca0ee7a142d267c1f36714e4a8f75612f20a797207c31303939353131363237373736")
  assert.notInStore("LPAllowance", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c3c44cdddb6a900fa2b585dd299e03d12fa4293bc7ca0ee7a142d267c1f36714e4a8f75612f20a797207c34323530")
  assert.fieldEquals("LPAllowance", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c3c44cdddb6a900fa2b585dd299e03d12fa4293bc7c9965507d1a55bcc2695c58ba16fb37d819b0a4dc7c34323030", "amountWad", "12500000000000000000")
  assert.fieldEquals("LPAllowance", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c3c44cdddb6a900fa2b585dd299e03d12fa4293bc7c9965507d1a55bcc2695c58ba16fb37d819b0a4dc7c34323030", "index", "4200")
  assert.notInStore("LPAllowance", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c14dc79964da2c08b23698b3d3cc7ca32193d99557c00000000000000000000000000000000000000a17c34313030")
  assert.notInStore("LPAllowance", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c14dc79964da2c08b23698b3d3cc7ca32193d99557c00000000000000000000000000000000000000a17c34323030")
  assert.notInStore("LPAllowance", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c14dc79964da2c08b23698b3d3cc7ca32193d99557c00000000000000000000000000000000000000a17c34323530")
  assert.notInStore("LPAllowance", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c14dc79964da2c08b23698b3d3cc7ca32193d99557c00000000000000000000000000000000000000a17c34313536")
  assert.notInStore("LPAllowance", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c00000000000000000000000000000000000000a17c23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f7c34313030")
  assert.notInStore("LPAllowance", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c00000000000000000000000000000000000000a17c14dc79964da2c08b23698b3d3cc7ca32193d99557c34323030")
  assert.notInStore("LPAllowance", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f7c00000000000000000000000000000000000000a17c34323630")
  assert.notInStore("LPAllowance", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a37c14dc79964da2c08b23698b3d3cc7ca32193d99557c00000000000000000000000000000000000000a17c34323630")
  assert.fieldEquals("Pool", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b", "factory", "0x00000000000000000000000000000000000000f1")
  assert.fieldEquals("Pool", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b", "loanTerm", "2592000")
  assert.fieldEquals("Pool", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b", "collateralToken", "0xcf7ed3acca5a467e9e704c703e8d87f634fb0fc9")
  assert.fieldEquals("Pool", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b", "quoteToken", "0xdc64a140aa3e981100a9beca4e685f962f0cf6c9")
  assert.fieldEquals("Pool", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b", "pledgedCollateral", "441.00000101")
  assert.fieldEquals("Pool", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b", "lenderCollateral", "0")
  assert.fieldEquals("Pool", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b", "t0debt", "300")
  assert.fieldEquals("Pool", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b", "interestUpdateFailures", "1")
  assert.fieldEquals("Pool", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b", "quoteTokenScale", "1")
  assert.fieldEquals("Pool", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b", "collateralScale", "10000000000")
  assert.fieldEquals("Pool", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b", "quoteTokenFlashloaned", "0")
  assert.fieldEquals("Pool", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b", "collateralFlashloaned", "0")
  assert.fieldEquals("Pool", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b", "totalAjnaBurned", "0")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334313536", "bucketIndex", "4156")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334313536", "bankruptcyTime", "0")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334313536", "epoch", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343135367c30")
  assert.fieldEquals("BucketEpoch", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343135367c30", "active", "true")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334313536", "t0debt", "300")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334313536", "queueHead", "0")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334313536", "queueTail", "0")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334313536", "queueHeadWad", "0")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334313536", "queueTailWad", "0")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334313536", "escrowQuote", "0")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334313536", "escrowCollateral", "0")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334323030", "bucketIndex", "4200")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334323030", "bankruptcyTime", "0")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334323030", "epoch", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343230307c30")
  assert.fieldEquals("BucketEpoch", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343230307c30", "active", "true")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334323030", "t0debt", "0")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334323030", "queueHead", "0")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334323030", "queueTail", "0")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334323030", "queueHeadWad", "0")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334323030", "queueTailWad", "0")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334323030", "escrowQuote", "0")
  assert.fieldEquals("Bucket", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b2334323030", "escrowCollateral", "0")
  assert.fieldEquals("Lend", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343135367c70997970c51812dc3a010c7d01b50e0d17dc79c8", "epoch", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343135367c30")
  assert.fieldEquals("BucketEpoch", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343135367c30", "active", "true")
  assert.fieldEquals("Lend", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343135367c70997970c51812dc3a010c7d01b50e0d17dc79c8", "lender", "0x70997970c51812dc3a010c7d01b50e0d17dc79c8")
  assert.fieldEquals("Lend", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343135367c70997970c51812dc3a010c7d01b50e0d17dc79c8", "bucketIndex", "4156")
  assert.fieldEquals("Lend", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343135367c70997970c51812dc3a010c7d01b50e0d17dc79c8", "lpb", "5000")
  assert.fieldEquals("Lend", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343135367c70997970c51812dc3a010c7d01b50e0d17dc79c8", "depositTime", "1750088968")
  assert.fieldEquals("Lend", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343135367c70997970c51812dc3a010c7d01b50e0d17dc79c8", "marked", "false")
  assert.notInStore("Lend", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343135367ca0ee7a142d267c1f36714e4a8f75612f20a79720")
  assert.fieldEquals("Lend", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343230307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "epoch", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343230307c30")
  assert.fieldEquals("BucketEpoch", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343230307c30", "active", "true")
  assert.fieldEquals("Lend", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343230307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "lender", "0x70997970c51812dc3a010c7d01b50e0d17dc79c8")
  assert.fieldEquals("Lend", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343230307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "bucketIndex", "4200")
  assert.fieldEquals("Lend", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343230307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "lpb", "50")
  assert.fieldEquals("Lend", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343230307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "depositTime", "127898997544")
  assert.fieldEquals("Lend", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b23343230307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "marked", "false")
  assert.fieldEquals("Loan", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b7c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000001", "loanId", "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000001")
  assert.fieldEquals("Loan", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b7c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000001", "borrower", "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65")
  assert.fieldEquals("Loan", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b7c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000001", "counter", "1")
  assert.fieldEquals("Loan", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b7c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000001", "status", "Closed")
  assert.fieldEquals("Loan", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b7c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000001", "t0debt", "0")
  assert.fieldEquals("Loan", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b7c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000001", "collateralPledged", "0")
  assert.fieldEquals("Loan", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b7c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000001", "t0Tp", "0")
  assert.assertNull(store.get("Loan", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b7c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000001")!.get("inflatorAtDraw"))
  assert.fieldEquals("Loan", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b7c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "loanId", "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002")
  assert.fieldEquals("Loan", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b7c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "borrower", "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65")
  assert.fieldEquals("Loan", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b7c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "counter", "2")
  assert.fieldEquals("Loan", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b7c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "status", "Active")
  assert.fieldEquals("Loan", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b7c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "t0debt", "300")
  assert.fieldEquals("Loan", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b7c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "collateralPledged", "441.00000101")
  assert.fieldEquals("Loan", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b7c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "t0Tp", "0.714285712649821838")
  assert.fieldEquals("Loan", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b7c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "bucketIndex", "4156")
  assert.fieldEquals("Loan", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b7c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "expiry", "1752683776")
  assert.fieldEquals("Loan", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b7c15d34aaf54267db7d7c367839aaf71a00a2c6a65000000000000000000000002", "inflatorAtDraw", "1")
  assert.fieldEquals("Pool", "0xad4e198623a5e2723e19e4d4a6ecf72b1d19fe4b", "loansCount", "1")
  assert.fieldEquals("Pool", "0xa12ffa0b9f159bb4c54bce579611927addc51610", "factory", "0x00000000000000000000000000000000000000f2")
  assert.fieldEquals("Pool", "0xa12ffa0b9f159bb4c54bce579611927addc51610", "loanTerm", "604800")
  assert.fieldEquals("Pool", "0xa12ffa0b9f159bb4c54bce579611927addc51610", "collateralToken", "0xe7f1725e7734ce288f8367e1bb143e90bb3f0512")
  assert.fieldEquals("Pool", "0xa12ffa0b9f159bb4c54bce579611927addc51610", "quoteToken", "0x9fe46736679d2d9a65f0992f2272de9f3c7fa6e0")
  assert.fieldEquals("Pool", "0xa12ffa0b9f159bb4c54bce579611927addc51610", "pledgedCollateral", "210.000001000000000001")
  assert.fieldEquals("Pool", "0xa12ffa0b9f159bb4c54bce579611927addc51610", "lenderCollateral", "0")
  assert.fieldEquals("Pool", "0xa12ffa0b9f159bb4c54bce579611927addc51610", "t0debt", "100")
  assert.fieldEquals("Pool", "0xa12ffa0b9f159bb4c54bce579611927addc51610", "interestUpdateFailures", "0")
  assert.fieldEquals("Pool", "0xa12ffa0b9f159bb4c54bce579611927addc51610", "quoteTokenScale", "1000000000000")
  assert.fieldEquals("Pool", "0xa12ffa0b9f159bb4c54bce579611927addc51610", "collateralScale", "1")
  assert.fieldEquals("Pool", "0xa12ffa0b9f159bb4c54bce579611927addc51610", "quoteTokenFlashloaned", "0")
  assert.fieldEquals("Pool", "0xa12ffa0b9f159bb4c54bce579611927addc51610", "collateralFlashloaned", "0")
  assert.fieldEquals("Pool", "0xa12ffa0b9f159bb4c54bce579611927addc51610", "totalAjnaBurned", "0")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334313536", "bucketIndex", "4156")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334313536", "bankruptcyTime", "0")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334313536", "epoch", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c30")
  assert.fieldEquals("BucketEpoch", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c30", "active", "true")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334313536", "t0debt", "100")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334313536", "queueHead", "0")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334313536", "queueTail", "0")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334313536", "queueHeadWad", "0")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334313536", "queueTailWad", "0")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334313536", "escrowQuote", "0")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334313536", "escrowCollateral", "0")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334323030", "bucketIndex", "4200")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334323030", "bankruptcyTime", "0")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334323030", "epoch", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343230307c30")
  assert.fieldEquals("BucketEpoch", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343230307c30", "active", "true")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334323030", "t0debt", "0")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334323030", "queueHead", "0")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334323030", "queueTail", "0")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334323030", "queueHeadWad", "0")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334323030", "queueTailWad", "0")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334323030", "escrowQuote", "0")
  assert.fieldEquals("Bucket", "0xa12ffa0b9f159bb4c54bce579611927addc516102334323030", "escrowCollateral", "0")
  assert.notInStore("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c70997970c51812dc3a010c7d01b50e0d17dc79c8")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "epoch", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c30")
  assert.fieldEquals("BucketEpoch", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c30", "active", "true")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "lender", "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "bucketIndex", "4156")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "lpb", "400")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "depositTime", "1750000312")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "marked", "false")
  assert.notInStore("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343230307ca0ee7a142d267c1f36714e4a8f75612f20a79720")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343230307c00000000000000000000000000000000000000a2", "epoch", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343230307c30")
  assert.fieldEquals("BucketEpoch", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343230307c30", "active", "true")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343230307c00000000000000000000000000000000000000a2", "lender", "0x00000000000000000000000000000000000000a2")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343230307c00000000000000000000000000000000000000a2", "bucketIndex", "4200")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343230307c00000000000000000000000000000000000000a2", "lpb", "300")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343230307c00000000000000000000000000000000000000a2", "depositTime", "1750000360")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343230307c00000000000000000000000000000000000000a2", "marked", "false")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c9965507d1a55bcc2695c58ba16fb37d819b0a4dc", "epoch", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c30")
  assert.fieldEquals("BucketEpoch", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c30", "active", "true")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c9965507d1a55bcc2695c58ba16fb37d819b0a4dc", "lender", "0x9965507d1a55bcc2695c58ba16fb37d819b0a4dc")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c9965507d1a55bcc2695c58ba16fb37d819b0a4dc", "bucketIndex", "4156")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c9965507d1a55bcc2695c58ba16fb37d819b0a4dc", "lpb", "10")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c9965507d1a55bcc2695c58ba16fb37d819b0a4dc", "depositTime", "1750000276")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c9965507d1a55bcc2695c58ba16fb37d819b0a4dc", "marked", "false")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c976ea74026e726554db657fa54763abd0c3a0aa9", "epoch", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c30")
  assert.fieldEquals("BucketEpoch", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c30", "active", "true")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c976ea74026e726554db657fa54763abd0c3a0aa9", "lender", "0x976ea74026e726554db657fa54763abd0c3a0aa9")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c976ea74026e726554db657fa54763abd0c3a0aa9", "bucketIndex", "4156")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c976ea74026e726554db657fa54763abd0c3a0aa9", "lpb", "10")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c976ea74026e726554db657fa54763abd0c3a0aa9", "depositTime", "1750000276")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c976ea74026e726554db657fa54763abd0c3a0aa9", "marked", "false")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c00000000000000000000000000000000000000a2", "epoch", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c30")
  assert.fieldEquals("BucketEpoch", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c30", "active", "true")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c00000000000000000000000000000000000000a2", "lender", "0x00000000000000000000000000000000000000a2")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c00000000000000000000000000000000000000a2", "bucketIndex", "4156")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c00000000000000000000000000000000000000a2", "lpb", "1229.999281181373667418")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c00000000000000000000000000000000000000a2", "depositTime", "1750090792")
  assert.fieldEquals("Lend", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c00000000000000000000000000000000000000a2", "marked", "false")
  assert.fieldEquals("Loan", "0xa12ffa0b9f159bb4c54bce579611927addc516107ca0ee7a142d267c1f36714e4a8f75612f20a79720000000000000000000000001", "loanId", "0xa0ee7a142d267c1f36714e4a8f75612f20a79720000000000000000000000001")
  assert.fieldEquals("Loan", "0xa12ffa0b9f159bb4c54bce579611927addc516107ca0ee7a142d267c1f36714e4a8f75612f20a79720000000000000000000000001", "borrower", "0xa0ee7a142d267c1f36714e4a8f75612f20a79720")
  assert.fieldEquals("Loan", "0xa12ffa0b9f159bb4c54bce579611927addc516107ca0ee7a142d267c1f36714e4a8f75612f20a79720000000000000000000000001", "counter", "1")
  assert.fieldEquals("Loan", "0xa12ffa0b9f159bb4c54bce579611927addc516107ca0ee7a142d267c1f36714e4a8f75612f20a79720000000000000000000000001", "status", "Active")
  assert.fieldEquals("Loan", "0xa12ffa0b9f159bb4c54bce579611927addc516107ca0ee7a142d267c1f36714e4a8f75612f20a79720000000000000000000000001", "t0debt", "100")
  assert.fieldEquals("Loan", "0xa12ffa0b9f159bb4c54bce579611927addc516107ca0ee7a142d267c1f36714e4a8f75612f20a79720000000000000000000000001", "collateralPledged", "210.000001000000000001")
  assert.fieldEquals("Loan", "0xa12ffa0b9f159bb4c54bce579611927addc516107ca0ee7a142d267c1f36714e4a8f75612f20a79720000000000000000000000001", "t0Tp", "0.499999997619047631")
  assert.fieldEquals("Loan", "0xa12ffa0b9f159bb4c54bce579611927addc516107ca0ee7a142d267c1f36714e4a8f75612f20a79720000000000000000000000001", "bucketIndex", "4156")
  assert.fieldEquals("Loan", "0xa12ffa0b9f159bb4c54bce579611927addc516107ca0ee7a142d267c1f36714e4a8f75612f20a79720000000000000000000000001", "expiry", "1750607032")
  assert.fieldEquals("Loan", "0xa12ffa0b9f159bb4c54bce579611927addc516107ca0ee7a142d267c1f36714e4a8f75612f20a79720000000000000000000000001", "inflatorAtDraw", "1")
  assert.fieldEquals("Pool", "0xa12ffa0b9f159bb4c54bce579611927addc51610", "loansCount", "1")
  assert.notInStore("LPAllowance", "0xa12ffa0b9f159bb4c54bce579611927addc516107ca0ee7a142d267c1f36714e4a8f75612f20a797207c00000000000000000000000000000000000000a27c34323030")
  assert.notInStore("LPAllowance", "0xa12ffa0b9f159bb4c54bce579611927addc516107c70997970c51812dc3a010c7d01b50e0d17dc79c87c9965507d1a55bcc2695c58ba16fb37d819b0a4dc7c34313536")
  assert.notInStore("LPAllowance", "0xa12ffa0b9f159bb4c54bce579611927addc516107c70997970c51812dc3a010c7d01b50e0d17dc79c87c976ea74026e726554db657fa54763abd0c3a0aa97c34313536")
  assert.notInStore("LPAllowance", "0xa12ffa0b9f159bb4c54bce579611927addc516107c70997970c51812dc3a010c7d01b50e0d17dc79c87c00000000000000000000000000000000000000a27c34313536")
  assert.fieldEquals("Pool", "0x400890feb77e0e555d02f8969ca00850f65b96d2", "factory", "0x00000000000000000000000000000000000000f1")
  assert.fieldEquals("Pool", "0x400890feb77e0e555d02f8969ca00850f65b96d2", "loanTerm", "2592000")
  assert.fieldEquals("Pool", "0x400890feb77e0e555d02f8969ca00850f65b96d2", "collateralToken", "0xe7f1725e7734ce288f8367e1bb143e90bb3f0512")
  assert.fieldEquals("Pool", "0x400890feb77e0e555d02f8969ca00850f65b96d2", "quoteToken", "0xdc64a140aa3e981100a9beca4e685f962f0cf6c9")
  assert.fieldEquals("Pool", "0x400890feb77e0e555d02f8969ca00850f65b96d2", "pledgedCollateral", "1000000")
  assert.fieldEquals("Pool", "0x400890feb77e0e555d02f8969ca00850f65b96d2", "lenderCollateral", "0")
  assert.fieldEquals("Pool", "0x400890feb77e0e555d02f8969ca00850f65b96d2", "t0debt", "19900")
  assert.fieldEquals("Pool", "0x400890feb77e0e555d02f8969ca00850f65b96d2", "interestUpdateFailures", "0")
  assert.fieldEquals("Pool", "0x400890feb77e0e555d02f8969ca00850f65b96d2", "quoteTokenScale", "1")
  assert.fieldEquals("Pool", "0x400890feb77e0e555d02f8969ca00850f65b96d2", "collateralScale", "1")
  assert.fieldEquals("Pool", "0x400890feb77e0e555d02f8969ca00850f65b96d2", "quoteTokenFlashloaned", "0")
  assert.fieldEquals("Pool", "0x400890feb77e0e555d02f8969ca00850f65b96d2", "collateralFlashloaned", "0")
  assert.fieldEquals("Pool", "0x400890feb77e0e555d02f8969ca00850f65b96d2", "totalAjnaBurned", "0")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313030", "bucketIndex", "4100")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313030", "bankruptcyTime", "0")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313030", "epoch", "0x400890feb77e0e555d02f8969ca00850f65b96d223343130307c30")
  assert.fieldEquals("BucketEpoch", "0x400890feb77e0e555d02f8969ca00850f65b96d223343130307c30", "active", "true")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313030", "t0debt", "19900")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313030", "queueHead", "0")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313030", "queueTail", "0")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313030", "queueHeadWad", "0")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313030", "queueTailWad", "0")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313030", "escrowQuote", "0")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313030", "escrowCollateral", "0")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313536", "bucketIndex", "4156")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313536", "bankruptcyTime", "1754997352")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313536", "epoch", "0x400890feb77e0e555d02f8969ca00850f65b96d223343135367c323230")
  assert.fieldEquals("BucketEpoch", "0x400890feb77e0e555d02f8969ca00850f65b96d223343135367c323230", "active", "true")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313536", "t0debt", "0")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313536", "queueHead", "0")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313536", "queueTail", "0")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313536", "queueHeadWad", "0")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313536", "queueTailWad", "0")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313536", "escrowQuote", "0")
  assert.fieldEquals("Bucket", "0x400890feb77e0e555d02f8969ca00850f65b96d22334313536", "escrowCollateral", "0")
  assert.fieldEquals("Lend", "0x400890feb77e0e555d02f8969ca00850f65b96d223343130307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "epoch", "0x400890feb77e0e555d02f8969ca00850f65b96d223343130307c30")
  assert.fieldEquals("BucketEpoch", "0x400890feb77e0e555d02f8969ca00850f65b96d223343130307c30", "active", "true")
  assert.fieldEquals("Lend", "0x400890feb77e0e555d02f8969ca00850f65b96d223343130307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "lender", "0x70997970c51812dc3a010c7d01b50e0d17dc79c8")
  assert.fieldEquals("Lend", "0x400890feb77e0e555d02f8969ca00850f65b96d223343130307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "bucketIndex", "4100")
  assert.fieldEquals("Lend", "0x400890feb77e0e555d02f8969ca00850f65b96d223343130307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "lpb", "20000")
  assert.fieldEquals("Lend", "0x400890feb77e0e555d02f8969ca00850f65b96d223343130307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "depositTime", "1753612876")
  assert.fieldEquals("Lend", "0x400890feb77e0e555d02f8969ca00850f65b96d223343130307c70997970c51812dc3a010c7d01b50e0d17dc79c8", "marked", "false")
  assert.notInStore("Lend", "0x400890feb77e0e555d02f8969ca00850f65b96d223343135367c70997970c51812dc3a010c7d01b50e0d17dc79c8")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "loanId", "0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "borrower", "0x90f79bf6eb2c4f870365e785982e1f101e93b906")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "counter", "1")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "status", "Active")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "t0debt", "19900")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "collateralPledged", "1000000")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "t0Tp", "0.020895")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "bucketIndex", "4100")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "expiry", "1756206700")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000001", "inflatorAtDraw", "1")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000002", "loanId", "0x90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000002")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000002", "borrower", "0x90f79bf6eb2c4f870365e785982e1f101e93b906")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000002", "counter", "2")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000002", "status", "Closed")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000002", "t0debt", "0")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000002", "collateralPledged", "0")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000002", "t0Tp", "0")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000002", "inflatorAtDraw", "1.000000758765428217")
  assert.fieldEquals("Loan", "0x400890feb77e0e555d02f8969ca00850f65b96d27c90f79bf6eb2c4f870365e785982e1f101e93b906000000000000000000000002", "call", "0x4349523980add991176191e1eed30642fbb66652123e0492755e9a6d8c031dfc01000000")
  assert.fieldEquals("Pool", "0x400890feb77e0e555d02f8969ca00850f65b96d2", "loansCount", "1")
  assert.entityCount("Lend", 22)
  assert.entityCount("ExitQueuePlace", 3)
  assert.entityCount("Loan", 15)
  assert.entityCount("BorrowerDelegate", 1)
  assert.entityCount("ExitDelegate", 1)
  assert.entityCount("LPTransferor", 3)
  assert.entityCount("LPAllowance", 1)
  assert.entityCount("SurplusAuction", 3)
  assert.entityCount("PositionManager", 2)
  assert.fieldEquals("Position", "0x00000000000000000000000000000000000000a27c31", "positionManager", "0x00000000000000000000000000000000000000a2")
  assert.fieldEquals("Position", "0x00000000000000000000000000000000000000a27c31", "tokenId", "1")
  assert.fieldEquals("Position", "0x00000000000000000000000000000000000000a27c31", "pool", "0xa12ffa0b9f159bb4c54bce579611927addc51610")
  assert.fieldEquals("Position", "0x00000000000000000000000000000000000000a27c31", "owner", "0xa0ee7a142d267c1f36714e4a8f75612f20a79720")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a27c317c34323030", "epoch", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343230307c30")
  assert.fieldEquals("BucketEpoch", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343230307c30", "active", "true")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a27c317c34323030", "position", "0x00000000000000000000000000000000000000a27c31")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a27c317c34323030", "bucketIndex", "4200")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a27c317c34323030", "lpb", "300")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a27c317c34323030", "depositTime", "1750000360")
  assert.fieldEquals("Position", "0x00000000000000000000000000000000000000a27c32", "positionManager", "0x00000000000000000000000000000000000000a2")
  assert.fieldEquals("Position", "0x00000000000000000000000000000000000000a27c32", "tokenId", "2")
  assert.fieldEquals("Position", "0x00000000000000000000000000000000000000a27c32", "pool", "0xa12ffa0b9f159bb4c54bce579611927addc51610")
  assert.fieldEquals("Position", "0x00000000000000000000000000000000000000a27c32", "owner", "0x70997970c51812dc3a010c7d01b50e0d17dc79c8")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a27c327c34313536", "epoch", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c30")
  assert.fieldEquals("BucketEpoch", "0xa12ffa0b9f159bb4c54bce579611927addc5161023343135367c30", "active", "true")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a27c327c34313536", "position", "0x00000000000000000000000000000000000000a27c32")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a27c327c34313536", "bucketIndex", "4156")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a27c327c34313536", "lpb", "1229.999281181373667418")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a27c327c34313536", "depositTime", "1750090792")
  assert.fieldEquals("PositionManager", "0x00000000000000000000000000000000000000a2", "factory", "0x00000000000000000000000000000000000000f2")
  assert.fieldEquals("PositionManager", "0x00000000000000000000000000000000000000a2", "positionCount", "2")
  assert.fieldEquals("Position", "0x00000000000000000000000000000000000000a17c31", "positionManager", "0x00000000000000000000000000000000000000a1")
  assert.fieldEquals("Position", "0x00000000000000000000000000000000000000a17c31", "tokenId", "1")
  assert.fieldEquals("Position", "0x00000000000000000000000000000000000000a17c31", "pool", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3")
  assert.fieldEquals("Position", "0x00000000000000000000000000000000000000a17c31", "owner", "0x23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f")
  assert.notInStore("PositionLend", "0x00000000000000000000000000000000000000a17c317c34313030")
  assert.notInStore("PositionLend", "0x00000000000000000000000000000000000000a17c317c34323030")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a17c317c34323530", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235307c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343235307c30", "active", "true")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a17c317c34323530", "position", "0x00000000000000000000000000000000000000a17c31")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a17c317c34323530", "bucketIndex", "4250")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a17c317c34323530", "lpb", "800.000001901679963211")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a17c317c34323530", "depositTime", "1750088884")
  assert.notInStore("PositionLend", "0x00000000000000000000000000000000000000a17c317c34313536")
  assert.notInStore("PositionLend", "0x00000000000000000000000000000000000000a17c317c34323630")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a17c317c34323631", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236317c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236317c30", "active", "true")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a17c317c34323631", "position", "0x00000000000000000000000000000000000000a17c31")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a17c317c34323631", "bucketIndex", "4261")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a17c317c34323631", "lpb", "200")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a17c317c34323631", "depositTime", "1754997436")
  assert.notInStore("Position", "0x00000000000000000000000000000000000000a17c32")
  assert.notInStore("PositionLend", "0x00000000000000000000000000000000000000a17c327c34323030")
  assert.notInStore("Position", "0x00000000000000000000000000000000000000a17c33")
  assert.notInStore("PositionLend", "0x00000000000000000000000000000000000000a17c337c34323030")
  assert.fieldEquals("Position", "0x00000000000000000000000000000000000000a17c34", "positionManager", "0x00000000000000000000000000000000000000a1")
  assert.fieldEquals("Position", "0x00000000000000000000000000000000000000a17c34", "tokenId", "4")
  assert.fieldEquals("Position", "0x00000000000000000000000000000000000000a17c34", "pool", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a3")
  assert.fieldEquals("Position", "0x00000000000000000000000000000000000000a17c34", "owner", "0x14dc79964da2c08b23698b3d3cc7ca32193d9955")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a17c347c34323630", "epoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236307c30")
  assert.fieldEquals("BucketEpoch", "0x06cd7788d77332cf1156f1e327ebc090b5ff16a323343236307c30", "active", "true")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a17c347c34323630", "position", "0x00000000000000000000000000000000000000a17c34")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a17c347c34323630", "bucketIndex", "4260")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a17c347c34323630", "lpb", "350")
  assert.fieldEquals("PositionLend", "0x00000000000000000000000000000000000000a17c347c34323630", "depositTime", "1754997436")
  assert.fieldEquals("PositionManager", "0x00000000000000000000000000000000000000a1", "factory", "0x00000000000000000000000000000000000000f1")
  assert.fieldEquals("PositionManager", "0x00000000000000000000000000000000000000a1", "positionCount", "2")
  assert.entityCount("Position", 4)
  assert.entityCount("PositionLend", 5)
}

describe("a recorded chain", () => {
  test("every event of the local scenario is handled, and the entities match the chain", () => {
    if (!configured()) {
      log.warning("skipped: the recording needs the deployments of tests/fixtures/december.json", [])
      return
    }
    block17()
    block18()
    block20()
    block23()
    block26()
    block30()
    block31()
    block32()
    block33()
    block37()
    block39()
    block40()
    block43()
    block44()
    block53()
    block54()
    block55()
    block56()
    block57()
    block58()
    block59()
    block62()
    block63()
    block66()
    block68()
    block69()
    block86()
    block87()
    block88()
    block89()
    block90()
    block91()
    block92()
    block93()
    block94()
    block95()
    block96()
    block97()
    block98()
    block99()
    block100()
    block101()
    block102()
    block103()
    block104()
    block105()
    block106()
    block107()
    block108()
    block109()
    block110()
    block111()
    block112()
    block113()
    block114()
    block115()
    block117()
    block118()
    block119()
    block120()
    block121()
    block122()
    block123()
    block124()
    block125()
    block126()
    block127()
    block128()
    block129()
    block130()
    block131()
    block132()
    block133()
    block134()
    block135()
    block136()
    block137()
    block138()
    block139()
    block140()
    block141()
    block144()
    block149()
    block150()
    block151()
    block155()
    block156()
    block157()
    block158()
    block159()
    block160()
    block161()
    block163()
    block164()
    block166()
    block168()
    block169()
    block170()
    block171()
    block172()
    block173()
    block174()
    block175()
    block180()
    block181()
    block183()
    block184()
    block186()
    block188()
    block190()
    block192()
    block194()
    block196()
    block198()
    block200()
    block202()
    block204()
    block206()
    block208()
    block210()
    block212()
    block214()
    block216()
    block217()
    block218()
    block219()
    block220()
    block223()
    block224()
    block225()
    block226()
    block227()
    block228()
    block229()
    block230()
    block231()
    block232()
    block233()
    block234()
    block236()
    block237()
    expectations()
    // CI looks for this line: a recording that skipped itself passes, having checked nothing
    log.info("replayed the December chain: 268 events, 719 checks", [])
    clearStore()
  })
})
