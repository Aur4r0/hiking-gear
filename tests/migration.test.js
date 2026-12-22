/**
 * Sprint 1 Tests — Schema Validation, Catalog Migration & v0.2 -> v0.3 Storage Migration
 * Run via: node --test tests/migration.test.js
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

global.window = global;
const TGValidation = require(path.join(__dirname, "../js/validation.js"));
const TGStorage = require(path.join(__dirname, "../js/storage.js"));
const TGMigration = require(path.join(__dirname, "../js/migration.js"));
require(path.join(__dirname, "../data.js"));

function createMockStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
    _dump() {
      return Object.fromEntries(map.entries());
    }
  };
}

test("All 20 catalog gears conform to v0.3 standardized schema and pass validation", () => {
  const gears = global.window.OUTDOOR_DATA.gears;
  assert.equal(gears.length, 20);
  const res = TGValidation.validateCatalogGears(gears);
  assert.equal(res.valid, true, `Validation errors: ${res.errors.join("; ")}`);

  // Spot-check weight basis & source truthfulness
  const hoka = gears.find((g) => g.id === "hoka-anacapa-mid");
  assert.equal(hoka.weight.basis, "pair");
  assert.equal(hoka.weight.unit, "g");
  assert.equal(hoka.weight.value, 860);

  const poles = gears.find((g) => g.id === "blackdiamond-distance-z");
  assert.equal(poles.weight.basis, "pair");

  const blackice = gears.find((g) => g.id === "blackice-g700");
  assert.equal(blackice.weight.sourceType, "unverified");
  assert.equal(TGValidation.getTrustStatus(blackice).level, "unverified");

  // Ensure no fake personal testLogs were fabricated
  for (const g of gears) {
    assert.ok(Array.isArray(g.sources) && g.sources.length >= 1, `${g.id} missing sources`);
    assert.deepEqual(g.testLogs, [], `${g.id} should not fabricate testLogs`);
  }
});

test("Data validation rejects negative/zero weight, negative price, and duplicate IDs", () => {
  const bad = [
    { id: "dup", name: "A", category: "shell", weight: { value: 0, unit: "g", basis: "single" }, referencePrice: 100 },
    { id: "dup", name: "B", category: "shell", weight: { value: -50, unit: "g", basis: "single" }, referencePrice: -10 }
  ];
  const res = TGValidation.validateCatalogGears(bad);
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes("重复")));
  assert.ok(res.errors.some((e) => e.includes("重量必须大于 0")));
  assert.ok(res.errors.some((e) => e.includes("价格不能为负数")));
});

test("v0.2 -> v0.3 migration preserves legacy backup, migrates custom gears, owned items, and packs", () => {
  const mock = createMockStorage({
    trailgear_custom_gears_v1: JSON.stringify([
      {
        id: "custom-101",
        name: "钛合金雪拉碗",
        brand: "Snow Peak",
        category: "accessories",
        weightG: 95,
        price: 180,
        defaultCarry: "base",
        summary: "轻量好用"
      }
    ]),
    trailgear_packs_v2: JSON.stringify([
      {
        id: "pack-wugong",
        name: "武功山两日",
        trailId: "wugongshan",
        items: [
          { gearId: "montbell-storm-cruiser", qty: 1, status: "owned", carryType: "base" },
          { gearId: "custom-101", qty: 2, status: "packed", carryType: "base" },
          { gearId: "nitecore-nu25-ul", qty: 1, status: "wishlist", carryType: "base" }
        ]
      }
    ]),
    trailgear_active_pack_v2: JSON.stringify("pack-wugong")
  });

  const adapter = TGStorage.createStorageAdapter(mock);
  const result = TGMigration.runMigrationIfNeeded(adapter, global.window.OUTDOOR_DATA.gears);

  assert.equal(result.status, "migrated");
  assert.equal(result.fromVersion, "0.2");

  // Backup snapshot was created and legacy keys were NOT deleted
  assert.ok(adapter.getJSON(TGStorage.KEYS.MIGRATION_BACKUP, null) !== null);
  assert.ok(adapter.getRaw(TGStorage.LEGACY_KEYS.PACKS_V2) !== null);

  const v03 = adapter.loadAllV03();
  assert.equal(v03.schemaVersion, "0.3");
  assert.equal(v03.packingLists.length, 1);
  assert.equal(v03.activePackId, "pack-wugong");

  // 1 custom gear + 1 owned catalog gear (storm cruiser) migrated to personalGear
  assert.equal(v03.personalGear.length, 2);
  const customPg = v03.personalGear.find((p) => p.gearId === null);
  assert.equal(customPg.name, "钛合金雪拉碗");
  assert.equal(customPg.actualWeight, 95);

  const scPg = v03.personalGear.find((p) => p.gearId === "montbell-storm-cruiser");
  assert.ok(scPg);
  assert.equal(scPg.status, "owned");

  // Pack items linked properly & statuses mapped (owned -> ready, packed -> packed, wishlist -> wishlist)
  const items = v03.packingLists[0].items;
  assert.equal(items.length, 3);
  assert.equal(items[0].status, "ready");
  assert.equal(items[0].personalGearId, scPg.id);
  assert.equal(items[1].status, "packed");
  assert.equal(items[1].qty, 2);
  assert.equal(items[1].personalGearId, customPg.id);
  assert.equal(items[2].status, "wishlist");
  assert.equal(items[2].personalGearId, null);

  // Running migration a second time is a no-op
  const second = TGMigration.runMigrationIfNeeded(adapter, global.window.OUTDOOR_DATA.gears);
  assert.equal(second.status, "already_v03");
});

test("Corrupt legacy JSON aborts migration safely without destroying old data", () => {
  const mock = createMockStorage({
    trailgear_packs_v2: "{broken json!!!"
  });
  const adapter = TGStorage.createStorageAdapter(mock);
  const result = TGMigration.runMigrationIfNeeded(adapter, global.window.OUTDOOR_DATA.gears);

  assert.equal(result.status, "failed");
  assert.ok(result.error.includes("JSON"));
  assert.equal(adapter.getRaw(TGStorage.KEYS.SCHEMA_VERSION), null);
  assert.equal(adapter.getRaw(TGStorage.LEGACY_KEYS.PACKS_V2), "{broken json!!!");
});
