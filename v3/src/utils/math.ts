import { BigInt } from "@graphprotocol/graph-ts"

import { HALF_WAD_BI, ONE_WAD_BI, ZERO_BI } from "./constants"

// multiply two WADs and return a BigInt in WAD precision
export function wmul(lhs: BigInt, rhs: BigInt): BigInt {
  return lhs.times(rhs).plus(HALF_WAD_BI).div(ONE_WAD_BI)
}

// Uncapped live LP value for c31e2286. Mirror Buckets.lpToQuoteTokens with
// one final division. Multiplying by a pre-rounded exchange rate loses wei.
export function lpQuoteValue(lp: BigInt, supply: BigInt, deposit: BigInt, collateral: BigInt, price: BigInt): BigInt {
  if (deposit.isZero() && collateral.isZero()) return ZERO_BI
  const value = deposit.times(ONE_WAD_BI).plus(collateral.times(price))
  const offset = value.lt(supply.times(ONE_WAD_BI)) ? ZERO_BI : BigInt.fromI32(100000000)
  return value.plus(offset.times(ONE_WAD_BI)).times(lp).div(supply.plus(offset).times(ONE_WAD_BI))
}
