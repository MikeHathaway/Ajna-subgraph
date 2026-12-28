#!/usr/bin/env node
// Compares a subgraph that a graph-node has synced with the chain it indexed.
//
//   node integration/reconcile.js <subgraph query URL>                  the local chain
//   node integration/reconcile.js <subgraph query URL> <config file> [--block NUMBER [--block-hash HASH]]
//
// The URL is, for example, http://localhost:8000/subgraphs/name/ajna-v3. For the local chain it
// needs the node that scripts/local-chain.sh start left running, and integration/.out/scenario.json.
// For a real network it needs the config the subgraph was rendered from (config/<network>.json)
// and RPC_URL, an endpoint that serves state back to the factories' start blocks.
//
// It makes two kinds of check against the entities the graph-node serves, at the scenario's last
// block or, for a real network, at the requested block (default: the last indexed block):
//
//   - those of integration/expected.js, which the recorded Matchstick test makes too: which
//     entities exist, how many events were recorded, and every field that must equal the
//     chain's final state
//   - for every Pool, Bucket, Lend, Loan and PositionLend, the fields read from the contracts,
//     against the chain at the block the entity says it was refreshed in. These drift between
//     events, so the recorded test cannot check them. Where the contracts offer another way to
//     the same value than the reader the mappings use, that way is taken. A Lend refreshed in a
//     block its reader could not be read in is checked against the pool's own record.
//
// On the local chain it then makes the checks integration/hostile.js left in
// integration/.out/hostile.json, at the block that script ended at: what the subgraph must hold
// after tokens and arguments chosen to break an indexer.
//
// On a real network whose config names a grant fund ("grants"), it makes the checks of
// integration/grants.js as well: the grant fund, AJNA delegation and burn wrapper entities
// against what those contracts answer at the last block indexed. A config may name a grant fund
// and no deployment.
const fs = require("fs")
const path = require("path")

const { Interface } = require("@ethersproject/abi")

const { Chain } = require("./chain")
const { decodedEvents, networkScenario, sourcesFor } = require("./events")
const { decimal, expectations } = require("./expected")
const { grantEvents, grantExpectations } = require("./grants")

const OUT = path.join(__dirname, ".out")

const BALANCE = new Interface(["function balanceOf(address) view returns (uint256)"])
const WAD = 10n ** 18n
const LENDER_SHARE = (96n * WAD) / 100n

// the contracts' rounding multiplication of two WADs
const wmul = (a, b) => (a * b + WAD / 2n) / WAD

// a decimal string as an integer of 40 decimals, to compare products that have more than 18
function scaled(text) {
  const [whole, fraction = ""] = text.split(".")
  return BigInt(whole + fraction.padEnd(40, "0").slice(0, 40))
}

async function graphql(url, query) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query })
  })
  const body = await response.json()
  if (body.errors) throw new Error(`${body.errors.map((error) => error.message).join("; ")}\n  in: ${query}`)
  return body.data
}

// the innermost named type of a GraphQL type reference, and whether a list wraps it
function unwrap(type) {
  let list = false
  while (type.ofType) {
    if (type.kind === "LIST") list = true
    type = type.ofType
  }
  return { name: type.name, kind: type.kind, list }
}

// a value as integration/expected.js writes it: a reference by its id, a list in brackets, and
// a decimal without trailing zeros
function normalized(value) {
  if (value === null || value === undefined) return null
  if (Array.isArray(value)) return `[${value.map(normalized).join(", ")}]`
  if (typeof value === "object") return value.id
  const text = String(value)
  return /^-?\d+\.\d+$/.test(text) ? text.replace(/0+$/, "").replace(/\.$/, "") : text
}

// decodedEvents supplies logs in chain order, including multiple rate updates in one block.
function latestRateUpdates(events) {
  const updates = new Map()
  for (const event of events) {
    if (event.name === "UpdateInterestRate") updates.set(event.address, event)
  }
  return updates
}

