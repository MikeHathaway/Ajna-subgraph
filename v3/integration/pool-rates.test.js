const assert = require("node:assert/strict")
const test = require("node:test")

const { latestRateUpdates, poolRates } = require("./reconcile")

const pool = { address: "pool A" }
const percent = 10n ** 16n
const update = (address, block, rate) => ({ name: "UpdateInterestRate", address, block, args: { newRate: rate * percent } })
const snapshot = {
  async call(contract, fn, args, block) {
    assert.equal(contract, pool)
    assert.deepEqual(args, [])
    assert.equal(block, 10)
    if (fn === "interestState") return [5n * percent, 0n, 7n * percent]
    assert.equal(fn, "utilization")
    return [50n * percent]
  }
}

test("a later rate event replaces the snapshot rate and uses the snapshot utilization", async () => {
  const updates = latestRateUpdates([
    update(pool.address, 11, 6n),
    update(pool.address, 11, 8n),
    update("pool B", 12, 9n)
  ])
  const rates = await poolRates(snapshot, pool, 10, updates.get(pool.address))
  assert.deepEqual(rates, {
    borrowRate: 8n * percent,
    lendRate: 384n * percent / 100n,
    rateAtTarget: 7n * percent,
    utilization: 50n * percent,
    rateBlock: 11
  })
})

test("the full snapshot supplies rates for updates in its block or earlier", async () => {
  for (const block of [9, 10]) {
    const rates = await poolRates(snapshot, pool, 10, update(pool.address, block, 8n))
    assert.equal(rates.borrowRate, 5n * percent)
    assert.equal(rates.lendRate, 24n * percent / 10n)
    assert.equal(rates.rateBlock, 10)
  }
})

test("before the first snapshot, rates use only the events received so far", async () => {
  const none = await poolRates({}, pool, 0)
  assert.equal(none.borrowRate, 0n)
  assert.equal(none.lendRate, 0n)
  const rates = await poolRates({}, pool, 0, update(pool.address, 4, 8n))
  assert.equal(rates.borrowRate, 8n * percent)
  assert.equal(rates.lendRate, 0n)
  assert.equal(rates.rateBlock, 4)
})
