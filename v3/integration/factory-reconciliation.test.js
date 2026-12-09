const assert = require("node:assert/strict")
const test = require("node:test")

const { decodedEvents, networkScenario } = require("./events")
const { expectations } = require("./expected")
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
      assert.equal(fn, "loanTerm")
      return [2592000n]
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
})
