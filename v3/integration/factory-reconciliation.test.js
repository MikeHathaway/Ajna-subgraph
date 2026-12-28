const assert = require("node:assert/strict")
const test = require("node:test")

const { decodedEvents, networkScenario, sourcesFor } = require("./events")
const { expectations } = require("./expected")
const { checkpoint, lpQuoteValue } = require("./reconcile")
const config = require("../tests/fixtures/two-factories.json")

test("reconcile before the first deployment makes no RPC requests", async () => {
  const chain = {}
  const scenario = await networkScenario(chain, config, config.deployments[0].factory.startBlock - 1)
  assert.deepEqual(scenario.deployments, [])
  assert.deepEqual(await decodedEvents(chain, scenario), [])
  const checks = await expectations(chain, scenario, [], (address) => address)
  assert.ok(checks.some((c) => c.entity === "PoolFactory" && c.kind === "count" && c.count === 0))
})

test("an empty factory appears once its manager emits an event, and a future factory is skipped", async () => {
  const first = config.deployments[0]
  const head = first.positionManager.startBlock
  const chain = {
    async call(contract, fn, args, block) {
      assert.equal(contract.address, first.factory.address)
      assert.equal(block, head)
      if (fn === "getDeployedPoolsList") return [[]]
      if (fn === "getNumberOfDeployedPools") return [0n]
      assert.fail(`unexpected read on a multi-term factory: ${fn}`)
    }
  }
  const scenario = await networkScenario(chain, config, head)
  assert.equal(scenario.deployments.length, 1)
  const alias = (address) => address
  const unused = await expectations(chain, scenario, [], alias)
  assert.ok(unused.some((c) => c.kind === "absent" && c.entity === "PoolFactory" && c.id === first.factory.address))
  assert.ok(unused.some((c) => c.kind === "count" && c.entity === "PoolFactory" && c.count === 0))

  const managerEvent = { kind: "manager", name: "ApprovalForAll", address: first.positionManager.address, deployment: 0, args: {} }
  const active = await expectations(chain, scenario, [managerEvent], alias)
  assert.ok(active.some((c) => c.kind === "count" && c.entity === "PoolFactory" && c.count === 1))
  assert.ok(active.some((c) => c.entity === "PoolFactory" && c.id === first.factory.address && c.field === "poolCount" && c.value === "0"))
  assert.ok(active.some((c) => c.entity === "PoolFactory" && c.field === "poolVersion" && c.value === "c31e2286"))
  assert.ok(active.some((c) => c.entity === "PoolFactory" && c.field === "loanTerm" && c.value === null))
})

test("each PoolCreated assigns its emitter's version to subsequent logs even in a mixed block", async () => {
  const address = (n) => "0x" + n.toString(16).padStart(40, "0")
  const versions = ["c31e2286", "da4d2560", "e7661ccc"]
  const deployments = versions.map((poolVersion, i) => ({
    poolVersion, factory: { address: address(i + 1) }, positionManager: { address: address(i + 4) }
  }))
  const pools = deployments.map((_, i) => address(i + 7))
  const logs = []
  function emit(source, address, name, values) {
    const { iface } = source
    const log = iface.encodeEventLog(iface.getEvent(name), values)
    logs.push({ ...log, address, blockNumber: 100, logIndex: logs.length })
  }
  const lender = address(10)
  const abis = deployments.map(sourcesFor)
  for (const [i, abi] of abis.entries()) {
    const args = [pools[i], address(11), address(12)]
    if (i === 0) args.push(2592000)
    emit(abi.factory, deployments[i].factory.address, "PoolCreated", args)
  }
  emit(abis[1].pool, pools[1], "MarkQuoteForWithdrawal", [lender, 2000, 15, 20])
  emit(abis[2].pool, pools[2], "ExitRemainderToSurplus", [2001, 3])
  emit(abis[0].pool, pools[0], "ExitRemainderToSurplus", [2002, 4, 5])
  const scenario = { deployments, pools, startBlock: 100, headBlock: 100 }
  const events = await decodedEvents({ logs: async () => logs.reverse() }, scenario)
  assert.deepEqual(events.map((event) => event.deployment), [0, 1, 2, 1, 2, 0])
  assert.deepEqual(events.slice(0, 3).map((event) => event.args.loanTerm_), [2592000n, undefined, undefined])
  assert.equal(events[3].name, "MarkQuoteForWithdrawal")
  assert.deepEqual(events[4].args, { index: 2001n, quote: 3n })
  assert.deepEqual(events[5].args, { index: 2002n, quote: 4n, collateral: 5n })
  assert.throws(() => sourcesFor({ poolVersion: "future" }), /unsupported poolVersion/)
})

test("LP timestamps and the caller/surplus tuple order follow the reader version", () => {
  for (const poolVersion of ["da4d2560", "e7661ccc", "c31e2286"]) {
    const latest = poolVersion === "c31e2286"
    const { manager, pool, info } = sourcesFor({ poolVersion })
    assert.equal(pool.iface.getFunction("lenderInfo").outputs.length, latest ? 1 : 2)
    assert.equal(manager.iface.getFunction("getPositionInfo").outputs.length, latest ? 1 : 2)
    const encoded = info.iface.encodeFunctionResult("callLoanPreview", [true, 7, 23, 3, 5, 19])
    const preview = info.iface.decodeFunctionResult("callLoanPreview", encoded)
    assert.equal(preview.callerCollateral_.toString(), latest ? "3" : "5")
    assert.equal(preview.surplusCollateral_.toString(), latest ? "5" : "3")
  }
})

test("checkpoint matches the requested RPC hash even when a historical Graph hash is null", async () => {
  const hash = "0x" + "ab".repeat(32)
  const tip = { block: { number: 101, hash } }
  const chain = {
    async rpc(method, [height, full]) {
      assert.equal(method, "eth_getBlockByNumber")
      assert.equal(full, false)
      assert.ok(["0x64", "0x65"].includes(height))
      return { number: height, hash }
    }
  }
  const metaAt = async (number) => ({ block: { number, hash: null } })
  assert.deepEqual(await checkpoint(chain, tip, []), { head: 101, hash, indexedHash: hash })
  const requested = ["--block", "100", "--block-hash", hash]
  assert.deepEqual(await checkpoint(chain, tip, requested, metaAt), { head: 100, hash, indexedHash: null })
  const other = "0x" + "cd".repeat(32)
  await assert.rejects(checkpoint(chain, tip, requested, async () => ({ block: { number: 100, hash: other } })), /RPC hash/)
  await assert.rejects(checkpoint(chain, tip, ["--block", "100", "--block-hash", other], metaAt), /expected 0xcd/)
  await assert.rejects(checkpoint(chain, tip, ["--block", "102"]), /requested 102/)
  await assert.rejects(checkpoint(chain, tip, ["--block", "1.5"]), /expected --block/)
  await assert.rejects(checkpoint(chain, tip, ["--block", "100", "--block-hash", "0x1"]), /invalid --block-hash/)
})

test("LP value uses one division, including the conditional offset and collateral-only buckets", () => {
  const wad = 10n ** 18n
  assert.equal(lpQuoteValue(2n * wad, 3n * wad, 2n * wad, 0n, wad), 1333333333333333333n)
  assert.equal(lpQuoteValue(2n * wad, 3n * wad, 0n, 2n * wad, 2n * wad), 2666666666644444444n)
  assert.equal(lpQuoteValue(wad, 0n, 0n, 0n, wad), 0n)
})
