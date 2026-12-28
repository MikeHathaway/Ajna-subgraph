#!/usr/bin/env node
// Records an Anvil scenario or the pinned Sepolia checkpoint as an offline Matchstick test.
//
//   node integration/record.js
//   RPC_URL=<Sepolia archive RPC> LOG_RANGE=1400 node integration/record.js --sepolia
//
// By default, read integration/.out/scenario.json and the node at RPC_URL (default: the
// scenario's URL) to write tests/recorded/local-chain.test.ts. With --sepolia, discover pools
// from config/sepolia.json at the pinned block and write tests/recorded/sepolia.test.ts.
// Each test contains
//
//   - every event the factories, pools and PositionManagers emitted, in order, with its real
//     block, timestamp, transaction hash and log index
//   - every contract read a handler can make, mocked with what the chain returned at the end of
//     the event's block: the state a handler's read sees on a graph-node. A read that reverted,
//     or whose contract had no code yet, is mocked as reverting.
//   - what the chain says the entities must hold once every event is handled: integration/expected.js
//
// Local deployments take the addresses of tests/fixtures/two-factories.json. Sepolia deployments
// keep their real addresses. Tests skip themselves under other configs, so CI checks that the
// expected replay logged its completion.
const fs = require("fs")
const path = require("path")

const { ROOT, Chain, interfaceOf, loadAbi, plain } = require("./chain")
const { decodedEvents, networkScenario, sourcesFor } = require("./events")
const { expectations } = require("./expected")

const OUT = path.join(__dirname, ".out")
const SEPOLIA = process.argv[2] === "--sepolia"
const HEIGHT = 12431728
const HASH = "0x3651d6f5ebeea0453fb9f7f8f7aecb231128924b1155956f0c054e9094e90056"
const FIXTURE = SEPOLIA ? "config/sepolia.json" : "tests/fixtures/two-factories.json"
// what the test logs once it has replayed the chain and made its checks; .github/workflows/tests.yml looks for it
const RAN = SEPOLIA ? "replayed the Sepolia checkpoint" : "replayed the recorded chain"
const TARGET = path.join(ROOT, "tests", "recorded", SEPOLIA ? "sepolia.test.ts" : "local-chain.test.ts")

/***********/
/*** ABI ***/
/***********/

// the type as it appears in a signature, with a tuple written out
function typeOf(param) {
  if (param.type.startsWith("tuple")) {
    return "(" + param.components.map(typeOf).join(",") + ")" + param.type.slice("tuple".length)
  }
  return param.type
}

const READS = {}
function read(key, abi, fn) {
  const entry = loadAbi(abi).find((candidate) => candidate.type === "function" && candidate.name === fn)
  if (!entry) throw new Error(`${abi} has no function ${fn}`)
  READS[key] = {
    key,
    fn,
    entry,
    iface: interfaceOf(abi),
    signature: `${fn}(${entry.inputs.map(typeOf).join(",")}):(${entry.outputs.map(typeOf).join(",")})`,
    constant: `SIG_${key.replace(/[A-Z]/g, (letter) => "_" + letter).toUpperCase()}`
  }
}
// every read the mappings make
read("loanTerm", "e7661ccc/ERC20PoolFactory", "loanTerm")
read("name", "tokens/ERC20", "name")
read("symbol", "tokens/ERC20", "symbol")
read("collateralScale", "ERC20Pool", "collateralScale")
read("quoteTokenScale", "ERC20Pool", "quoteTokenScale")
read("totalT0Debt", "ERC20Pool", "totalT0Debt")
read("poolDetailsMulticall", "PoolInfoUtilsMulticall", "poolDetailsMulticall")
read("poolBalanceDetails", "PoolInfoUtilsMulticall", "poolBalanceDetails")
read("bucketInfo", "PoolInfoUtils", "bucketInfo")
read("bucketT0Debt", "ERC20Pool", "bucketT0Debt")
read("lenderInfo", "ERC20Pool", "lenderInfo")
read("oldLenderInfo", "e7661ccc/ERC20Pool", "lenderInfo")
read("bucketDepositAt", "ERC20Pool", "bucketDepositAt")
read("loanStop", "ERC20Pool", "loanStop")
read("loanClaim", "ERC20Pool", "loanClaim")
read("lenderPosition", "PoolInfoUtils", "lenderPosition")
// what stands in for lenderPosition in a block the reader cannot be read in
read("lenderExit", "ERC20Pool", "lenderExit")
read("poolBucketInfo", "ERC20Pool", "bucketInfo")
read("bucketExchangeRate", "ERC20Pool", "bucketExchangeRate")
read("inflatorInfo", "ERC20Pool", "inflatorInfo")
read("loanDetails", "ERC20Pool", "loanDetails")
read("getPositionInfo", "PositionManager", "getPositionInfo")
read("oldGetPositionInfo", "e7661ccc/PositionManager", "getPositionInfo")

