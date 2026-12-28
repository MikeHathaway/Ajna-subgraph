import { BigInt } from "@graphprotocol/graph-ts"

import { EXP2_FACTORS } from "../config/exp2"
import { HALF_WAD_BI, ONE_BI, ONE_WAD_BI, ZERO_BI } from "./constants"

// multiply two WADs and return a BigInt in WAD precision
export function wmul(lhs: BigInt, rhs: BigInt): BigInt {
  return lhs.times(rhs).plus(HALF_WAD_BI).div(ONE_WAD_BI)
}

// PoolHelper._priceAt in c31e2286 uses PRBMathSD59x18.exp2. Convert
// the magnitude to 192.64 fixed point, apply the fractional factors with
// truncation after each multiply, then invert for indexes above par.
export function bucketPriceAt(index: i32): BigInt {
  const step = 4156 - index
  const exponent = BigInt.fromI32(abs(step)).times(BigInt.fromString("7195501404203907")).leftShift(64).div(ONE_WAD_BI)
  const whole = exponent.rightShift(64)
  const fraction = exponent.minus(whole.leftShift(64)).toU64()
  let result = ONE_BI.leftShift(191)
  for (let i = 0; i < 64; i++) {
    if ((fraction & (<u64>1 << (63 - i))) != 0) {
      result = result.times(BigInt.fromString(EXP2_FACTORS[i])).rightShift(64)
    }
  }
  const price = result.times(ONE_WAD_BI).rightShift(<u8>(191 - whole.toI32()))
  return step < 0 ? ONE_WAD_BI.times(ONE_WAD_BI).div(price) : price
}

// A quote-only bucket needs no price. A previously observed price stays
// valid because it depends only on the index.
export function fallbackPrice(index: i32, collateral: BigInt, price: BigInt | null): BigInt {
  if (collateral.isZero()) return ZERO_BI
  return price !== null ? price : bucketPriceAt(index)
}

// Uncapped live LP value for c31e2286. Mirror Buckets.lpToQuoteTokens with
// one final division. Multiplying by a pre-rounded exchange rate loses wei.
export function lpQuoteValue(lp: BigInt, supply: BigInt, deposit: BigInt, collateral: BigInt, price: BigInt): BigInt {
  if (deposit.isZero() && collateral.isZero()) return ZERO_BI
  const value = deposit.times(ONE_WAD_BI).plus(collateral.times(price))
  const offset = value.lt(supply.times(ONE_WAD_BI)) ? ZERO_BI : BigInt.fromI32(100000000)
  return value.plus(offset.times(ONE_WAD_BI)).times(lp).div(supply.plus(offset).times(ONE_WAD_BI))
}
