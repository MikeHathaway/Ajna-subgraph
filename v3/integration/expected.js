// What the chain says the subgraph's entities must hold once every event of a scenario has been
// handled. It is worked out from the chain alone: its logs, and the contracts' own state at the
// last block. Nothing here comes from the mappings, so a difference is a fault in one or the other.
//
// Only what does not depend on when an entity was last refreshed is checked: which entities
// exist, how many events were recorded, and the fields that change only through events naming
// the entity, which must therefore equal the chain's final state exactly. Fields that drift
// between events, such as a bucket's deposit, are left to integration/reconcile.js, which reads
// the chain at the block each entity says it was refreshed in.
//
// Each check is one of
//   { kind: "count",  entity, count }
//   { kind: "field",  entity, id, field, value }
//   { kind: "absent", entity, id }
// with ids and values written as a graph-node returns them.
const { defaultAbiCoder: coder } = require("@ethersproject/abi")

const { interfaceOf } = require("./chain")

const { sourcesFor } = require("./events")
const TOKEN = interfaceOf("tokens/ERC20")

const ZERO_ADDRESS = "0x" + "00".repeat(20)
const LAST_BUCKET = 7388n
// the longest name or symbol the subgraph keeps, in UTF-16 code units (MAX_TOKEN_TEXT_LENGTH)
const TEXT_LIMIT = 128
// what a node says of a call the contract did not complete, as opposed to a call it could not make
const REVERTED = /revert|out of gas|invalid opcode|invalid jump|bad instruction|stack (under|over)flow|vm execution error/i

// the entity that records each event; the five LP rights events have none
const EVENT_ENTITY = {
  PoolCreated: "PoolCreated",
  AddCollateral: "AddCollateral",
  AddQuoteToken: "AddQuoteToken",
  MoveQuoteToken: "MoveQuoteToken",
  RemoveCollateral: "RemoveCollateral",
  RemoveQuoteToken: "RemoveQuoteToken",
  MarkQuoteForWithdrawal: "MarkQuoteForWithdrawal",
  MarkForWithdrawal: "MarkForWithdrawal",
  SetExitDelegates: "SetExitDelegates",
  BucketBankruptcy: "BucketBankruptcy",
  ExitRemainderToSurplus: "ExitRemainderToSurplus",
  ExitEscrowToSurplus: "ExitEscrowToSurplus",
  ExitForfeited: "ExitForfeited",
  ExitQueueFunded: "ExitQueueFunded",
  TransferLP: "TransferLP",
  DrawDebt: "DrawDebt",
  RepayDebt: "RepayDebt",
  MoveLoan: "MoveLoan",
  ImproveLoan: "ImproveLoan",
  LoanClosed: "LoanClosed",
  LoanCalled: "LoanCalled",
  SetBorrowerDelegates: "SetBorrowerDelegates",
  KickQuoteSurplusAuction: "SurplusAuctionKick",
  KickCollateralSurplusAuction: "SurplusAuctionKick",
  TakeQuoteSurplus: "SurplusAuctionTake",
  TakeCollateralSurplus: "SurplusAuctionTake",
  Flashloan: "Flashloan",
  UpdateInterestRate: "UpdateInterestRate",
  InterestUpdateFailure: "InterestUpdateFailure",
  Mint: "Mint",
  Burn: "Burn",
  MemorializePosition: "MemorializePosition",
  RedeemPosition: "RedeemPosition",
  MoveLiquidity: "MoveLiquidity",
  Transfer: "Transfer",
  Approval: "Approval",
  ApprovalForAll: "ApprovalForAll"
}

// A renewal's old id is deleted. Only its accompanying repayment can use it again.
const SECONDARY = new Set([
  "LoanClosed", "ImproveLoan", "UpdateInterestRate", "InterestUpdateFailure", "ExitQueueFunded",
  "BucketBankruptcy", "ExitEscrowToSurplus", "ExitRemainderToSurplus"
])

const utf8 = (text) => Buffer.from(text, "utf8").toString("hex")

// graph-node v0.45.0 normalizes each BigDecimal operation with bigdecimal 0.1.2's with_prec(34).
// For unsigned contract amounts this rounds half up. For signed values that version estimates
// the digit count from the bit length and truncates a negative remainder toward zero.
function graphInteger(value) {
  const negative = value < 0n
  const digits = negative ? Math.floor((-value).toString(2).length / 3.3219280949) : value.toString().length
  if (digits <= 34) return value
  const unit = 10n ** BigInt(digits - 34)
  return ((negative ? value : value + unit / 2n) / unit) * unit
}

