const assert = require("node:assert/strict")
const test = require("node:test")

const { interfaceOf } = require("./chain")
const { grantContracts, grantEvents, grantExpectations } = require("./grants")
const { grants } = require("../config/mainnet.json")

const { grantFund, ajnaToken, burnWrappedAjna } = grantContracts(grants)
const token = interfaceOf("grants/AjnaToken")
const fund = interfaceOf("grants/GrantFund")
const account = "0x" + "11".repeat(20)
const zero = "0x" + "00".repeat(20)
const wad = 10n ** 18n

function checkCount(checks, entity, count) {
  assert.ok(checks.some((c) => c.kind === "count" && c.entity === entity && c.count === count), entity)
}

test("a checkpoint before all three deployments requires no grant RPC reads", async () => {
  const head = ajnaToken.startBlock - 1
  const events = await grantEvents({}, grants, head)
  assert.deepEqual(events, [])
  const checks = await grantExpectations({}, grants, events, head)
  for (const entity of ["GrantFund", "DistributionPeriod", "DelegateChanged", "BurnWrap"]) checkCount(checks, entity, 0)
})

test("mainnet at block 18,000,000 still checks delegation and wraps before the fund exists", async () => {
  const head = 18000000
  assert.ok(ajnaToken.startBlock <= head && burnWrappedAjna.startBlock <= head && head < grantFund.startBlock)
  const calls = []
  const chain = {
    async batch(requests) {
      return requests.map(({ params: [{ to, data }, tag] }) => {
        assert.equal(Number(tag), head)
        calls.push(to)
        // An eth_call to an address without code returns no bytes.
        if (to === grantFund.address) return { result: "0x" }
        const fn = token.getFunction(data.slice(0, 10)).name
        return { result: token.encodeFunctionResult(fn, [fn === "delegates" ? account : wad.toString()]) }
      })
    }
  }
  const events = [
    { kind: "token", name: "DelegateChanged", args: { delegator: account, toDelegate: account } },
    { kind: "wrapper", name: "Transfer", args: { from: zero, to: account } }
  ]
  const checks = await grantExpectations(chain, grants, events, head)
  assert.deepEqual(calls, [ajnaToken.address, ajnaToken.address])
  checkCount(checks, "GrantFund", 0)
  checkCount(checks, "DistributionPeriod", 0)
  checkCount(checks, "DelegateChanged", 1)
  checkCount(checks, "BurnWrap", 1)
  assert.ok(checks.some((c) => c.id === account && c.field === "delegatedTo" && c.value === account))
  assert.ok(checks.some((c) => c.id === account && c.field === "tokensDelegated" && c.value === "1"))
})

test("each source starts at its own block, even if the token starts later than the fund", async () => {
  const head = grantFund.startBlock
  const config = {
    ...grants,
    ajnaToken: { ...ajnaToken, startBlock: head + 1 },
    burnWrappedAjna: { ...burnWrappedAjna, startBlock: head }
  }
  const wrapper = interfaceOf("grants/BurnWrappedAjna")
  const chain = {
    async rpc(method, [{ address, fromBlock, toBlock }]) {
      assert.equal(method, "eth_getLogs")
      assert.equal(Number(fromBlock), head)
      assert.equal(Number(toBlock), head)
      assert.notEqual(address, ajnaToken.address)
      const log = address === grantFund.address
        ? fund.encodeEventLog(fund.getEvent("FundTreasury"), [wad.toString(), wad.toString()])
        : wrapper.encodeEventLog(wrapper.getEvent("Transfer"), [zero, account, 1])
      return [{ ...log, address, blockNumber: head, logIndex: address === grantFund.address ? 0 : 1 }]
    },
    async batch(requests) {
      return requests.map(({ params: [{ to, data }, tag] }) => {
        assert.equal(to, grantFund.address)
        assert.equal(Number(tag), head)
        const fn = fund.getFunction(data.slice(0, 10)).name
        return { result: fund.encodeFunctionResult(fn, [fn === "getDistributionId" ? 0 : wad.toString()]) }
      })
    }
  }
  const events = await grantEvents(chain, config, head)
  const checks = await grantExpectations(chain, config, events, head)
  checkCount(checks, "GrantFund", 1)
  checkCount(checks, "BurnWrap", 1)
  assert.ok(checks.some((c) => c.entity === "GrantFund" && c.field === "treasury" && c.value === "1"))
  assert.ok(!checks.some((c) => c.field === "delegatedTo" || c.field === "tokensDelegated"))
})