const BINDINGS = {
  factory: "../../generated/ERC20PoolFactory/ERC20PoolFactory",
  oldFactory: "../../generated/ERC20PoolFactory/ERC20PoolFactoryOld",
  november: "../../generated/templates/ERC20PoolLegacy/ERC20Pool",
  december: "../../generated/templates/ERC20PoolDecember/ERC20Pool",
  pool: "../../generated/templates/ERC20Pool/ERC20Pool",
  manager: "../../generated/PositionManager/PositionManager"
}
const MAPPINGS = {
  factory: "../../src/mappings/erc-20-pool-factory",
  pool: "../../src/mappings/erc-20-pool",
  manager: "../../src/mappings/position-manager"
}

// Shared signatures use the same generated event class in each generation. The
// two events that changed shape also need distinct handler names and imports.
function eventBinding(event, version) {
  const { kind, name } = event
  let binding = kind
  if (kind === "factory" && version !== "c31e2286") binding = "oldFactory"
  if (name === "MarkQuoteForWithdrawal") binding = "november"
  if (name === "BucketBankruptcy" || (name === "ExitRemainderToSurplus" && version === "e7661ccc")) binding = "december"
  const changed = binding === "oldFactory" || (binding === "december" && name === "ExitRemainderToSurplus")
  const suffix = changed ? "Legacy" + name : name
  return { binding, className: kind === "manager" ? "Position" + name : suffix, handler: "handle" + suffix }
}

