/**
 * Sprint 4 Tests — Requirements & Missing Gear Check Engine (FR-06)
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

global.window = global;
require(path.join(__dirname, "../js/validation.js"));
const TGWeight = require(path.join(__dirname, "../js/weight.js"));
const TGPackingList = require(path.join(__dirname, "../js/packing-list.js"));
const TGRequirements = require(path.join(__dirname, "../js/requirements.js"));
require(path.join(__dirname, "../data.js"));

const catalogById = new Map(global.window.OUTDOOR_DATA.gears.map((g) => [g.id, g]));

test("Camping trip flags missing required shelter/bag/pad and matches owned personal gear", () => {
  const personalGears = [
    { id: "pg-shell", gearId: "montbell-storm-cruiser", name: "Storm Cruiser", brand: "Montbell", category: "shell", status: "owned", actualWeight: 254, purchasePrice: 1500 }
  ];
  const pack = TGPackingList.createTripPack({
    name: "武功山露营测试",
    lodging: "camp",
    rainRisk: "high",
    minTempC: 0,
    consumables: { waterMl: 1500, foodG: 1000, fuelG: 200, otherG: 0 },
    items: [
      { id: "i1", gearId: "gregory-zulu-55", personalGearId: null, qty: 1, carryType: "base", status: "ready", overrideWeightG: null }
    ]
  });

  const m = TGWeight.calculatePackWeights(pack, { catalogById, personalById: new Map(personalGears.map((g) => [g.id, g])) });
  const check = TGRequirements.evaluateTripRequirements(pack, m, personalGears, catalogById);

  const rain = check.results.find((r) => r.requirementId === "rain-protection");
  assert.equal(rain.status, "owned_not_in_pack");
  assert.equal(rain.ownedSuggestions.length, 1);

  const tent = check.results.find((r) => r.requirementId === "shelter");
  assert.equal(tent.status, "missing");

  const water = check.results.find((r) => r.requirementId === "water-supply");
  assert.equal(water.status, "needs_confirm");

  assert.ok(check.readinessPct < 100);
  assert.ok(check.requiredMissingCount >= 4);
});

test("Inn trip marks camping shelter/sleeping-bag/pad as not_applicable", () => {
  const pack = TGPackingList.createTripPack({
    name: "虎跳峡客栈轻装",
    lodging: "inn",
    rainRisk: "low",
    consumables: { waterMl: 1000, foodG: 500, fuelG: 0, otherG: 0 },
    items: []
  });
  const m = TGWeight.calculatePackWeights(pack, { catalogById, personalById: new Map() });
  const check = TGRequirements.evaluateTripRequirements(pack, m, [], catalogById);

  assert.equal(check.results.find((r) => r.requirementId === "shelter").status, "not_applicable");
  assert.equal(check.results.find((r) => r.requirementId === "sleeping-bag").status, "not_applicable");
  assert.equal(check.results.find((r) => r.requirementId === "sleeping-pad").status, "not_applicable");
});

test("Unverified sleeping bag comfort temp is flagged needs_confirm and NEVER counted as satisfied", () => {
  const pack = TGPackingList.createTripPack({
    name: "高海拔露营温标安全检查",
    lodging: "camp",
    minTempC: -8, // Colder than BlackIce G700's -5°C comfort rating!
    consumables: { waterMl: 1500, foodG: 500, fuelG: 0, otherG: 0 },
    items: [
      { id: "i-bag", gearId: "blackice-g700", personalGearId: null, qty: 1, carryType: "base", status: "packed", overrideWeightG: null }
    ]
  });
  const m = TGWeight.calculatePackWeights(pack, { catalogById, personalById: new Map() });
  const check = TGRequirements.evaluateTripRequirements(pack, m, [], catalogById);

  const bagReq = check.results.find((r) => r.requirementId === "sleeping-bag");
  assert.equal(bagReq.status, "needs_confirm");
  assert.ok(bagReq.detail.includes("舒适温标"));
  assert.equal(check.requiredConfirmCount >= 1, true);
});