async function poolRates(chain, pool, snapshotBlock, lastUpdate) {
  let borrowRate = 0n, rateAtTarget = 0n, utilization = 0n
  let rateBlock = snapshotBlock
  if (snapshotBlock > 0) {
    ;[borrowRate, , rateAtTarget] = await chain.call(pool, "interestState", [], snapshotBlock)
    ;[utilization] = await chain.call(pool, "utilization", [], snapshotBlock)
  }
  if (lastUpdate && lastUpdate.block > snapshotBlock) {
    borrowRate = lastUpdate.args.newRate
    rateBlock = lastUpdate.block
  }
  return { borrowRate, rateAtTarget, utilization, lendRate: wmul(wmul(borrowRate, LENDER_SHARE), utilization), rateBlock }
}

// A historical _meta queried by number can legitimately omit its hash. In that
// case still verify the RPC checkpoint and report which hash was unavailable.
async function checkpoint(chain, tip, args, metaAt) {
  let head = tip.block.number
  let expected
  if (args.length) {
    if (![2, 4].includes(args.length) || args[0] !== "--block" || !/^\d+$/.test(args[1]) || !Number.isSafeInteger(Number(args[1]))) {
      throw new Error("expected --block NUMBER [--block-hash HASH]")
    }
    head = Number(args[1])
    if (args.length === 4) {
      if (args[2] !== "--block-hash" || !/^0x[0-9a-f]{64}$/i.test(args[3])) throw new Error("invalid --block-hash")
      expected = args[3].toLowerCase()
    }
  }
  if (head > tip.block.number) throw new Error(`the subgraph is at block ${tip.block.number}; requested ${head}`)
  const indexed = head === tip.block.number ? tip : await metaAt(head)
  if (indexed?.block?.number !== head) throw new Error(`subgraph block ${head} unavailable`)
  if (indexed.hasIndexingErrors) throw new Error(`the subgraph has indexing errors at block ${head}`)
  const block = await chain.rpc("eth_getBlockByNumber", ["0x" + head.toString(16), false])
  if (!block || Number(block.number) !== head || !/^0x[0-9a-f]{64}$/i.test(block.hash)) {
    throw new Error(`RPC block ${head} unavailable`)
  }
  const hash = block.hash.toLowerCase()
  if (expected && expected !== hash) throw new Error(`RPC block ${head} hash ${hash}, expected ${expected}`)
  if (indexed.block.hash && indexed.block.hash.toLowerCase() !== hash) {
    throw new Error(`subgraph block ${head} hash ${indexed.block.hash}, RPC hash ${hash}`)
  }
  return { head, hash, indexedHash: indexed.block.hash || null }
}

// Match the pool's integer division once, before converting any field to BigDecimal.
function lpQuoteValue(lp, supply, deposit, collateral, price) {
  if (deposit === 0n && collateral === 0n) return 0n
  const value = deposit * WAD + collateral * price
  const offset = value < supply * WAD ? 0n : 100_000_000n
  return (value + offset * WAD) * lp / ((supply + offset) * WAD)
}

// Guarded reads may revert or encounter an address with no code. Never turn an
// archive RPC failure into an apparently valid empty snapshot.
async function guarded(read) {
  try {
    return await read()
  } catch (error) {
    if (error.code !== "CALL_EXCEPTION" && !/revert|out of gas|invalid opcode/i.test(error.message)) throw error
    return null
  }
}

