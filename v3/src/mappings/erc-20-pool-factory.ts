import { Address, BigInt, ethereum, log } from "@graphprotocol/graph-ts"

import { PoolCreated as OldPoolCreated } from "../../generated/ERC20PoolFactory/ERC20PoolFactoryOld"
import { PoolCreated as PoolCreatedEvent } from "../../generated/ERC20PoolFactory/ERC20PoolFactory"
import { ERC20Pool as PoolContract } from "../../generated/ERC20PoolFactory/ERC20Pool"
import { PoolCreated } from "../../generated/schema"
import { ERC20Pool, ERC20PoolDecember, ERC20PoolLegacy } from "../../generated/templates"

import { ONE_BI } from "../utils/constants"
import { eventId } from "../utils/convert"
import { MULTI_TERM, NOVEMBER, deploymentForFactory } from "../utils/deployments"
import { createPool, updatePool } from "../utils/pool/pool"
import { loadOrCreateFactory } from "../utils/pool/pool-factory"
import { loadOrCreateToken } from "../utils/token-erc20"

export function handlePoolCreated(event: PoolCreatedEvent): void {
  registerPool(event, event.params.pool_, event.params.collateral_, event.params.quote_, event.params.loanTerm_)
}

export function handleLegacyPoolCreated(event: OldPoolCreated): void {
  registerPool(event, event.params.pool_, event.params.collateral_, event.params.quote_, null)
}

function registerPool(event: ethereum.Event, address: Address, collateral: Address, quote: Address, term: BigInt | null): void {
  const deployment = deploymentForFactory(event.address)
  if (deployment == null) {
    // subgraph.yaml and the deployment list are generated from the same config, so this means they
    // are out of sync. Stop rather than index pools without their reader contracts.
    log.critical("handlePoolCreated: factory {} is not a configured deployment", [event.address.toHexString()])
    return
  }

  const factory = loadOrCreateFactory(event.address)
  factory.poolCount = factory.poolCount.plus(ONE_BI)
  factory.save()

  // Each pool fixes its own scales, even when a token reports different decimals to a later factory.
  const contract = PoolContract.bind(address)
  const pool = createPool(address)
  pool.collateralScale = contract.collateralScale()
  pool.quoteTokenScale = contract.quoteTokenScale()
  const collateralToken = loadOrCreateToken(collateral, pool.collateralScale)
  collateralToken.poolCount = collateralToken.poolCount.plus(ONE_BI)
  collateralToken.save()
  const quoteToken = loadOrCreateToken(quote, pool.quoteTokenScale)
  quoteToken.poolCount = quoteToken.poolCount.plus(ONE_BI)
  quoteToken.save()

  pool.factory = factory.id
  pool.loanTerm = term !== null ? term : factory.loanTerm!
  pool.createdAtBlockNumber = event.block.number
  pool.createdAtTimestamp = event.block.timestamp
  pool.collateralToken = collateralToken.id
  pool.quoteToken = quoteToken.id
  updatePool(pool, event.block)
  pool.save()

  const poolCreated = new PoolCreated(eventId(event))
  poolCreated.pool = pool.id
  poolCreated.factory = factory.id
  poolCreated.loanTerm = pool.loanTerm
  poolCreated.collateralToken = collateral
  poolCreated.quoteToken = quote

  poolCreated.blockNumber = event.block.number
  poolCreated.blockTimestamp = event.block.timestamp
  poolCreated.transactionHash = event.transaction.hash
  poolCreated.save()

  // start indexing the pool's own events; its handlers load the Pool saved above
  if (deployment.version == NOVEMBER) {
    ERC20PoolLegacy.create(address)
  } else if (deployment.version == MULTI_TERM) {
    ERC20Pool.create(address)
  } else {
    ERC20PoolDecember.create(address)
  }
}
