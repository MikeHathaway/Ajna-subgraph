// Finds and decodes the events of the deployments a scenario describes: every log the factories,
// pools and PositionManagers emitted, in the order the chain emitted them. The scenario is the
// one integration/scenario.js wrote for the local chain, or one that integration/reconcile.js
// puts together for a real network.
const { interfaceOf, loadAbi, plain } = require("./chain")

// November shares December's single-term factory and LP reader shapes. Its own pool
// ABI is still required for MarkQuoteForWithdrawal. Select by deployment, never by order.
function source(abi) {
  const iface = interfaceOf(abi)
  const events = {}
  for (const entry of loadAbi(abi)) {
    if (entry.type === "event") events[iface.getEventTopic(entry.name)] = entry
  }
  return { abi, iface, events }
}

function generation(prefix) {
  return {
    factory: source(prefix + "ERC20PoolFactory"),
    pool: source(prefix + "ERC20Pool"),
    manager: source(prefix + "PositionManager"),
    info: source(prefix + "PoolInfoUtils"),
    multicall: source(prefix + "PoolInfoUtilsMulticall")
  }
}

const december = generation("e7661ccc/")
const versions = new Map([
  ["da4d2560", { ...december, pool: source("da4d2560/ERC20Pool") }],
  ["e7661ccc", december],
  ["c31e2286", generation("")]
])

function sourcesFor(deployment) {
  const sources = versions.get(deployment.poolVersion)
  if (!sources) throw new Error(`unsupported poolVersion: ${deployment.poolVersion}`)
  return sources
}

// Select factories already deployed at the indexed block. An unused factory returns an empty pool list.
async function networkScenario(chain, config, headBlock) {
  const deployments = config.deployments
    .filter((entry) => entry.factory.startBlock <= headBlock)
    .map((entry) => ({
      poolVersion: entry.poolVersion,
      factory: { address: entry.factory.address.toLowerCase(), startBlock: entry.factory.startBlock },
      positionManager: { address: entry.positionManager.address.toLowerCase() },
      poolInfoUtils: entry.poolInfoUtils.toLowerCase(),
      poolInfoUtilsMulticall: entry.poolInfoUtilsMulticall.toLowerCase()
    }))
  const pools = {}
  for (const deployment of deployments) {
    const [deployed] = await chain.call({ address: deployment.factory.address, iface: sourcesFor(deployment).factory.iface }, "getDeployedPoolsList", [], headBlock)
    for (const pool of deployed) pools[pool.toLowerCase()] = pool.toLowerCase()
  }
  const startBlock = Math.min(headBlock + 1, ...deployments.map((entry) => entry.factory.startBlock))
  return { deployments, pools, headBlock, startBlock }
}

// Each event as { kind, address, deployment, name, inputs, args, block, logIndex, transactionHash }.
// kind is "factory", "pool" or "manager"; deployment is the index of a factory's or manager's
// deployment; args maps each parameter name to its value: a BigInt, a string, a boolean or an array.
async function decodedEvents(chain, scenario) {
  const emitters = {}
  scenario.deployments.forEach((deployment, i) => {
    emitters[deployment.factory.address] = { kind: "factory", deployment: i }
    emitters[deployment.positionManager.address] = { kind: "manager", deployment: i }
  })
  for (const address of Object.values(scenario.pools)) emitters[address] = { kind: "pool" }

  // in ranges a public endpoint accepts
  const logs = []
  const step = Number(process.env.LOG_RANGE || 5000)
  if (!Number.isSafeInteger(step) || step <= 0) throw new Error("LOG_RANGE must be a positive integer")
  for (let from = scenario.startBlock || 0; from <= scenario.headBlock; from += step) {
    logs.push(...(await chain.logs(Object.keys(emitters), from, Math.min(from + step - 1, scenario.headBlock))))
  }
  logs.sort((a, b) => Number(a.blockNumber) - Number(b.blockNumber) || Number(a.logIndex) - Number(b.logIndex))

  return logs.map((entry) => {
    const address = entry.address.toLowerCase()
    const emitter = emitters[address]
    // All factories emit PoolCreated before the new pool emits its first event.
    if (emitter.kind === "pool" && emitter.deployment === undefined) {
      throw new Error(`pool ${address} emitted a log before its factory's PoolCreated in the selected block range`)
    }
    const deployment = scenario.deployments[emitter.deployment]
    const source = sourcesFor(deployment)[emitter.kind]
    const event = source.events[entry.topics[0]]
    if (!event) throw new Error(`${address} emitted an event its ABI does not list, in block ${Number(entry.blockNumber)}`)
    const values = source.iface.parseLog(entry).args
    if (emitter.kind === "factory" && event.name === "PoolCreated") {
      emitters[values.pool_.toLowerCase()] = { kind: "pool", deployment: emitter.deployment }
    }
    const args = {}
    event.inputs.forEach((input, i) => (args[input.name] = plain(values[i])))
    return {
      kind: emitter.kind,
      address,
      deployment: emitter.deployment,
      name: event.name,
      inputs: event.inputs,
      args,
      block: Number(entry.blockNumber),
      logIndex: Number(entry.logIndex),
      transactionHash: entry.transactionHash
    }
  })
}

module.exports = { decodedEvents, networkScenario, sourcesFor }
