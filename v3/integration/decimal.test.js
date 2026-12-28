const assert = require("node:assert/strict")
const test = require("node:test")
const { decimal, expectations } = require("./expected")

test("formats large exact whole amounts and small WAD fractions without a precision error", () => {
  assert.equal(decimal(10n ** 54n), "1" + "0".repeat(36))
  assert.equal(decimal(15n * 10n ** 52n), "15" + "0".repeat(34))
  assert.equal(decimal(1n), "0.000000000000000001")
  assert.equal(decimal(0n), "0")
})

test("rounds positive boundary values to the same 34 significant digits as Graph", () => {
  const base = 10n ** 34n
  assert.equal(decimal(base + 1n), "10000000000000000")
  assert.equal(decimal(base + 4n), "10000000000000000")
  assert.equal(decimal(base + 5n), "10000000000000000.00000000000000001")
  assert.equal(decimal(10n ** 35n - 1n), "100000000000000000")
})

test("matches signed WAD values observed under Matchstick's graph-node decimal runtime", () => {
  assert.equal(decimal(-1n), "-0.000000000000000001")
  assert.equal(decimal(-(10n ** 34n + 5n)), "-10000000000000000.000000000000000005")
  assert.equal(decimal(-1234567890123456789012345678901234567n), "-1234567890123456789.0123456789012345")
})

test("large flashloan totals reflect the rounding of each indexed event", async () => {
  const factory = "0x0000000000000000000000000000000000000001"
  const pool = "0x0000000000000000000000000000000000000002"
  const quote = "0x0000000000000000000000000000000000000003"
  const collateral = "0x0000000000000000000000000000000000000004"
  const deployment = { poolVersion: "c31e2286", factory: { address: factory }, positionManager: { address: "manager" } }
  const events = [{
    kind: "factory", deployment: 0, name: "PoolCreated", block: 1,
    transactionHash: "0x" + "1".repeat(64), logIndex: 0,
    args: { pool_: pool, quote_: quote, collateral_: collateral, loanTerm_: 2592000n }
  }]
  // Each 4-wei addition is lost at this magnitude. Rounding their exact sum only at
  // the end would instead produce an extra 10 wei.
  for (const amount of [10n ** 34n, 4n, 4n]) {
    events.push({ kind: "pool", address: pool, name: "Flashloan", args: { token: quote, amount } })
  }
  const reads = {
    getNumberOfDeployedPools: [1n], loanTerm: [2592000n], deployedPool: [pool], quoteTokenScale: [1n], collateralScale: [1n],
    pledgedCollateral: [0n], lenderCollateral: [0n], totalT0Debt: [0n],
    quoteSurplusInfo: [0n, 0n, 0n, 0n], collateralSurplusInfo: [0n, 0n, 0n, 0n]
  }
  const chain = {
    async rpc() { return "0x" },
    async call(contract, fn) {
      assert.ok(fn in reads, fn)
      return reads[fn]
    }
  }
  const checks = await expectations(chain, { headBlock: 2, deployments: [deployment] }, events, (address) => address)
  const total = checks.find((check) => check.id === pool && check.field === "quoteTokenFlashloaned")
  assert.equal(total.value, "10000000000000000")
})