// Apply Graph precision before placing the decimal point, without converting an amount to Number.
function decimal(value, decimals = 18) {
  const rounded = graphInteger(value)
  const sign = rounded < 0n ? "-" : ""
  const digits = (rounded < 0n ? -rounded : rounded).toString().padStart(decimals + 1, "0")
  const whole = digits.slice(0, digits.length - decimals)
  const fraction = digits.slice(digits.length - decimals).replace(/0+$/, "")
  return sign + (fraction === "" ? whole : `${whole}.${fraction}`)
}

// the id of the entity that records an event: its transaction hash, then its log index as four
// bytes, lowest first
function eventId(event) {
  const index = event.logIndex.toString(16).padStart(8, "0")
  return event.transactionHash + index.match(/../g).reverse().join("")
}

// A token's name or symbol as the subgraph keeps it, from what the token answered in a block.
// Anyone can deploy a pool for any token, so the answer may be anything, and this follows the
// mapping step by step:
//
//   - the answer is taken as a string, or failing that its first 32 bytes as a bytes32, which is
//     how some tokens return them; an answer that is neither, or none at all, gives "unknown"
//   - a graph-node reads bytes that are not UTF-8 as replacement characters
//   - the text is cut to TEXT_LIMIT, one unit sooner if that would split a character that takes two
//   - null characters, which Postgres does not store, are dropped
async function tokenText(chain, token, fn, block) {
  let answer
  try {
    answer = await chain.rpc("eth_call", [{ to: token, data: TOKEN.encodeFunctionData(fn, []) }, "0x" + block.toString(16)])
  } catch (error) {
    if (!REVERTED.test(error.message)) throw error
    return "unknown"
  }

  let bytes
  try {
    // a string is encoded as the bytes of its text
    bytes = coder.decode(["bytes"], answer)[0]
  } catch (error) {
    if (answer.length < 2 + 64) return "unknown"
    bytes = answer.slice(0, 2 + 64)
  }
  const text = Buffer.from(bytes.slice(2), "hex").toString("utf8")

  let end = Math.min(text.length, TEXT_LIMIT)
  const last = text.charCodeAt(end - 1)
  if (text.length > TEXT_LIMIT && last >= 0xd800 && last <= 0xdbff) end -= 1
  return text.slice(0, end).replace(/\u0000/g, "")
}

// the decimals a pool's scale for a token stands for: the scale is 10^(18 - decimals)
function decimalsOfScale(scale) {
  const digits = scale.toString()
  if (!/^10{0,18}$/.test(digits)) throw new Error(`${digits} is not a scale a pool can have`)
  return 19 - digits.length
}

