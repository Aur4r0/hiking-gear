/**
 * Sprint 2 & 3 Tests — Dynamic Weight Calculation, Personal Gear Stats & Merge Conflict Handling
 * Run via: node --test tests/weight.test.js
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

global.window = global;
const TGValidation = require(path.join(__dirname, "../js/validation.js"));
const TGWeight = require(path.join(__dirname, "../js/weight.js"));
const TGPersonalGear = require(path.join(__dirname, "../js/personal-gear.js"));
const TGPackingList = require(path.join(__dirname, "../js/packing-list.js"));

test("PRD 11.1 canonical weight calculation benchmark", () => {
  // Base: 5000g, Worn: 1200g, Water: 2000g, Food: 1000g, Fuel: 200g
  // Expected: Base=5.0kg, Worn=1.2kg, Consumables=3.2kg, PackWeight=8.2kg, TotalCarry=9.4kg
  const catalogById = new Map([
    ["base-kit", { id: "base-kit", name: "基础套装", brand: "Test", category: "pack", weight: { value: 5000, unit: "g", basis: "set" }, referencePrice: 2000 }],
    ["worn-kit", { id: "worn-kit", name: "穿戴套装", brand: "Test", category: "footwear", weight: { value: 1200, unit: "g", basis: "pair" }, referencePrice: 1500 }]
  ]);

  const pack = TGPackingList.createTripPack({
    name: "PRD 基准测试行程",
    targetWeightG: 8000,
    consumables: { waterMl: 2000, foodG: 1000, fuelG: 200, otherG: 0 },
    items: [
      { id: "i1", gearId: "base-kit", personalGearId: null, qty: 1, carryType: "base", status: "packed", overrideWeightG: null },
      { id: "i2", gearId: "worn-kit", personalGearId: null, qty: 1, carryType: "worn", status: "ready", overrideWeightG: null }
    ]
  });

  const m = TGWeight.calculatePackWeights(pack, { catalogById, personalById: new Map() });
  assert.equal(m.baseWeightG, 5000);
  assert.equal(m.wornWeightG, 1200);
  assert.equal(m.consumableWeightG, 3200);
  assert.equal(m.packWeightG, 8200);
  assert.equal(m.totalCarryWeightG, 9400);
  assert.equal(m.isOverTarget, true);
  assert.equal(m.overTargetG, 200);
  assert.equal(m.isWeightComplete, true);
});

test("Weight resolution priority: override > personal actualWeight > catalog reference > unknown(null)", () => {
  const catalogById = new Map([
    ["shell-1", { id: "shell-1", name: "Shell", brand: "B", category: "shell", weight: { value: 300, unit: "g" }, referencePrice: 1000 }]
  ]);
  const personalById = new Map([
    ["pg-1", { id: "pg-1", gearId: "shell-1", name: "My Shell", brand: "B", category: "shell", actualWeight: 280, purchasePrice: 850 }],
    ["pg-unknown", { id: "pg-unknown", gearId: null, name: "未称重配件", brand: "自备", category: "accessories", actualWeight: null, purchasePrice: null }]
  ]);

  const pack = TGPackingList.createTripPack({
    items: [
      // 1. Override wins (260g * 1)
      { id: "i1", gearId: "shell-1", personalGearId: "pg-1", qty: 1, carryType: "base", status: "ready", overrideWeightG: 260 },
      // 2. Personal wins (280g * 2 = 560g)
      { id: "i2", gearId: "shell-1", personalGearId: "pg-1", qty: 2, carryType: "base", status: "ready", overrideWeightG: null },
      // 3. Catalog wins (300g * 1)
      { id: "i3", gearId: "shell-1", personalGearId: null, qty: 1, carryType: "base", status: "ready", overrideWeightG: null },
      // 4. Unknown weight does NOT silently become 0g — flags incomplete
      { id: "i4", gearId: null, personalGearId: "pg-unknown", qty: 1, carryType: "base", status: "ready", overrideWeightG: null },
      // 5. Excluded item does NOT count toward weight or unknown count
      { id: "i5", gearId: "shell-1", personalGearId: null, qty: 1, carryType: "base", status: "excluded", overrideWeightG: null }
    ]
  });

  const m = TGWeight.calculatePackWeights(pack, { catalogById, personalById });
  assert.equal(m.baseWeightG, 260 + 560 + 300);
  assert.equal(m.unknownWeightCount, 1);
  assert.equal(m.isWeightComplete, false);
  assert.equal(m.excludedItemCount, 1);
  assert.equal(m.weightCompletenessPct, 75);
});

test("Personal gear supports multiple instances of same model & flags unknown spend honestly", () => {
  const catalogShell = { id: "arc-beta-lt", name: "Beta LT", brand: "Arc'teryx", category: "shell", weight: { value: 395, unit: "g" }, referencePrice: 4500 };
  const pg1 = TGPersonalGear.createPersonalGearFromCatalog(catalogShell, { size: "M", purchasePrice: 3600, actualWeight: 390, status: "owned" });
  const pg2 = TGPersonalGear.createPersonalGearFromCatalog(catalogShell, { size: "L", purchasePrice: null, actualWeight: 410, status: "owned" });
  const pg3 = TGPersonalGear.createCustomPersonalGear({ name: "待修头灯", brand: "BD", category: "accessories", actualWeight: 85, purchasePrice: 220, status: "repair" });

  assert.notEqual(pg1.id, pg2.id);
  const stats = TGPersonalGear.computePersonalStats([pg1, pg2, pg3]);
  assert.equal(stats.ownedCount, 2);
  assert.equal(stats.ownedTotalWeightG, 800);
  assert.equal(stats.ownedKnownSpend, 3600);
  assert.equal(stats.ownedUnknownPriceCount, 1);
  assert.equal(stats.isSpendComplete, false);
  assert.equal(stats.repairCount, 1);
});

test("Merge conflict detection respects distinct personal instances and never silently duplicates", () => {
  const target = TGPackingList.createTripPack({
    name: "现有行程",
    items: [
      { id: "ex-1", gearId: "arc-beta-lt", personalGearId: "pg-M", qty: 1, carryType: "base", status: "packed", overrideWeightG: 388 }
    ]
  });

  const incoming = [
    // Same personalGearId -> conflict
    { id: "inc-1", gearId: "arc-beta-lt", personalGearId: "pg-M", qty: 1, carryType: "base", status: "ready", overrideWeightG: null },
    // Different personalGearId (e.g. size L) -> NOT a conflict!
    { id: "inc-2", gearId: "arc-beta-lt", personalGearId: "pg-L", qty: 1, carryType: "base", status: "ready", overrideWeightG: null },
    // New item -> non-conflict
    { id: "inc-3", gearId: "nitecore-nu25-ul", personalGearId: null, qty: 1, carryType: "base", status: "wishlist", overrideWeightG: null }
  ];

  const { nonConflicts, conflicts } = TGPackingList.detectMergeConflicts(target, incoming);
  assert.equal(conflicts.length, 1);
  assert.equal(nonConflicts.length, 2);

  // User chooses "keep" for inc-1 -> preserves manual overrideWeightG 388 and qty 1
  const merged = TGPackingList.applyMergeResolutions(target, nonConflicts, conflicts, { "inc-1": "keep" });
  assert.equal(merged.items.length, 3);
  assert.equal(merged.items[0].overrideWeightG, 388);
  assert.equal(merged.items[0].qty, 1);
});
