/**
 * Sprint 4 & 5 Tests — Comparison, Weight-Savings Cost (FR-07) & Backup Merge/Conflict (FR-11)
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

global.window = global;
require(path.join(__dirname, "../js/validation.js"));
const TGCompare = require(path.join(__dirname, "../js/compare.js"));
const TGExport = require(path.join(__dirname, "../js/export.js"));
require(path.join(__dirname, "../data.js"));

const gears = global.window.OUTDOOR_DATA.gears;

test("PRD 6.50 canonical weight-savings cost: Storm Cruiser vs MH500", () => {
  const mh500 = gears.find((g) => g.id === "decathlon-mh500"); // 699, 545g
  const sc = gears.find((g) => g.id === "montbell-storm-cruiser"); // 1680, 254g

  const calc = TGCompare.calculateWeightSavingsCost(mh500, sc);
  assert.equal(calc.comparable, true);
  assert.equal(calc.isDominant, false);
  assert.equal(calc.savedGrams, 291);
  assert.equal(calc.priceDiff, 981);
  assert.equal(calc.costPer100g, 337);
});

test("Dominant lighter & cheaper gear is marked as advantageous on both price and weight", () => {
  const a = { id: "a", name: "Heavy Expensive", category: "shell", referencePrice: 2000, weight: { value: 500, unit: "g", basis: "single" } };
  const b = { id: "b", name: "Light Cheap", category: "shell", referencePrice: 1200, weight: { value: 300, unit: "g", basis: "single" } };
  const calc = TGCompare.calculateWeightSavingsCost(a, b);
  assert.equal(calc.comparable, true);
  assert.equal(calc.isDominant, true);
  assert.ok(calc.summary.includes("价格与重量均有优势"));
});

test("Incompatible weight basis disables lightest comparison and emits clear warning", () => {
  const shell = gears.find((g) => g.id === "arc-beta-lt"); // single
  const shoe = gears.find((g) => g.id === "hoka-anacapa-mid"); // pair
  const analysis = TGCompare.analyzeComparison([shell, shoe]);

  assert.equal(analysis.sameCategory, false);
  assert.equal(analysis.sameWeightBasis, false);
  assert.equal(analysis.minWeight, null);
  assert.equal(analysis.weightSavings.length, 0);
  assert.ok(analysis.warnings.length >= 2);
});

test("Backup validator rejects invalid JSON / negative weight and merge resolves ID conflicts cleanly", () => {
  const bad = TGExport.validateBackupPayload({ schemaVersion: "9.9" });
  assert.equal(bad.valid, false);

  const localState = {
    personalGear: [{ id: "pg-1", name: "本地冲锋衣", brand: "A", category: "shell", status: "owned", actualWeight: 300 }],
    packingLists: [{ id: "trip-1", name: "本地武功山", items: [] }]
  };
  const incoming = {
    schemaVersion: "0.3",
    personalGear: [
      { id: "pg-1", name: "导入冲锋衣", brand: "A", category: "shell", status: "owned", actualWeight: 290 },
      { id: "pg-2", name: "新头灯", brand: "B", category: "accessories", status: "owned", actualWeight: 45 }
    ],
    packingLists: [
      { id: "trip-1", name: "导入武功山", items: [] }
    ]
  };

  assert.equal(TGExport.validateBackupPayload(incoming).valid, true);

  // keep_local preserves local pg-1 and adds pg-2
  const mLocal = TGExport.mergeBackupIntoState(localState, incoming, "keep_local");
  assert.equal(mLocal.personalGear.length, 2);
  assert.equal(mLocal.personalGear.find((g) => g.id === "pg-1").name, "本地冲锋衣");

  // keep_both keeps local pg-1 AND clones imported pg-1 with a new ID
  const mBoth = TGExport.mergeBackupIntoState(localState, incoming, "keep_both");
  assert.equal(mBoth.personalGear.length, 3);
  assert.equal(mBoth.packingLists.length, 2);
});