async function expectations(chain, scenario, events, alias) {
  const head = scenario.headBlock
  const checks = []
  const field = (entity, id, name, value) => checks.push({ kind: "field", entity, id, field: name, value: value === null ? null : String(value) })
  const absent = (entity, id) => checks.push({ kind: "absent", entity, id })
  const count = (entity, total) => checks.push({ kind: "count", entity, count: total })
  const read = (address, iface, fn, args = []) => chain.call({ address, iface }, fn, args, head)

  // ids, as the mappings build them
  const bucketId = (pool, index) => pool + utf8(`#${index}`)
  const epochId = (pool, index, startBlock) => bucketId(pool, index) + utf8(`|${startBlock}`)
  const lendId = (pool, index, lender) => bucketId(pool, index) + utf8("|") + alias(lender).slice(2)
  const loanEntityId = (pool, loanId) => pool + utf8("|") + loanId.slice(2)
  const positionId = (manager, tokenId) => alias(manager) + utf8(`|${tokenId}`)

  /******************************/
  /*** What the events mention ***/
  /******************************/

  const eventCounts = {}
  const pools = {}
  const managers = {}
  const tokens = {} // address -> { poolCount, and the pool, role and block the Token was created from }
  const pairKey = (...parts) => parts.join("|")

  for (const event of events) {
    const { name, args } = event

    // a mint's and a burn's Transfer are recorded as Mint and Burn only
    const unrecorded =
      event.kind === "manager" && name === "Transfer" && (args.from === ZERO_ADDRESS || args.to === ZERO_ADDRESS)
    if (EVENT_ENTITY[name] && !unrecorded) eventCounts[EVENT_ENTITY[name]] = (eventCounts[EVENT_ENTITY[name]] || 0) + 1

    if (event.kind === "factory") {
      pools[args.pool_.toLowerCase()] = {
        deployment: event.deployment,
        created: event,
        actions: 0,
        renewals: new Map(),
        funding: new Map(),
        collateral: args.collateral_.toLowerCase(),
        quote: args.quote_.toLowerCase(),
        buckets: new Set(),
        lends: new Map(),
        loans: new Map(),
        allowances: new Map(),
        transferors: new Map(),
        delegates: new Map(),
        exitDelegates: new Map(),
        bankruptcies: new Map(),
        marks: new Map(),
        kicks: { Quote: 0, Collateral: 0 },
        failures: 0,
        flashloaned: {}
      }
      // a Token is created by the first pool that names it, from what can be read in that pool's block
      for (const [role, address] of [["collateral", args.collateral_], ["quote", args.quote_]]) {
        const token = address.toLowerCase()
        if (!tokens[token]) tokens[token] = { poolCount: 0, pool: args.pool_.toLowerCase(), role, block: event.block }
        tokens[token].poolCount += 1
      }
      continue
    }

    if (event.kind === "manager") {
      const manager = (managers[event.address] = managers[event.address] || { deployment: event.deployment, tokens: new Map() })
      if (name === "Mint") manager.tokens.set(args.tokenId.toString(), { pool: args.pool.toLowerCase(), indexes: new Map() })
      const position = args.tokenId === undefined ? undefined : manager.tokens.get(args.tokenId.toString())
      if (position !== undefined) {
        const indexes = name === "MoveLiquidity" ? [args.fromIndex, args.toIndex] : args.indexes || []
        for (const index of indexes) {
          const epoch = pools[position.pool].bankruptcies.get(index) || 0
          position.indexes.set(index, { block: event.block, epoch })
        }
      }
      continue
    }

    const pool = pools[event.address]
    const repayment = name === "RepayDebt" && pool.renewals.has(args.loanId) &&
      pool.renewals.get(args.loanId) === event.transactionHash
    if (!SECONDARY.has(name) && !repayment) pool.actions += 1
    const lend = (index, address) => {
      const lender = address.toLowerCase()
      const key = pairKey(index, lender)
      // The mapping reads the final holder balance once in a block; its epoch is the one at that read.
      if (pool.lends.get(key)?.block !== event.block) {
        pool.lends.set(key, { index, lender, block: event.block, epoch: pool.bankruptcies.get(index) || 0 })
      }
    }
    const loan = (loanId, index) => {
      if (!pool.loans.has(loanId)) pool.loans.set(loanId, { firstBlock: event.block, booked: event.block, index })
      return pool.loans.get(loanId)
    }
    const allowance = (owner, spender, index) =>
      pool.allowances.set(pairKey(owner, spender, index), { owner: owner.toLowerCase(), spender: spender.toLowerCase(), index })

    // Claims can leave the LP cursor in place. Replay the amounts that are unavailable
    // from the lenderExit getter and check the cursor and remaining LP against it below.
    if (name === "RemoveQuoteToken" || name === "RemoveCollateral") {
      const place = pool.marks.get(pairKey(args.index, (args.lender || args.claimer).toLowerCase()))
      const claimed = place !== undefined && place.lp > 0n
      field(name, eventId(event), "isExitClaim", claimed)
      if (claimed) {
        if (args.lpRedeemed > 0n) {
          place.lp -= args.lpRedeemed
          place.claimedQuote = place.claimedCollateral = 0n
        } else if (name === "RemoveQuoteToken") place.claimedQuote += args.amount
        else place.claimedCollateral += args.amount
      }
    }
    const isMark = name === "MarkQuoteForWithdrawal" || name === "MarkForWithdrawal"
    if (name === "AddQuoteToken" || name === "RemoveQuoteToken" || isMark) {
      pool.buckets.add(args.index)
      if (name === "MarkForWithdrawal") field(name, eventId(event), "marker", alias(args.marker))
      lend(args.index, args.lender)
      if (name === "RemoveQuoteToken" && args.amount === 0n && args.lpRedeemed > 0n) {
        field(name, eventId(event), "amount", "0")
        field(name, eventId(event), "lpRedeemed", decimal(args.lpRedeemed))
      }
      if (isMark) {
        const lender = args.lender.toLowerCase()
        pool.marks.set(pairKey(args.index, lender), {
          index: args.index, lender, lp: args.lp, claimedQuote: 0n, claimedCollateral: 0n
        })
      }
    } else if (name === "AddCollateral") {
      pool.buckets.add(args.index)
      lend(args.index, args.actor)
    } else if (name === "RemoveCollateral") {
      pool.buckets.add(args.index)
      lend(args.index, args.claimer)
    } else if (name === "MoveQuoteToken") {
      pool.buckets.add(args.from).add(args.to)
      lend(args.from, args.lender)
      lend(args.to, args.lender)
    } else if (name === "SetExitDelegates") {
      for (const delegate of args.delegates) {
        pool.exitDelegates.set(pairKey(args.lender, delegate), { lender: args.lender.toLowerCase(), delegate: delegate.toLowerCase() })
      }
    } else if (name === "BucketBankruptcy") {
      pool.buckets.add(args.index)
      pool.bankruptcies.set(args.index, event.block)
      field("BucketBankruptcy", eventId(event), "lpForfeited", decimal(args.lpForfeited))
    } else if (name === "ExitRemainderToSurplus" || name === "ExitEscrowToSurplus") {
      pool.buckets.add(args.index)
      field(name, eventId(event), "quote", decimal(args.quote))
      field(name, eventId(event), "collateral", decimal(args.collateral ?? 0n))
    } else if (name === "ExitForfeited") {
      pool.buckets.add(args.index)
      lend(args.index, args.lender)
      const place = pool.marks.get(pairKey(args.index, args.lender.toLowerCase()))
      if (!place || place.lp !== args.lp) throw new Error(`forfeiture differs from marked LP at ${eventId(event)}`)
      place.lp = 0n
      field(name, eventId(event), "lp", decimal(args.lp))
      field(name, eventId(event), "worth", decimal(args.worth))
    } else if (name === "ExitQueueFunded") {
      pool.buckets.add(args.index)
      const funded = pool.funding.get(args.index) || { quote: 0n, collateral: 0n }
      funded.quote += args.quote
      funded.collateral += args.collateral
      pool.funding.set(args.index, funded)
      field(name, eventId(event), "queueStartWad", args.queueHead - args.lp)
      field(name, eventId(event), "queueHeadWad", args.queueHead)
      field(name, eventId(event), "cumulativeQuoteWad", funded.quote)
      field(name, eventId(event), "cumulativeCollateralWad", funded.collateral)
    } else if (name === "TransferLP") {
      for (const index of args.indexes) {
        if (args.lp !== 0n) {
          lend(index, args.owner)
          lend(index, args.newOwner)
        }
        allowance(args.owner, args.newOwner, index)
      }
    } else if (name === "DrawDebt" || name === "RepayDebt") {
      pool.buckets.add(args.bucketIndex)
      loan(args.loanId, args.bucketIndex)
    } else if (name === "LoanClosed") {
      if (args.deleted) loan(args.loanId).deleted = event.block
    } else if (name === "MoveLoan") {
      pool.buckets.add(args.fromBucketIndex).add(args.toBucketIndex)
      const from = loan(args.fromLoanId, args.fromBucketIndex)
      if (args.fromLoanId === args.toLoanId) {
        from.index = args.toBucketIndex
        from.booked = event.block
      } else if (!pool.loans.has(args.toLoanId)) {
        loan(args.toLoanId, args.toBucketIndex).movedFrom = args.fromLoanId
      }
      if (args.fromBucketIndex === args.toBucketIndex && args.debtMoved > 0n) {
        pool.renewals.set(args.fromLoanId, event.transactionHash)
        const id = eventId(event)
        field("MoveLoan", id, "fromLoan", loanEntityId(event.address, args.fromLoanId))
        field("MoveLoan", id, "toLoan", loanEntityId(event.address, args.toLoanId))
        field("MoveLoan", id, "fromBucket", bucketId(event.address, args.fromBucketIndex))
        field("MoveLoan", id, "toBucket", bucketId(event.address, args.toBucketIndex))
      }
    } else if (name === "LoanCalled") {
      const called = loan(args.loanId)
      called.call = eventId(event)
      field(name, called.call, "bucket", bucketId(event.address, called.index))
      for (const share of ["lenderCollateral", "callerCollateral", "surplusCollateral"]) {
        field(name, called.call, share, decimal(args[share]))
      }
    } else if (name === "SetBorrowerDelegates") {
      for (const delegate of args.delegates) {
        pool.delegates.set(pairKey(args.borrower, delegate), { borrower: args.borrower.toLowerCase(), delegate: delegate.toLowerCase() })
      }
    } else if (name === "ApproveLPTransferors" || name === "RevokeLPTransferors") {
      for (const transferor of args.transferors) {
        pool.transferors.set(pairKey(args.lender, transferor), { lender: args.lender.toLowerCase(), transferor: transferor.toLowerCase() })
      }
    } else if (name === "IncreaseLPAllowance" || name === "DecreaseLPAllowance" || name === "RevokeLPAllowance") {
      for (const index of args.indexes) allowance(args.owner, args.spender, index)
    } else if (name === "KickQuoteSurplusAuction") {
      pool.kicks.Quote += 1
    } else if (name === "KickCollateralSurplusAuction") {
      pool.kicks.Collateral += 1
    } else if (name === "Flashloan") {
      const token = args.token.toLowerCase()
      // The mapping adds each displayed event amount to its displayed total. The pool scale
      // is a power of ten, so rounding the native units here gives the same significant digits.
      pool.flashloaned[token] = graphInteger((pool.flashloaned[token] || 0n) + graphInteger(args.amount))
    } else if (name === "InterestUpdateFailure") {
      pool.failures += 1
    }
  }

  for (const entity of [...new Set(Object.values(EVENT_ENTITY))].sort()) count(entity, eventCounts[entity] || 0)

  /*****************************/
  /*** Factories and tokens  ***/
  /*****************************/

  let factoryCount = 0
  for (const [i, deployment] of scenario.deployments.entries()) {
    const FACTORY = sourcesFor(deployment).factory.iface
    const factory = deployment.factory.address
    const [deployed] = await read(factory, FACTORY, "getNumberOfDeployedPools")
    const indexed = Object.values(pools).filter((pool) => pool.deployment === i).length
    if (BigInt(indexed) !== deployed) throw new Error(`factory ${factory} deployed ${deployed} pools but emitted ${indexed} PoolCreated`)
    // A factory entity first appears on PoolCreated or when a manager event needs the factory.
    if (indexed === 0 && !managers[deployment.positionManager.address]) {
      absent("PoolFactory", alias(factory))
      continue
    }
    factoryCount += 1
    const term = deployment.poolVersion === "c31e2286" ? null : (await read(factory, FACTORY, "loanTerm"))[0]
    field("PoolFactory", alias(factory), "poolVersion", deployment.poolVersion)
    field("PoolFactory", alias(factory), "loanTerm", term)
    field("PoolFactory", alias(factory), "poolCount", deployed)
  }
  count("PoolFactory", factoryCount)

  // The token is not asked for its decimals, which it can change its mind about: they are the
  // ones it gave the factory, which the pool keeps as a scale.
  count("Token", Object.keys(tokens).length)
  for (const [token, { poolCount, pool, role, block }] of Object.entries(tokens)) {
    const POOL = sourcesFor(scenario.deployments[pools[pool].deployment]).pool.iface
    const [scale] = await read(pool, POOL, role === "quote" ? "quoteTokenScale" : "collateralScale")
    field("Token", token, "name", await tokenText(chain, token, "name", block))
    field("Token", token, "symbol", await tokenText(chain, token, "symbol", block))
    field("Token", token, "decimals", decimalsOfScale(scale))
    field("Token", token, "poolCount", poolCount)
  }

  /*************/
  /*** Pools ***/
  /*************/

  count("Pool", Object.keys(pools).length)
  let lendCount = 0
  let placeCount = 0
  let allowanceCount = 0
  let delegateCount = 0
  let exitDelegateCount = 0
  let transferorCount = 0
  let loanCount = 0
  let auctionCount = 0

  for (const [address, pool] of Object.entries(pools)) {
    const deployment = scenario.deployments[pool.deployment]
    const sources = sourcesFor(deployment)
    const POOL = sources.pool.iface
    const latest = deployment.poolVersion === "c31e2286"
    const [loanTerm] = await read(address, POOL, "loanTerm")
    const pair = [pool.collateral, pool.quote]
    if (latest) {
      if (pool.created.args.loanTerm_ !== loanTerm) throw new Error(`PoolCreated term disagrees with pool ${address}`)
      pair.push(loanTerm)
    }
    const [registered] = await read(deployment.factory.address, sources.factory.iface, "deployedPool", pair)
    if (registered.toLowerCase() !== address) throw new Error(`factory lookup disagrees with pool ${address}`)
    field("PoolCreated", eventId(pool.created), "loanTerm", loanTerm)
    field("Pool", address, "txCount", pool.actions)
    field("Pool", address, "factory", alias(deployment.factory.address))
    field("Pool", address, "loanTerm", loanTerm)
    field("Pool", address, "collateralToken", pool.collateral)
    field("Pool", address, "quoteToken", pool.quote)

    // totals the subgraph adds up from events, against the pool's own
    for (const key of ["pledgedCollateral", "lenderCollateral"]) {
      const [amount] = await read(address, POOL, key)
      field("Pool", address, key, decimal(amount))
      field("Pool", address, key + "Wad", amount)
    }
    field("Pool", address, "t0debt", decimal((await read(address, POOL, "totalT0Debt"))[0]))
    field("Pool", address, "interestUpdateFailures", pool.failures)
    const [quoteScale] = await read(address, POOL, "quoteTokenScale")
    const [collateralScale] = await read(address, POOL, "collateralScale")
    field("Pool", address, "quoteTokenScale", quoteScale)
    field("Pool", address, "collateralScale", collateralScale)
    field("Pool", address, "quoteTokenFlashloaned", decimal((pool.flashloaned[pool.quote] || 0n) * quoteScale))
    field("Pool", address, "collateralFlashloaned", decimal((pool.flashloaned[pool.collateral] || 0n) * collateralScale))

    // surplus auctions: the pool keeps its latest lot of each kind, and what its takes have burned in all
    let burned = 0n
    for (const [kind, getter] of [["Quote", "quoteSurplusInfo"], ["Collateral", "collateralSurplusInfo"]]) {
      const [unclaimed, kicked, lastKickedSurplus, ajnaBurned] = await read(address, POOL, getter)
      burned += ajnaBurned
      auctionCount += pool.kicks[kind]
      if ((kicked !== 0n) !== (pool.kicks[kind] !== 0)) throw new Error(`pool ${address}: ${kind} kicks and the pool's kick time disagree`)
      if (kicked === 0n) continue
      const auctionId = address + utf8(`|${kind}|${kicked}`)
      field("Pool", address, kind === "Quote" ? "quoteSurplusAuction" : "collateralSurplusAuction", auctionId)
      field("SurplusAuction", auctionId, "kind", kind)
      field("SurplusAuction", auctionId, "kickTime", kicked)
      field("SurplusAuction", auctionId, "lot", decimal(lastKickedSurplus))
      field("SurplusAuction", auctionId, "lotRemaining", decimal(unclaimed))
    }
    field("Pool", address, "totalAjnaBurned", decimal(burned))

    // buckets: debt, and the exit queue, which follows events alone
    for (const index of pool.buckets) {
      const id = bucketId(address, index)
      const [, , , queueHead, queueTail, escrowQuote, escrowCollateral] = await read(address, POOL, "lenderExit", [index, ZERO_ADDRESS])
      field("Bucket", id, "bucketIndex", index)
      const bankruptcyTime = pool.bankruptcies.has(index) ? (await read(address, POOL, "bucketBankruptcyTime", [index]))[0] : 0n
      field("Bucket", id, "bankruptcyTime", bankruptcyTime)
      const currentEpoch = epochId(address, index, pool.bankruptcies.get(index) || 0)
      field("Bucket", id, "epoch", currentEpoch)
      field("BucketEpoch", currentEpoch, "active", true)
      field("Bucket", id, "t0debt", decimal((await read(address, POOL, "bucketT0Debt", [index]))[0]))
      field("Bucket", id, "queueHead", decimal(queueHead))
      field("Bucket", id, "queueTail", decimal(queueTail))
      field("Bucket", id, "queueHeadWad", queueHead)
      field("Bucket", id, "queueTailWad", queueTail)
      field("Bucket", id, "escrowQuote", decimal(escrowQuote))
      field("Bucket", id, "escrowCollateral", decimal(escrowCollateral))
      field("Bucket", id, "escrowQuoteWad", escrowQuote)
      field("Bucket", id, "escrowCollateralWad", escrowCollateral)
      field("Bucket", id, "fundedQuoteWad", pool.funding.get(index)?.quote ?? 0n)
      field("Bucket", id, "fundedCollateralWad", pool.funding.get(index)?.collateral ?? 0n)
      if (latest) field("Bucket", id, "markedLenders", (await read(address, POOL, "bucketMarkedLenders", [index]))[0])
    }

    // Active and marked LP agree with the head of the chain. A retired epoch can retain an
    // untouched holder snapshot; check that row at its last event and the effective LP at head.
    for (const { index, lender, block, epoch } of pool.lends.values()) {
      const id = lendId(address, index, lender)
      const current = epoch === (pool.bankruptcies.get(index) || 0)
      const snapshot = current ? head : block
      const poolContract = { address, iface: POOL }
      const [lp, depositTime] = await chain.call(poolContract, "lenderInfo", [index, lender], snapshot)
      if (lp === 0n) {
        absent("Lend", id)
        continue
      }
      lendCount += 1
      const [marked] = await chain.call(poolContract, "lenderExit", [index, lender], snapshot)
      field("Lend", id, "epoch", epochId(address, index, epoch))
      field("BucketEpoch", epochId(address, index, epoch), "active", current)
      if (!current) {
        const [headLp] = await read(address, POOL, "lenderInfo", [index, lender])
        if (headLp !== (marked ? lp : 0n)) throw new Error(`retired lender LP disagrees with pool: ${id}`)
      }
      field("Lend", id, "lender", alias(lender))
      field("Lend", id, "bucketIndex", index)
      field("Lend", id, "lpb", decimal(lp))
      field("Lend", id, "depositTime", depositTime ?? null)
      field("Lend", id, "marked", marked)
    }

    // exit queue places: one for each lender who is still marked
    for (const { index, lender, claimedQuote, claimedCollateral } of pool.marks.values()) {
      const id = lendId(address, index, lender)
      const [marked, queueStart] = await read(address, POOL, "lenderExit", [index, lender])
      if (!marked) {
        absent("ExitQueuePlace", id)
        continue
      }
      placeCount += 1
      const [lp] = await read(address, POOL, "lenderInfo", [index, lender])
      field("ExitQueuePlace", id, "queueStartWad", queueStart)
      field("ExitQueuePlace", id, "lpbWad", lp)
      field("ExitQueuePlace", id, "claimedQuoteWad", claimedQuote)
      field("ExitQueuePlace", id, "claimedCollateralWad", claimedCollateral)
    }

    // loans: every loan the pool has named is kept, in the state the pool holds it in
    let withDebt = 0
    const liveLoans = new Map()
    for (const [loanId, noted] of pool.loans) {
      loanCount += 1
      const id = loanEntityId(address, loanId)
      const [, t0Debt, collateral, t0Tp, bucketIndex, expiry, inflatorAtDraw] = await read(address, POOL, "loanDetails", [loanId])
      const status = t0Debt !== 0n ? "Active" : collateral !== 0n ? "DebtFree" : "Closed"
      if (t0Debt !== 0n) withDebt += 1
      field("Loan", id, "loanId", loanId)
      const borrower = loanId.slice(0, 42)
      liveLoans.set(borrower, (liveLoans.get(borrower) || 0n) + (status === "Closed" ? 0n : 1n))
      field("Loan", id, "borrower", borrower)
      field("Loan", id, "createdAtBlockNumber", noted.firstBlock)
      field("Loan", id, "counter", BigInt("0x" + loanId.slice(42)))
      field("Loan", id, "status", status)
      field("Loan", id, "t0debt", decimal(t0Debt))
      field("Loan", id, "collateralPledged", decimal(collateral))
      field("Loan", id, "t0Tp", decimal(t0Tp))
      if (status !== "Closed") {
        field("Loan", id, "bucketIndex", bucketIndex)
        field("Loan", id, "expiry", expiry)
        field("Loan", id, "inflatorAtDraw", decimal(inflatorAtDraw))
      } else {
        // Improvements rebook the same id. The last observable draw inflator
        // is the value before the deletion block, even with another move in it.
        if (!noted.deleted) throw new Error(`missing LoanClosed deletion for ${id}`)
        const last = noted.firstBlock === noted.deleted ? null :
          await chain.call({ address, iface: POOL }, "loanDetails", [loanId], noted.deleted - 1)
        field("Loan", id, "inflatorAtDraw", last ? decimal(last[6]) : null)
        field("Loan", id, "bucketIndex", noted.index)
        field("Loan", id, "expiry", BigInt(await chain.timestamp(noted.booked)) + loanTerm)
      }
      if (noted.movedFrom) field("Loan", id, "movedFrom", loanEntityId(address, noted.movedFrom))
      if (noted.call) field("Loan", id, "call", noted.call)
    }
    for (const [borrower, expected] of liveLoans) {
      const [actual] = await read(address, POOL, "liveLoanCount", [borrower])
      if (actual !== expected) throw new Error(`live loan count mismatch in ${address} for ${borrower}: ${actual} != ${expected}`)
    }
    field("Pool", address, "loansCount", withDebt)

    // borrower delegates, LP transferors and LP allowances: those the pool still holds
    for (const { borrower, delegate } of pool.delegates.values()) {
      const id = address + utf8("|") + borrower.slice(2) + utf8("|") + delegate.slice(2)
      const [approved] = await read(address, POOL, "approvedBorrowerDelegates", [borrower, delegate])
      if (approved) {
        delegateCount += 1
        field("BorrowerDelegate", id, "delegate", delegate)
      } else {
        absent("BorrowerDelegate", id)
      }
    }
    for (const { lender, delegate } of pool.exitDelegates.values()) {
      const id = address + utf8("|") + alias(lender).slice(2) + utf8("|") + alias(delegate).slice(2)
      const [approved] = await read(address, POOL, "approvedExitDelegates", [lender, delegate])
      if (approved) {
        exitDelegateCount += 1
        field("ExitDelegate", id, "lender", alias(lender))
        field("ExitDelegate", id, "delegate", alias(delegate))
      } else {
        absent("ExitDelegate", id)
      }
    }
    for (const { lender, transferor } of pool.transferors.values()) {
      const id = address + utf8("|") + alias(lender).slice(2) + utf8("|") + alias(transferor).slice(2)
      const [approved] = await read(address, POOL, "approvedTransferors", [lender, transferor])
      if (approved) {
        transferorCount += 1
        field("LPTransferor", id, "lender", alias(lender))
        field("LPTransferor", id, "transferor", alias(transferor))
      } else {
        absent("LPTransferor", id)
      }
    }
    for (const { owner, spender, index } of pool.allowances.values()) {
      const listId = address + utf8("|") + alias(owner).slice(2) + utf8("|") + alias(spender).slice(2)
      const id = listId + utf8(`|${index}`)
      const [amount] = await read(address, POOL, "lpAllowance", [index, spender, owner])
      // Only allowances at indexes accepted by this version's transferLP are usable.
      if (amount === 0n || index > LAST_BUCKET || (latest && index === 0n)) {
        absent("LPAllowance", id)
      } else {
        allowanceCount += 1
        field("LPAllowance", id, "amountWad", amount)
        field("LPAllowance", id, "index", index)
      }
    }
  }

  count("Lend", lendCount)
  count("ExitQueuePlace", placeCount)
  count("Loan", loanCount)
  count("BorrowerDelegate", delegateCount)
  count("ExitDelegate", exitDelegateCount)
  count("LPTransferor", transferorCount)
  count("LPAllowance", allowanceCount)
  count("SurplusAuction", auctionCount)

  /*****************/
  /*** Positions ***/
  /*****************/

  count("PositionManager", Object.keys(managers).length)
  let positionCount = 0
  let positionLendCount = 0
  for (const [address, manager] of Object.entries(managers)) {
    const MANAGER = sourcesFor(scenario.deployments[manager.deployment]).manager.iface
    let live = 0
    for (const [tokenId, position] of manager.tokens) {
      const id = positionId(address, tokenId)
      const [pool] = await read(address, MANAGER, "poolKey", [tokenId])
      const burned = pool === ZERO_ADDRESS
      if (burned) {
        absent("Position", id)
      } else {
        live += 1
        const [owner] = await read(address, MANAGER, "ownerOf", [tokenId])
        field("Position", id, "positionManager", alias(address))
        field("Position", id, "tokenId", tokenId)
        field("Position", id, "pool", pool.toLowerCase())
        field("Position", id, "owner", alias(owner))
      }
      for (const [index, { block, epoch }] of position.indexes) {
        const lendEntityId = id + utf8(`|${index}`)
        const current = epoch === (pools[position.pool].bankruptcies.get(index) || 0)
        const [lp, depositTime] = await chain.call(
          { address, iface: MANAGER }, "getPositionInfo", [tokenId, index], current ? head : block
        )
        if (lp === 0n) {
          absent("PositionLend", lendEntityId)
        } else {
          positionLendCount += 1
          field("PositionLend", lendEntityId, "epoch", epochId(position.pool, index, epoch))
          field("BucketEpoch", epochId(position.pool, index, epoch), "active", current)
          if (!current) {
            const [headLp] = await read(address, MANAGER, "getPositionInfo", [tokenId, index])
            if (headLp !== 0n) throw new Error(`retired NFT position still holds LP: ${lendEntityId}`)
          }
          field("PositionLend", lendEntityId, "position", id)
          field("PositionLend", lendEntityId, "bucketIndex", index)
          field("PositionLend", lendEntityId, "lpb", decimal(lp))
          field("PositionLend", lendEntityId, "depositTime", depositTime ?? null)
        }
      }
    }
    positionCount += live
    field("PositionManager", alias(address), "factory", alias(scenario.deployments[manager.deployment].factory.address))
    field("PositionManager", alias(address), "positionCount", live)
  }
  count("Position", positionCount)
  count("PositionLend", positionLendCount)

  return checks
}

module.exports = { decimal, expectations, tokenText }