async function main() {
  const [url, configFile, ...args] = process.argv.slice(2)
  if (!url || configFile?.startsWith("--")) {
    throw new Error("usage: reconcile.js <subgraph query URL> [config file [--block NUMBER [--block-hash HASH]]]")
  }

  const metaAt = async (head) => {
    const at = head === undefined ? "" : `(block: { number: ${head} })`
    return (await graphql(url, `{ _meta${at} { block { number hash } hasIndexingErrors } }`))._meta
  }
  const meta = await metaAt()
  if (meta.hasIndexingErrors) throw new Error("the subgraph has indexing errors")

  let scenario
  let chain
  let grants
  if (configFile) {
    // a real network: its deployments from the config, its pools from the factories, and
    // everything compared at one block common to both sources
    if (!process.env.RPC_URL) throw new Error("set RPC_URL to an endpoint of the network the subgraph indexes")
    chain = new Chain(process.env.RPC_URL)
    const config = JSON.parse(fs.readFileSync(configFile, "utf8"))
    grants = config.grants
    const { head, hash, indexedHash } = await checkpoint(chain, meta, args, metaAt)
    console.log(`Reconciling block ${head} (RPC hash ${hash}, index hash ${indexedHash || "unavailable"})`)
    scenario = await networkScenario(chain, config, head)
  } else {
    scenario = JSON.parse(fs.readFileSync(path.join(OUT, "scenario.json"), "utf8"))
    chain = new Chain(process.env.RPC_URL || scenario.rpcUrl)
    if (meta.block.number < scenario.headBlock) {
      throw new Error(`the subgraph is at block ${meta.block.number}; the scenario ends at ${scenario.headBlock}`)
    }
  }
  const head = scenario.headBlock

  // how the graph-node names each entity's queries, and which of its fields are references
  const schema = (
    await graphql(
      url,
      `{ __schema { queryType { fields { name type { kind name ofType { kind name ofType { kind name ofType { kind name } } } } } } } }`
    )
  ).__schema
  const single = {}
  const plural = {}
  for (const query of schema.queryType.fields) {
    const target = unwrap(query.type)
    if (target.kind !== "OBJECT") continue
    if (target.list) plural[target.name] = query.name
    else single[target.name] = query.name
  }
  const references = {}
  async function isReference(entity, field) {
    if (!references[entity]) {
      const type = (
        await graphql(
          url,
          `{ __type(name: "${entity}") { fields { name type { kind name ofType { kind name ofType { kind name ofType { kind name } } } } } } }`
        )
      ).__type
      references[entity] = {}
      for (const candidate of type.fields) references[entity][candidate.name] = unwrap(candidate.type).kind === "OBJECT"
    }
    return references[entity][field]
  }

  const failures = []

  // Every entity of a kind as it was at a block, a thousand at a time. The pages follow the ids:
  // a hosted endpoint refuses to skip more than a few thousand entities.
  const all = async (entity, selection, at, filter = "") => {
    const items = []
    let last = null
    for (;;) {
      const filters = []
      if (filter) filters.push(`{ ${filter} }`)
      if (last !== null) filters.push(`{ id_gt: "${last}" }`)
      let where = ""
      if (filters.length === 1) where = `where: ${filters[0]}, `
      if (filters.length === 2) where = `where: { and: [${filters.join(", ")}] }, `
      const page = (await graphql(url, `{ ${plural[entity]}(first: 1000, orderBy: id, ${where}${at}) { id ${selection} } }`))[plural[entity]]
      items.push(...page)
      if (page.length < 1000) return items
      last = page[page.length - 1].id
    }
  }

  // makes checks of the kinds integration/expected.js writes, against the entities as they were at a block
  const run = async (checks, at) => {
    for (const check of checks) {
      if (check.kind === "count") {
        const total = (await all(check.entity, "", at)).length
        if (total !== check.count) failures.push(`${check.entity}: ${total} entities, expected ${check.count}`)
        continue
      }

      const name = single[check.entity]
      if (check.kind === "absent") {
        const found = (await graphql(url, `{ ${name}(id: "${check.id}", ${at}) { id } }`))[name]
        if (found !== null) failures.push(`${check.entity} ${check.id}: exists, expected none`)
        continue
      }

      const reference = await isReference(check.entity, check.field)
      const selection = reference ? `${check.field} { id }` : check.field
      const found = (await graphql(url, `{ ${name}(id: "${check.id}", ${at}) { ${selection} } }`))[name]
      if (found === null) {
        failures.push(`${check.entity} ${check.id}: missing`)
        continue
      }
      let actual = normalized(found[check.field])
      let expected = check.value
      if (reference && Array.isArray(found[check.field]) && expected !== null) {
        // A graph-node returns the entities a list refers to in the order of their ids, whatever
        // order the list holds them in, so only which entities they are can be compared.
        const inIdOrder = (text) => `[${text.slice(1, -1).split(", ").filter((id) => id !== "").sort().join(", ")}]`
        actual = inIdOrder(actual)
        expected = inIdOrder(expected)
      }
      if (actual !== expected) {
        failures.push(`${check.entity} ${check.id} ${check.field}: ${actual}, expected ${expected}`)
      }
    }
  }

  const at = `block: { number: ${head} }`
  const events = await decodedEvents(chain, scenario)
  const rateUpdates = latestRateUpdates(events)
  // the graph-node indexes the scenario's own addresses, so nothing is renamed
  const checks = await expectations(chain, scenario, events, (address) => address.toLowerCase())
  await run(checks, at)

  const finalFailures = failures.length
  console.log(`${checks.length - finalFailures} of ${checks.length} checks agree with the chain at block ${head}`)

  /***************************************************/
  /*** Fields read from the contracts, when refreshed ***/
  /***************************************************/

  let refreshed = 0
  let unread = 0
  let byPool = 0
  const same = (what, actual, expected) => {
    refreshed += 1
    if (normalized(actual) !== normalized(expected)) failures.push(`${what}: ${normalized(actual)}, expected ${expected}`)
  }
  const deploymentOf = {}
  const latest = (pool) => deploymentOf[pool].poolVersion === "c31e2286"
  const infoOf = (pool) => ({ address: deploymentOf[pool].poolInfoUtils, iface: sourcesFor(deploymentOf[pool]).info.iface })
  const poolAt = (pool) => ({ address: pool, iface: sourcesFor(deploymentOf[pool]).pool.iface })

  async function pendingInflator(pool, block) {
    const snapshot = await graphql(url, `{ pool(id: "${pool}", block: { number: ${block} }) { updatedAtBlockNumber } }`)
    if (Number(snapshot.pool.updatedAtBlockNumber) !== block) return null
    return (await chain.call(infoOf(pool), "poolLoansInfo", [pool], block))[1]
  }

  async function loanInflator(pool, block) {
    return (await pendingInflator(pool, block)) ?? (await chain.call(poolAt(pool), "inflatorInfo", [], block))[0]
  }

  const pools = await all(
    "Pool",
    `id updatedAtBlockNumber factory { id } quoteToken { id } collateralToken { id }
     poolSize debt inflator inflatorWad borrowRate rateAtTarget utilization lendRate quoteTokenBalance collateralBalance
     escrowedQuote availableQuote quoteSurplus quoteSurplusClaimable quoteSurplusLotRemaining
     collateralSurplus collateralSurplusClaimable collateralSurplusLotRemaining`,
    at
  )
  for (const pool of pools) {
    deploymentOf[pool.id] = scenario.deployments.find((deployment) => deployment.factory.address === pool.factory.id)
    const block = Number(pool.updatedAtBlockNumber)
    const what = (name, atBlock = block) => `Pool ${pool.id} ${name} at block ${atBlock}`
    const rates = await poolRates(chain, poolAt(pool.id), block, rateUpdates.get(pool.id))
    same(what("borrowRate", rates.rateBlock), pool.borrowRate, decimal(rates.borrowRate))
    same(what("lendRate", rates.rateBlock), pool.lendRate, decimal(rates.lendRate))
    if (block === 0) {
      unread += 1
      continue
    }
    const info = infoOf(pool.id)
    const [poolSize, inflator] = await chain.call(info, "poolLoansInfo", [pool.id], block)
    const [debt] = await chain.call(poolAt(pool.id), "debtInfo", [], block)
    const [escrowed] = await chain.call(poolAt(pool.id), "escrowedQuote", [], block)
    const [available] = await chain.call(info, "availableQuoteTokenAmount", [pool.id], block)
    const quoteSurplus = await chain.call(info, "poolQuoteSurplusInfo", [pool.id], block)
    const collateralSurplus = await chain.call(info, "poolCollateralSurplusInfo", [pool.id], block)
    const balance = async (token, scaleGetter) => {
      const [raw] = await chain.call({ address: token.id, iface: BALANCE }, "balanceOf", [pool.id], block)
      const [scale] = await chain.call(poolAt(pool.id), scaleGetter, [], block)
      return raw * scale
    }

    same(what("poolSize"), pool.poolSize, decimal(poolSize))
    same(what("inflator"), pool.inflator, decimal(inflator))
    same(what("inflatorWad"), pool.inflatorWad, inflator)
    same(what("debt"), pool.debt, decimal(debt))
    same(what("rateAtTarget"), pool.rateAtTarget, decimal(rates.rateAtTarget))
    same(what("utilization"), pool.utilization, decimal(rates.utilization))
    same(what("quoteTokenBalance"), pool.quoteTokenBalance, decimal(await balance(pool.quoteToken, "quoteTokenScale")))
    same(what("collateralBalance"), pool.collateralBalance, decimal(await balance(pool.collateralToken, "collateralScale")))
    same(what("escrowedQuote"), pool.escrowedQuote, decimal(escrowed))
    same(what("availableQuote"), pool.availableQuote, decimal(available))
    same(what("quoteSurplus"), pool.quoteSurplus, decimal(quoteSurplus[0]))
    same(what("quoteSurplusClaimable"), pool.quoteSurplusClaimable, decimal(quoteSurplus[1]))
    same(what("quoteSurplusLotRemaining"), pool.quoteSurplusLotRemaining, decimal(quoteSurplus[2]))
    same(what("collateralSurplus"), pool.collateralSurplus, decimal(collateralSurplus[0]))
    same(what("collateralSurplusClaimable"), pool.collateralSurplusClaimable, decimal(collateralSurplus[1]))
    same(what("collateralSurplusLotRemaining"), pool.collateralSurplusLotRemaining, decimal(collateralSurplus[2]))
  }

  for (const bucket of await all("Bucket", `id pool { id } bucketIndex updatedAtBlockNumber balancesAtBlockNumber
      bucketPrice deposit collateral lpb exchangeRate priceWad depositWad collateralWad lpbWad
      projectedAtBlockNumber projectedDeposit projectedLent`, at)) {
    const priceBlock = Number(bucket.updatedAtBlockNumber)
    const balancesBlock = Number(bucket.balancesAtBlockNumber)
    const what = (name, block) => `Bucket ${bucket.bucketIndex} of ${bucket.pool.id} ${name} at block ${block}`
    const pool = poolAt(bucket.pool.id)
    if (priceBlock > 0) {
      const [price] = await chain.call(infoOf(bucket.pool.id), "bucketInfo", [bucket.pool.id, bucket.bucketIndex], priceBlock)
      same(what("bucketPrice", priceBlock), bucket.bucketPrice, decimal(price))
      same(what("priceWad", priceBlock), bucket.priceWad, price)
      const [lp, collateral, deposit] = await chain.call(pool, "bucketInfo", [bucket.bucketIndex], priceBlock)
      same(what("depositWad", priceBlock), bucket.depositWad, deposit)
      same(what("collateralWad", priceBlock), bucket.collateralWad, collateral)
      same(what("lpbWad", priceBlock), bucket.lpbWad, lp)
    } else {
      // The only events for a bucket may predate its reader.
      same(what("bucketPrice", priceBlock), bucket.bucketPrice, "0")
    }
    // Transfers can refresh a bucket without refreshing the pool's inflator.
    // Reconstruct the last projection separately from the stored balances.
    const project = async (block) => {
      const inflator = await pendingInflator(pool.address, block)
      if (inflator === null) return null
      return guarded(() => chain.call(pool, "bucketDepositAt", [bucket.bucketIndex, inflator], block))
    }
    const projectedAt = Number(bucket.projectedAtBlockNumber)
    let projection = latest(pool.address) && priceBlock > 0 ? await project(priceBlock) : null
    if (projection) {
      same(what("projectedAtBlockNumber", priceBlock), bucket.projectedAtBlockNumber, priceBlock)
    } else if (latest(pool.address) && projectedAt > 0 && projectedAt < priceBlock) {
      projection = await project(projectedAt)
    }
    if (!projection) same(what("projectedAtBlockNumber", priceBlock), bucket.projectedAtBlockNumber, null)
    same(what("projectedDeposit", projectedAt), bucket.projectedDeposit, projection ? decimal(projection[2]) : null)
    same(what("projectedLent", projectedAt), bucket.projectedLent, projection ? decimal(projection[3]) : null)
    if (balancesBlock === 0) {
      unread += 1
      continue
    }
    const [lp, collateral, deposit] = await chain.call(pool, "bucketInfo", [bucket.bucketIndex], balancesBlock)
    const [rate] = await chain.call(pool, "bucketExchangeRate", [bucket.bucketIndex], balancesBlock)
    same(what("deposit", balancesBlock), bucket.deposit, decimal(deposit))
    same(what("collateral", balancesBlock), bucket.collateral, decimal(collateral))
    same(what("lpb", balancesBlock), bucket.lpb, decimal(lp))
    same(what("exchangeRate", balancesBlock), bucket.exchangeRate, decimal(rate))
  }

  // Verify the client-facing filter against effective LP at head, including the marked
  // holders that retain claims from an older epoch and the forfeited rows that must disappear.
  const currentLenders = new Set((await all(
    "Lend", "", at, "or: [{ epoch_: { active: true } }, { marked: true }]"
  )).map((row) => row.id))
  for (const lend of await all(
    "Lend",
    `id pool { id } bucket { id } bucketIndex lender updatedAtBlockNumber lpb lpbValueInQuote quoteValueSource depositTime marked liveLpb fundedValueInQuote`,
    at
  )) {
    const block = Number(lend.updatedAtBlockNumber)
    const what = (name) => `Lend of ${lend.lender} in bucket ${lend.bucketIndex} of ${lend.pool.id} ${name} at block ${block}`
    const pool = poolAt(lend.pool.id)
    const [headLp] = await chain.call(pool, "lenderInfo", [lend.bucketIndex, lend.lender], head)
    same(`current lender query at block ${head} for ${lend.id}`, currentLenders.has(lend.id), headLp > 0n)
    const position = [lend.pool.id, lend.bucketIndex, lend.lender]
    const [poolLp, depositTime] = await chain.call(pool, "lenderInfo", [lend.bucketIndex, lend.lender], block)
    same(what("lpb"), lend.lpb, decimal(poolLp))

    let marked, liveLp, liveWorth, fundedWorth
    const reader = infoOf(lend.pool.id)
    const byReader = await guarded(() => chain.call(reader, "lenderPosition", position, block))
    same(what("quoteValueSource"), lend.quoteValueSource, byReader === null ? pool.address : reader.address)
    if (byReader === null) {
      // Value only the unfunded LP against the stored bucket balances.
      byPool += 1
      let queueStart, queueHead
      ;[marked, queueStart, fundedWorth, queueHead] = await chain.call(pool, "lenderExit", [lend.bucketIndex, lend.lender], block)
      const funded = marked && queueHead > queueStart ? queueHead - queueStart : 0n
      liveLp = funded < poolLp ? poolLp - funded : 0n
      liveWorth = await positionWorth(lend, liveLp, block)
    } else {
      let lp
      ;[lp, marked, liveLp, liveWorth, fundedWorth] = byReader
      same(what("lpb, by the reader"), lend.lpb, decimal(lp))
    }
    same(what("marked"), lend.marked, marked)
    same(what("liveLpb"), lend.liveLpb, decimal(liveLp))
    same(what("lpbValueInQuote"), lend.lpbValueInQuote, decimal(liveWorth + fundedWorth))
    same(what("fundedValueInQuote"), lend.fundedValueInQuote, decimal(fundedWorth))
    same(what("depositTime"), lend.depositTime, depositTime ?? null)
  }

  for (const loan of await all("Loan", `id pool { id } loanId status updatedAtBlockNumber t0debt collateralPledged t0Tp thresholdPrice
      stopInflator skipped lenderClaim claimInflator claimAtBlockNumber`, at)) {
    const block = Number(loan.updatedAtBlockNumber)
    if (block === 0) {
      unread += 1
      continue
    }
    const what = (name, atBlock = block) => `Loan ${loan.loanId} of ${loan.pool.id} ${name} at block ${atBlock}`
    const [, t0Debt, collateral, t0Tp] = await chain.call(poolAt(loan.pool.id), "loanDetails", [loan.loanId], block)
    same(what("t0debt"), loan.t0debt, decimal(t0Debt))
    same(what("collateralPledged"), loan.collateralPledged, decimal(collateral))
    same(what("t0Tp"), loan.t0Tp, decimal(t0Tp))
    // t0Tp at the pool's inflator: a product of two 18-decimal numbers, of which a BigDecimal keeps 34 digits
    // The loan uses the cached projection if the pool refreshed in this block,
    // and the pool's persisted inflator when the external readers were unavailable.
    const inflator = t0Debt === 0n ? 0n : await loanInflator(loan.pool.id, block)
    const pool = poolAt(loan.pool.id)
    let claimAt = null, claim = null
    if (latest(pool.address)) {
      const readClaim = async (atBlock, factor) => {
        if (factor === null) return ["0", "0", "0", null]
        const [stop, skipped] = await chain.call(pool, "loanStop", [loan.loanId], atBlock)
        const [worth] = await chain.call(pool, "loanClaim", [loan.loanId, factor], atBlock)
        return [decimal(stop), decimal(skipped), decimal(worth), decimal(factor)]
      }
      claim = await guarded(() => readClaim(block, t0Debt === 0n ? null : inflator))
      if (claim) {
        claimAt = block
      } else if (loan.claimAtBlockNumber !== null && Number(loan.claimAtBlockNumber) < block) {
        // The two guarded reads are saved together. A failed refresh must leave
        // both at their previous block, including that block's exact inflator.
        claimAt = Number(loan.claimAtBlockNumber)
        const [, debt] = await chain.call(pool, "loanDetails", [loan.loanId], claimAt)
        claim = await readClaim(claimAt, debt === 0n ? null : await loanInflator(pool.address, claimAt))
      }
    }
    same(what("claimAtBlockNumber"), loan.claimAtBlockNumber, claimAt)
    const claimFields = ["stopInflator", "skipped", "lenderClaim", "claimInflator"]
    claimFields.forEach((key, i) => same(what(key, claimAt ?? block), loan[key], claim ? claim[i] : null))
    const product = t0Tp * inflator * 10n ** 4n
    const difference = scaled(loan.thresholdPrice) - product
    refreshed += 1
    if ((difference < 0n ? -difference : difference) * 10n ** 30n > product) {
      // written out in full: the exact product has more digits than `decimal` allows a BigDecimal
      const digits = product.toString().padStart(41, "0")
      failures.push(`${what("thresholdPrice")}: ${loan.thresholdPrice}, expected ${digits.slice(0, -40)}.${digits.slice(-40)}`)
    }
  }

  // A bucket price is fixed by its index. Use the last price the mapping could
  // have observed by the valuation block, even when that block's reader reverted.
  async function positionWorth(lend, lp, block) {
    if (lp === 0n) return 0n
    const pool = poolAt(lend.pool.id)
    const index = lend.bucketIndex
    const [supply, collateral, deposit] = await chain.call(pool, "bucketInfo", [index], block)
    if (deposit === 0n && collateral === 0n) return 0n
    if (latest(pool.address)) {
      if (collateral === 0n) return lpQuoteValue(lp, supply, deposit, collateral, 0n)
      const snapshot = await graphql(url, `{ bucket(id: "${lend.bucket.id}", block: { number: ${block} }) { updatedAtBlockNumber } }`)
      const priceBlock = Number(snapshot.bucket.updatedAtBlockNumber)
      if (priceBlock > 0) {
        const [price] = await chain.call(infoOf(pool.address), "bucketInfo", [pool.address, index], priceBlock)
        return lpQuoteValue(lp, supply, deposit, collateral, price)
      }
    }
    const [rate] = await chain.call(pool, "bucketExchangeRate", [index], block)
    return lp * rate / WAD
  }

  const currentNftLends = new Set((await all(
    "PositionLend", "", at, "epoch_: { active: true }"
  )).map((row) => row.id))
  for (const lend of await all(
    "PositionLend",
    `id pool { id } bucket { id } bucketIndex updatedAtBlockNumber quoteValueUpdatedAtBlockNumber lpb lpbValueInQuote depositTime position { tokenId positionManager { id } }`,
    at
  )) {
    const block = Number(lend.updatedAtBlockNumber)
    const manager = { address: lend.position.positionManager.id, iface: sourcesFor(deploymentOf[lend.pool.id]).manager.iface }
    const what = (name) => `PositionLend of token ${lend.position.tokenId} in bucket ${lend.bucketIndex} ${name} at block ${block}`
    const [headLp] = await chain.call(manager, "getPositionInfo", [lend.position.tokenId, lend.bucketIndex], head)
    same(`current NFT lender query at block ${head} for ${lend.id}`, currentNftLends.has(lend.id), headLp > 0n)
    const [lp, depositTime] = await chain.call(manager, "getPositionInfo", [lend.position.tokenId, lend.bucketIndex], block)
    same(what("lpb"), lend.lpb, decimal(lp))
    same(what("depositTime"), lend.depositTime, depositTime ?? null)
    const valuedAt = Number(lend.quoteValueUpdatedAtBlockNumber)
    let worth = await guarded(() => positionWorth(lend, lp, block))
    if (worth !== null) {
      same(what("quoteValueUpdatedAtBlockNumber"), valuedAt, block)
    } else if (valuedAt === 0) {
      worth = 0n
    } else if (valuedAt >= block) {
      failures.push(`${what("quoteValueUpdatedAtBlockNumber")}: unavailable valuation at block ${valuedAt}`)
    } else {
      const [valuedLp] = await chain.call(manager, "getPositionInfo", [lend.position.tokenId, lend.bucketIndex], valuedAt)
      worth = await guarded(() => positionWorth(lend, valuedLp, valuedAt))
      if (worth === null) failures.push(`${what("lpbValueInQuote")}: unavailable at valuation block ${valuedAt}`)
    }
    if (worth !== null) same(what("lpbValueInQuote"), lend.lpbValueInQuote, decimal(worth))
  }

  const refreshedFailures = failures.length - finalFailures
  console.log(
    `${refreshed - refreshedFailures} of ${refreshed} refreshed fields agree with the chain at the block they were read in` +
      (unread === 0 ? "" : ` (${unread} entities have not been read from the contracts yet)`) +
      (byPool === 0 ? "" : ` (${byPool} of the lends read from the pool itself, in a block its reader could not be read in)`)
  )

  /*******************************************/
  /*** The grant fund, on a network with one ***/
  /*******************************************/

  if (grants) {
    const before = failures.length
    const grantChecks = await grantExpectations(chain, grants, await grantEvents(chain, grants, head), head)
    await run(grantChecks, at)
    console.log(
      `${grantChecks.length - (failures.length - before)} of ${grantChecks.length} grant fund checks agree with the chain at block ${head}`
    )
  }

  /******************************************/
  /*** Hostile tokens and arguments, local ***/
  /******************************************/

  const hostileFile = path.join(OUT, "hostile.json")
  if (!configFile && fs.existsSync(hostileFile)) {
    const hostile = JSON.parse(fs.readFileSync(hostileFile, "utf8"))
    if (meta.block.number < hostile.headBlock) {
      throw new Error(`the subgraph is at block ${meta.block.number}; the hostile transactions end at ${hostile.headBlock}`)
    }
    const before = failures.length
    await run(hostile.checks, `block: { number: ${hostile.headBlock} }`)
    console.log(
      `${hostile.checks.length - (failures.length - before)} of ${hostile.checks.length} checks hold after the hostile tokens and arguments, at block ${hostile.headBlock}`
    )
  }

  for (const failure of failures) console.error(failure)
  if (failures.length !== 0) process.exit(1)
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`reconcile: ${error.message}`)
    process.exit(1)
  })
}

module.exports = { checkpoint, latestRateUpdates, lpQuoteValue, poolRates }
