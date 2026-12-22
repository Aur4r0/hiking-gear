/**
 * v0.5 Unit Tests — Multi-Objective Decision, Haitao Landed Cost,
 * Budget-Constrained Multi-Plan Loadout & Trip Upgrade Optimizer
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

global.window = global;
require(path.join(__dirname, "../js/validation.js"));
require(path.join(__dirname, "../js/compare.js"));
require(path.join(__dirname, "../js/recommendation.js"));
const TGDecision = require(path.join(__dirname, "../js/decision.js"));
require(path.join(__dirname, "../data.js"));

const gears = global.window.OUTDOOR_DATA.gears;

test("Multi-objective scorer enforces budgetCap and responds to custom weights", () => {
  const res = TGDecision.scoreMultiObjective(
    gears,
    { weight: 80, value: 10, protection: 5, durability: 5 },
    { category: "shell", budgetCap: 2000 }
  );
  assert.ok(res.length > 0);
  // Every item must respect budgetCap <= 2000
  for (const r of res) {
    assert.ok(r.gear.referencePrice <= 2000, `${r.gear.id} exceeded budgetCap`);
  }
  // Storm Cruiser (254g, ¥1680) should rank #1 for high weight priority under ¥2000
  assert.equal(res[0].gear.id, "montbell-storm-cruiser");
});

test("Haitao landed cost calculator computes JPY/USD total & domestic savings accurately", () => {
  // Montbell Storm Cruiser in Japan: ¥27,500 JPY, rate 0.048 = ¥1,320 CNY + ¥80 forwarding + 13% tax (~¥172) = ¥1,572
  const res = TGDecision.calculateLandedCost({
    currency: "JPY",
    foreignPrice: 27500,
    shippingForeign: 0,
    exchangeRate: 0.048,
    forwardingCny: 80,
    taxRatePct: 13,
    domesticPrice: 1850
  });
  assert.equal(res.itemCny, 1320);
  assert.equal(res.taxCny, 172);
  assert.equal(res.totalLandedCny, 1572);
  assert.equal(res.savingsVsDomestic, 278);
  assert.ok(res.verdict.includes("海淘明显划算"));

  // Expensive overseas shipping making domestic cheaper
  const resBad = TGDecision.calculateLandedCost({
    currency: "USD",
    foreignPrice: 200,
    exchangeRate: 7.2,
    forwardingCny: 150,
    taxRatePct: 20,
    domesticPrice: 1500
  });
  assert.ok(resBad.savingsVsDomestic < 0);
  assert.ok(resBad.verdict.includes("国内更划算"));
});

test("Multi-plan generator reuses owned gear at ¥0 and obeys budgetCap in balanced plan", () => {
  const personalGears = [
    { id: "pg-shell", gearId: "arc-beta-lt", name: "Beta LT", brand: "Arc'teryx", category: "shell", status: "owned", actualWeight: 395, purchasePrice: 3800, defaultCarry: "base" },
    { id: "pg-shoe", gearId: "hoka-anacapa-mid", name: "Anacapa Mid", brand: "HOKA", category: "footwear", status: "owned", actualWeight: 860, purchasePrice: 1400, defaultCarry: "worn" }
  ];

  const [pBudget, pBalanced, pUL] = TGDecision.generateMultiPlanComparison({
    lodging: "inn",
    budgetCap: 5500,
    personalGears,
    catalogGears: gears
  });

  assert.equal(pBudget.reusedOwnedCount, 2);
  assert.ok(pBalanced.withinBudget, `Balanced plan ¥${pBalanced.newSpendCny} exceeded ¥5500`);
  assert.ok(pUL.baseWeightG <= pBalanced.baseWeightG);
  assert.ok(pBalanced.baseWeightG <= pBudget.baseWeightG);

  // Too-tight budget cap honestly flags withinBudget = false
  const [pTight] = TGDecision.generateMultiPlanComparison({
    lodging: "inn",
    budgetCap: 2000,
    personalGears,
    catalogGears: gears
  });
  assert.equal(pTight.withinBudget, false);
});

test("Trip upgrade optimizer prioritizes owned lighter gear at ¥0 and respects upgradeBudget", () => {
  const mh500 = gears.find((g) => g.id === "decathlon-mh500"); // 545g
  const activeRows = [
    { id: "r1", gearId: mh500.id, personalGearId: null, unitWeightG: 545, unitPrice: 699, gear: mh500 }
  ];
  const personalGears = [
    { id: "pg-sc", gearId: "montbell-storm-cruiser", name: "我的风暴巡洋舰", brand: "Montbell", category: "shell", status: "owned", actualWeight: 254, purchasePrice: 1500 }
  ];

  const plan = TGDecision.optimizeTripUpgrades({
    activeRows,
    personalGears,
    catalogGears: gears,
    upgradeBudget: 500
  });

  assert.equal(plan.selected.length, 1);
  assert.equal(plan.selected[0].replacement.type, "personal");
  assert.equal(plan.spent, 0);
  assert.equal(plan.totalSavedG, 291);
});
