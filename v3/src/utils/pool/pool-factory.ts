import { Address } from "@graphprotocol/graph-ts"

import { ERC20PoolFactoryOld } from "../../../generated/ERC20PoolFactory/ERC20PoolFactoryOld"
import { deploymentForFactory, MULTI_TERM } from "../deployments"
import { PoolFactory } from "../../../generated/schema"

import { ZERO_BI } from "../constants"

export function loadOrCreateFactory(factoryAddress: Address): PoolFactory {
  let factory = PoolFactory.load(factoryAddress)
  if (factory == null) {
    factory = new PoolFactory(factoryAddress)
    factory.poolVersion = deploymentForFactory(factoryAddress)!.version
    if (factory.poolVersion != MULTI_TERM) {
      factory.loanTerm = ERC20PoolFactoryOld.bind(factoryAddress).loanTerm()
    }
    factory.poolCount = ZERO_BI
  }
  return factory
}

// An entity that points at a factory needs the PoolFactory to exist, even if the factory has
// deployed no pool yet.
export function ensureFactory(factoryAddress: Address): void {
  if (PoolFactory.load(factoryAddress) == null) loadOrCreateFactory(factoryAddress).save()
}
