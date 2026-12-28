const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { spawnSync } = require("node:child_process")
const test = require("node:test")
const Mustache = require("mustache")
const YAML = require("yaml")
const { buildView, checkManifest } = require("../scripts/configure")
const config = require("../config/sepolia.json")

test("routing and ABI names survive a reversed deployment order", () => {
  const deployments = [...config.deployments].reverse()
  const view = buildView({ ...config, deployments }, "config/sepolia.json")
  const template = fs.readFileSync(path.join(__dirname, "../templates/subgraph.yaml.mustache"), "utf8")
  const manifest = Mustache.render(template, view)
  checkManifest(manifest)
  for (const name of ["ERC20PoolFactory", "ERC20Pool", "PositionManager"]) {
    const dir = path.join(__dirname, "../abis/e7661ccc")
    assert.deepEqual(fs.readFileSync(path.join(dir, name + "Old.json")), fs.readFileSync(path.join(dir, name + ".json")))
  }
  const { dataSources, templates } = YAML.parse(manifest)
  for (const { poolVersion, factory, positionManager } of deployments) {
    const source = (contract) => dataSources.find((s) => s.source.address === contract.address)
    const current = poolVersion === "c31e2286"
    assert.equal(source(factory).source.abi, current ? "ERC20PoolFactory" : "ERC20PoolFactoryOld")
    assert.equal(source(factory).mapping.eventHandlers.length, 1)
    assert.equal(source(factory).mapping.eventHandlers[0].handler, current ? "handlePoolCreated" : "handleLegacyPoolCreated")
    assert.equal(source(positionManager).mapping.eventHandlers.length, 8)
  }
  const counts = Object.fromEntries(templates.map((t) => [t.name, t.mapping.eventHandlers.length]))
  assert.deepEqual(counts, { ERC20Pool: 31, ERC20PoolDecember: 30, ERC20PoolLegacy: 27 })
})

test("configuration rejects missing, floating and unknown pool versions", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ajna-config-"))
  const file = path.join(dir, "network.json")
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  for (const poolVersion of [undefined, "current", "other"]) {
    fs.writeFileSync(file, JSON.stringify({ ...config, deployments: [{ ...config.deployments[0], poolVersion }] }))
    const result = spawnSync(process.execPath, [require.resolve("../scripts/configure"), file], { encoding: "utf8" })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /deployments\[0\].poolVersion/)
  }
})