async function main() {
  if (process.argv.length !== (SEPOLIA ? 3 : 2)) throw new Error("usage: node integration/record.js [--sepolia]")
  const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, FIXTURE), "utf8"))
  let scenario, chain
  if (SEPOLIA) {
    if (!process.env.RPC_URL) throw new Error("set RPC_URL to a Sepolia archive endpoint")
    chain = new Chain(process.env.RPC_URL)
    const block = await chain.rpc("eth_getBlockByNumber", ["0x" + HEIGHT.toString(16), false])
    if (block?.hash !== HASH) throw new Error(`expected Sepolia block ${HEIGHT} with hash ${HASH}`)
    scenario = await networkScenario(chain, fixture, HEIGHT)
  } else {
    scenario = JSON.parse(fs.readFileSync(path.join(OUT, "scenario.json"), "utf8"))
    chain = new Chain(process.env.RPC_URL || scenario.rpcUrl)
  }

  if (scenario.deployments.length !== fixture.deployments.length) {
    throw new Error(`${FIXTURE} must list as many deployments as the scenario made`)
  }

  // the scenario's deployments, under the fixture's addresses
  const aliases = {}
  scenario.deployments.forEach((deployment, i) => {
    const stand = fixture.deployments[i]
    sourcesFor(deployment) // Validate the version even when this deployment emitted no events.
    if (stand.poolVersion !== deployment.poolVersion) throw new Error(`${FIXTURE} deployment ${i} has the wrong version`)
    aliases[deployment.factory.address] = stand.factory.address
    aliases[deployment.positionManager.address] = stand.positionManager.address
    aliases[deployment.poolInfoUtils] = stand.poolInfoUtils
    aliases[deployment.poolInfoUtilsMulticall] = stand.poolInfoUtilsMulticall
  })
  const alias = (address) => aliases[address.toLowerCase()] || address.toLowerCase()

  // Names for what the scenario named, so that the recording reads as the scenario does: a
  // constant for each account, pool, token, deployed contract and loan.
  const constants = new Map()
  const name = (value, constant) => constants.set(value.toLowerCase(), constant)
  for (const [account, address] of Object.entries(scenario.accounts || {})) name(address, account)
  Object.entries(scenario.pools).forEach(([pool, address], i) => name(address, SEPOLIA ? `pool${i + 1}` : pool))
  for (const [token, address] of Object.entries(scenario.tokens || {})) name(address, `${token}Token`)
  scenario.deployments.forEach((deployment, i) => {
    name(alias(deployment.factory.address), `factory${i + 1}`)
    name(alias(deployment.positionManager.address), `manager${i + 1}`)
    name(alias(deployment.poolInfoUtils), `info${i + 1}`)
    name(alias(deployment.poolInfoUtilsMulticall), `multicall${i + 1}`)
  })
  for (const [loan, loanId] of Object.entries(scenario.loans || {})) {
    name(loanId, `${loan}Loan`)
  }
  // the constant for an address or loan id, or the value itself in quotes
  const quoted = (value) => constants.get(value.toLowerCase()) || `"${value.toLowerCase()}"`
  const address = (value) => quoted(alias(value))

  // a value as the AssemblyScript that builds it
  function expression(param, value) {
    const type = param.type
    if (type === "address") return `A(${address(value)})`
    if (type === "bool") return `L(${value})`
    if (type === "string") return `S(${JSON.stringify(value)})`
    if (/^u?int\d*$/.test(type)) return `U("${value}")`
    if (/^bytes\d+$/.test(type)) return `F(${quoted(value)})`
    if (/^u?int\d*\[\]$/.test(type)) return `UA([${value.map((item) => `"${item}"`).join(", ")}])`
    if (type === "address[]") return `AA([${value.map((item) => address(item)).join(", ")}])`
    if (type === "tuple") return `T([${param.components.map((part, i) => expression(part, value[i])).join(", ")}])`
    throw new Error(`no expression for a value of type ${type}`)
  }

  /*****************************/
  /*** What the chain emitted ***/
  /*****************************/

  const events = await decodedEvents(chain, scenario)

  // what the mappings can read, as it becomes known from the events
  const known = {
    factories: scenario.deployments.filter((d) => d.poolVersion !== "c31e2286").map((d) => d.factory.address),
    tokens: new Set(),
    pools: {}, // address -> { deployment, buckets, lends, loans }
    positions: {} // manager -> token id -> { pool, indexes }
  }
  // the lenders whose position in a bucket an event's handler reads, with the buckets' parameters
  const LEND_PARAMS = {
    AddQuoteToken: { lenders: ["lender"], buckets: ["index"] },
    MoveQuoteToken: { lenders: ["lender"], buckets: ["from", "to"] },
    RemoveQuoteToken: { lenders: ["lender"], buckets: ["index"] },
    AddCollateral: { lenders: ["actor"], buckets: ["index"] },
    RemoveCollateral: { lenders: ["claimer"], buckets: ["index"] },
    MarkForWithdrawal: { lenders: ["lender"], buckets: ["index"] },
    MarkQuoteForWithdrawal: { lenders: ["lender"], buckets: ["index"] },
    ExitForfeited: { lenders: ["lender"], buckets: ["index"] },
    TransferLP: { lenders: ["owner", "newOwner"], buckets: ["indexes"] }
  }
  const BUCKET_PARAMS = ["index", "from", "to", "bucketIndex", "fromBucketIndex", "toBucketIndex"]
  const LOAN_PARAMS = ["loanId", "fromLoanId", "toLoanId"]
  // the LP allowance events take any number as an index, and no handler reads a bucket for them
  const NO_BUCKETS = ["IncreaseLPAllowance", "DecreaseLPAllowance", "RevokeLPAllowance"]

  function learn(event) {
    const { name, args } = event
    if (event.kind === "factory") {
      known.pools[args.pool_.toLowerCase()] = {
        deployment: event.deployment,
        buckets: new Set(),
        lends: new Map(),
        loans: new Set()
      }
      known.tokens.add(args.collateral_.toLowerCase())
      known.tokens.add(args.quote_.toLowerCase())
    } else if (event.kind === "pool") {
      const pool = known.pools[event.address]
      if (!NO_BUCKETS.includes(name)) {
        for (const param of BUCKET_PARAMS) if (args[param] !== undefined) pool.buckets.add(args[param].toString())
        if (args.indexes !== undefined) for (const index of args.indexes) pool.buckets.add(index.toString())
      }
      const reads = LEND_PARAMS[name]
      if (reads !== undefined) {
        for (const lenderParam of reads.lenders) {
          for (const index of reads.buckets.flatMap((bucketParam) => args[bucketParam])) {
            const lender = args[lenderParam].toLowerCase()
            pool.lends.set(`${index}|${lender}`, { index: index.toString(), lender })
          }
        }
      }
      for (const param of LOAN_PARAMS) if (args[param] !== undefined) pool.loans.add(args[param])
    } else {
      const positions = (known.positions[event.address] = known.positions[event.address] || {})
      if (name === "Mint") positions[args.tokenId.toString()] = { pool: args.pool.toLowerCase(), indexes: new Set() }
      const position = args.tokenId !== undefined ? positions[args.tokenId.toString()] : undefined
      if (position !== undefined) {
        const indexes = []
        if (args.indexes !== undefined) indexes.push(...args.indexes)
        if (args.fromIndex !== undefined) indexes.push(args.fromIndex, args.toIndex)
        for (const index of indexes) {
          position.indexes.add(index.toString())
          known.pools[position.pool].buckets.add(index.toString())
        }
      }
    }
  }

  // Every read the handlers of a block's events could make, given what is known so far. A pool is
  // only read by its own events, and its buckets also by the events of a position that holds LP
  // in it, so the rest is left as it was last mocked.
  function probes(blockEvents) {
    const list = []
    const projections = []
    // `standsInFor` is the place in the list of a read this one is only made in place of, when that one reverts
    const add = (key, target, args, standsInFor) => list.push({ read: READS[key], target, args, standsInFor }) - 1
    for (const factory of known.factories) add("loanTerm", factory, [])
    for (const token of known.tokens) for (const key of ["name", "symbol"]) add(key, token, [])

    const pools = new Set()
    const bucketsOnly = new Set()
    const managers = new Map()
    for (const event of blockEvents) {
      if (event.kind === "factory") pools.add(event.args.pool_.toLowerCase())
      if (event.kind === "pool") pools.add(event.address)
      if (event.kind === "manager") {
        managers.set(event.address, scenario.deployments[event.deployment])
        const position =
          event.args.tokenId === undefined ? undefined : known.positions[event.address][event.args.tokenId.toString()]
        if (position !== undefined) bucketsOnly.add(position.pool)
      }
    }

    for (const [address, pool] of Object.entries(known.pools)) {
      const deployment = scenario.deployments[pool.deployment]
      const latest = deployment.poolVersion === "c31e2286"
      if (pools.has(address) || bucketsOnly.has(address)) {
        for (const index of pool.buckets) {
          const bucketInfo = add("bucketInfo", deployment.poolInfoUtils, [address, index])
          add("bucketT0Debt", address, [index])
          const bankrupt = blockEvents.some((event) =>
            event.address === address && event.name === "BucketBankruptcy" && event.args.index.toString() === index)
          if (bankrupt) add("lenderExit", address, [index, "0x" + "00".repeat(20)])
          if (bucketsOnly.has(address) || bankrupt) {
            add("poolBucketInfo", address, [index], bucketInfo)
            add("bucketExchangeRate", address, [index], bucketInfo)
          }
        }
      }
      if (!pools.has(address)) continue
      // constants of the pool's deployment, which give its tokens their decimals
      add("collateralScale", address, [])
      add("quoteTokenScale", address, [])
      add("totalT0Debt", address, [])
      const details = add("poolDetailsMulticall", deployment.poolInfoUtilsMulticall, [address])
      const balances = add("poolBalanceDetails", deployment.poolInfoUtilsMulticall, [address])
      const fallback = pool.loans.size > 0 ? add("inflatorInfo", address, []) : undefined
      for (const { index, lender } of pool.lends.values()) {
        add(latest ? "lenderInfo" : "oldLenderInfo", address, [index, lender])
        const position = add("lenderPosition", deployment.poolInfoUtils, [address, index, lender])
        add("lenderExit", address, [index, lender], position)
        add("poolBucketInfo", address, [index], position)
        add("bucketExchangeRate", address, [index], position)
      }
      const loans = new Map()
      for (const event of blockEvents) {
        if (event.address !== address) continue
        for (const param of LOAN_PARAMS) {
          const loanId = event.args[param]
          if (loanId && !loans.has(loanId)) loans.set(loanId, add("loanDetails", address, [loanId]))
        }
      }
      if (latest) projections.push({ address, details, balances, fallback, loans, buckets: pool.buckets })
    }
    for (const [manager, deployment] of managers) {
      const key = deployment.poolVersion === "c31e2286" ? "getPositionInfo" : "oldGetPositionInfo"
      for (const [tokenId, position] of Object.entries(known.positions[manager] || {})) {
        for (const index of position.indexes) add(key, manager, [tokenId, index])
      }
    }
    return { list, projections, add }
  }

  /*******************************/
  /*** Blocks: mocks and events ***/
  /*******************************/

  const byBlock = new Map()
  for (const event of events) {
    if (!byBlock.has(event.block)) byBlock.set(event.block, [])
    byBlock.get(event.block).push(event)
  }

  const blockFunctions = []
  const bindings = new Map()
  const handlers = { factory: new Set(), pool: new Set(), manager: new Set() }
  const lastMocked = new Map() // mock -> the value it last returned
  let mockCount = 0
  let eventCount = 0

  for (const [block, blockEvents] of byBlock) {
    const lines = []

    // the events first: they say what there is to read in this block
    for (const event of blockEvents) learn(event)

    // what every read returns at the end of this block, mocked where it changed
    const { list: wanted, projections, add } = probes(blockEvents)
    const batch = async (requests) => {
      const calls = requests.map((probe) => ({
        method: "eth_call",
        params: [
          { to: probe.target, data: probe.read.iface.encodeFunctionData(probe.read.fn, probe.args) },
          "0x" + block.toString(16)
        ]
      }))
      if (!SEPOLIA) return chain.batch(calls)
      // Some public archive RPCs reject JSON-RPC batches. Limit concurrency
      // and preserve per-call rate-limit retries. A provider error must never
      // become a mocked contract revert.
      const answers = []
      for (let i = 0; i < calls.length; i += 4) {
        const chunk = await Promise.all(calls.slice(i, i + 4).map(async ({ method, params }) => {
          try {
            return { result: await chain.rpc(method, params) }
          } catch (error) {
            if (!/revert|out of gas|invalid opcode/i.test(error.message)) throw error
            return { error }
          }
        }))
        answers.push(...chunk)
      }
      return answers
    }
    // no code at the address answers with nothing, which a graph-node treats as a revert
    const reverted = (answer) => Boolean(answer.error) || answer.result === "0x"
    const answers = await batch(wanted)
    const result = (i) => {
      const { read } = wanted[i]
      return plain(read.iface.decodeFunctionResult(read.fn, answers[i].result))
    }
    // Probe the calls whose inputs depend on this block's decoded snapshot. Keep
    // the full uint256 inflator rather than converting a rounded Graph decimal.
    for (const { address, details, balances, fallback, loans, buckets } of projections) {
      const projected = !reverted(answers[details]) && !reverted(answers[balances])
      const inflator = projected ? result(details)[0][1] : fallback !== undefined ? result(fallback)[0] : null
      if (projected) {
        for (const index of buckets) add("bucketDepositAt", address, [index, inflator.toString()])
      }
      for (const [loanId, probe] of loans) {
        if (result(probe)[1] === 0n) continue
        add("loanStop", address, [loanId])
        add("loanClaim", address, [loanId, inflator.toString()])
      }
    }
    answers.push(...await batch(wanted.slice(answers.length)))
    wanted.forEach((probe, i) => {
      const { read, target, args } = probe
      if (probe.standsInFor !== undefined && !reverted(answers[probe.standsInFor])) return
      const argsCode = "[" + read.entry.inputs.map((input, k) => expression(input, args[k])).join(", ") + "]"
      const call = `${address(target)}, "${read.fn}", ${read.constant}, ${argsCode}`

      let outcome = "reverts"
      const answer = answers[i]
      if (!reverted(answer)) {
        const values = plain(read.iface.decodeFunctionResult(read.fn, answer.result))
        outcome = "[" + read.entry.outputs.map((output, k) => expression(output, values[k])).join(", ") + "]"
      }
      if (lastMocked.get(call) === outcome) return
      lastMocked.set(call, outcome)
      mockCount += 1
      lines.push(outcome === "reverts" ? `  reverts(${call})` : `  returns(${call}, ${outcome})`)
    })

    const timestamp = await chain.timestamp(block)
    for (const event of blockEvents) {
      const { binding, className, handler } = eventBinding(event, scenario.deployments[event.deployment].poolVersion)
      if (!bindings.has(binding)) bindings.set(binding, new Set())
      bindings.get(binding).add(className === event.name ? event.name : `${event.name} as ${className}`)
      handlers[event.kind].add(handler)
      eventCount += 1
      const params = event.inputs.map((input) => `P("${input.name}", ${expression(input, event.args[input.name])})`)
      lines.push(`  {`)
      lines.push(`    const e = changetype<${className}>(newMockEvent())`)
      lines.push(
        `    place(e, ${address(event.address)}, ${block}, "${timestamp}", "${event.transactionHash}", ` +
          `${event.logIndex}, [${params.join(", ")}])`
      )
      lines.push(`    ${handler}(e)`)
      lines.push(`  }`)
    }

    blockFunctions.push({ block, lines })
  }

  /********************/
  /*** Expectations ***/
  /********************/

  const checks = await expectations(chain, scenario, events, alias)
  if (SEPOLIA) {
    // The multi-term pool's creation is the final block of this checkpoint.
    // Assert the initial snapshot as well as the event-derived totals.
    const id = "0xf2da177582285417b3df1d95dfbd47713b978c43"
    const initial = {
      createdAtBlockNumber: String(HEIGHT), updatedAtBlockNumber: String(HEIGHT),
      borrowRate: "0.05", rateAtTarget: "0.05", debt: "0", poolSize: "0",
      quoteTokenBalance: "0", collateralBalance: "0"
    }
    for (const [field, value] of Object.entries(initial)) checks.push({ kind: "field", entity: "Pool", id, field, value })
  }
  const expected = checks.map((check) => {
    if (check.kind === "count") return `assert.entityCount("${check.entity}", ${check.count})`
    if (check.kind === "absent") return `assert.notInStore("${check.entity}", "${check.id}")`
    if (check.value === null) return `assertNullField("${check.entity}", "${check.id}", "${check.field}")`
    return `assert.fieldEquals("${check.entity}", "${check.id}", "${check.field}", ${JSON.stringify(check.value)})`
  })

  /*****************/
  /*** The test  ***/
  /*****************/

  const out = []
  if (SEPOLIA) {
    out.push(`// GENERATED by integration/record.js --sepolia at block ${HEIGHT}, hash ${HASH}.`)
    out.push(`// Rebuild with a Sepolia archive RPC in RPC_URL and LOG_RANGE=1400.`)
  } else {
    out.push(`// GENERATED by integration/record.js from a chain built by integration/scenario.js.`)
    out.push(`// Do not edit: run scripts/local-chain.sh to build the chain again and record it.`)
  }
  out.push(`//`)
  out.push(`// ${eventCount} events in ${blockFunctions.length} blocks, ${mockCount} contract reads mocked with what the chain returned at`)
  out.push(`// the end of each block, and ${expected.length} checks of the entities against the chain's final state.`)
  const versions = SEPOLIA ? fixture.deployments.map((deployment) => deployment.poolVersion).join(", ")
    : JSON.parse(fs.readFileSync(path.join(ROOT, "abis", "ajna-v3.lock.json"), "utf8")).commit
  out.push(`// Contracts: ajna-v3 ${versions}.`)
  out.push(`import { assert, clearStore, describe, log, newMockEvent, test } from "matchstick-as/assembly/index"`)
  out.push(``)
  for (const [binding, imported] of bindings) {
    out.push(`import { ${[...imported].sort().join(", ")} } from "${BINDINGS[binding]}"`)
  }
  for (const [kind, names] of Object.entries(handlers)) {
    if (names.size > 0) out.push(`import { ${[...names].sort().join(", ")} } from "${MAPPINGS[kind]}"`)
  }
  out.push(`import { allDeployments } from "../../src/utils/deployments"`)
  out.push(`import { A, AA, F, L, P, S, T, U, UA, assertNullField, place, returns, reverts } from "../utils/replay"`)
  out.push(``)
  for (const read of Object.values(READS)) out.push(`const ${read.constant} = "${read.signature}"`)
  out.push(``)
  out.push(`// what the scenario deployed and who acted in it`)
  for (const [value, constant] of constants) out.push(`const ${constant} = "${value}"`)
  out.push(``)
  out.push(`// The recording stands on the deployments of ${FIXTURE}.`)
  out.push(`function configured(): boolean {`)
  out.push(`  const deployments = allDeployments()`)
  out.push(`  if (deployments.length != ${fixture.deployments.length}) return false`)
  fixture.deployments.forEach((deployment, i) => {
    out.push(`  if (deployments[${i}].version != "${deployment.poolVersion}") return false`)
    out.push(`  if (deployments[${i}].factory.toHexString() != "${deployment.factory.address.toLowerCase()}") return false`)
  })
  out.push(`  return true`)
  out.push(`}`)
  for (const { block, lines } of blockFunctions) {
    out.push(``)
    out.push(`function block${block}(): void {`)
    out.push(...lines)
    out.push(`}`)
  }
  out.push(``)
  out.push(`function expectations(): void {`)
  out.push(...expected.map((line) => `  ${line}`))
  out.push(`}`)
  out.push(``)
  out.push(`describe("a recorded chain", () => {`)
  out.push(`  test("every event of the ${SEPOLIA ? "Sepolia checkpoint" : "local scenario"} is handled, and the entities match the chain", () => {`)
  out.push(`    if (!configured()) {`)
  out.push(`      log.warning("skipped: the recording needs the deployments of ${FIXTURE}", [])`)
  out.push(`      return`)
  out.push(`    }`)
  for (const { block } of blockFunctions) out.push(`    block${block}()`)
  out.push(`    expectations()`)
  out.push(`    // CI looks for this line: a recording that skipped itself passes, having checked nothing`)
  out.push(`    log.info("${RAN}: ${eventCount} events, ${expected.length} checks", [])`)
  out.push(`    clearStore()`)
  out.push(`  })`)
  out.push(`})`)
  out.push(``)

  fs.mkdirSync(path.dirname(TARGET), { recursive: true })
  fs.writeFileSync(TARGET, out.join("\n"))
  console.log(
    `recorded ${eventCount} events in ${blockFunctions.length} blocks, ${mockCount} mocked reads and ` +
      `${expected.length} checks to ${path.relative(ROOT, TARGET)}`
  )
}

main().catch((error) => {
  console.error(`record: ${error.message}`)
  process.exit(1)
})
