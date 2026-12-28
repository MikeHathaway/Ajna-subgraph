import { assert, test } from "matchstick-as/assembly/index"
import { BigInt } from "@graphprotocol/graph-ts"

import { bucketPriceAt } from "../src/utils/math"

test("matches Solidity _priceAt at the limits and on both sides of par", () => {
  assert.bigIntEquals(BigInt.fromString("1004968987606512354182109771"), bucketPriceAt(0))
  assert.bigIntEquals(BigInt.fromString("999969141897027226245329498"), bucketPriceAt(1))
  assert.bigIntEquals(BigInt.fromString("3010892022197881557845"), bucketPriceAt(2550))
  assert.bigIntEquals(BigInt.fromString("1004999999999999991"), bucketPriceAt(4155))
  assert.bigIntEquals(BigInt.fromString("1000000000000000000"), bucketPriceAt(4156))
  assert.bigIntEquals(BigInt.fromString("995024875621890556"), bucketPriceAt(4157))
  assert.bigIntEquals(BigInt.fromString("99836282890"), bucketPriceAt(7388))
})
