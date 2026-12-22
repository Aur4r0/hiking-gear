/**
 * v0.6 Unit Tests — Price History, Field Test Logs & Personal Gear Lifecycle
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const TGLifecycle = require(path.join(__dirname, "../js/lifecycle.js"));

test("Price history computes min/max/avg, verdict, and builds SVG sparkline", () => {
  const r1 = TGLifecycle.createPriceRecord({ date: "2026-06-18", price: 1450, channel: "618大促" });
  const r2 = TGLifecycle.createPriceRecord({ date: "2026-11-11", price: 1380, channel: "双11" });
  const r3 = TGLifecycle.createPriceRecord({ date: "2026-12-20", price: 1680, channel: "专柜" });
  assert.equal(r1.ok && r2.ok && r3.ok, true);

  const analysis = TGLifecycle.analyzePriceHistory([r3.record, r1.record, r2.record], 1680);
  assert.equal(analysis.count, 3);
  assert.equal(analysis.minPrice, 1380);
  assert.equal(analysis.maxPrice, 1680);
  assert.equal(analysis.avgPrice, 1503);
  assert.ok(analysis.verdict.includes("高于历史均价"));

  const svg = TGLifecycle.buildPriceSparklineSVG(analysis.sorted);
  assert.ok(svg.includes("<svg") && svg.includes("<polyline"));

  // Rejects <= 0 price
  assert.equal(TGLifecycle.createPriceRecord({ price: -10 }).ok, false);
});

test("Field test logs validate input and compute average user rating", () => {
  assert.equal(TGLifecycle.createFieldTestLog({ experience: "" }).ok, false);
  const l1 = TGLifecycle.createFieldTestLog({ date: "2026-10-02", trail: "武功山", weather: "大风中雨", rating: 4.8, experience: "4小时中雨不渗水" });
  const l2 = TGLifecycle.createFieldTestLog({ date: "2026-11-10", trail: "雨崩", weather: "小雪", rating: 4.6, experience: "腋下拉链散热好用" });
  assert.equal(l1.ok && l2.ok, true);

  const summary = TGLifecycle.summarizeTestLogs([l1.log, l2.log]);
  assert.equal(summary.count, 2);
  assert.equal(summary.avgRating, 4.7);
});

test("Personal gear usage logging computes cost-per-use and triggers lifecycle maintenance advice", () => {
  let shell = { id: "pg-1", name: "Storm Cruiser", category: "shell", status: "owned", purchasePrice: 1500, usageCount: 9, totalDaysUsed: 18 };
  shell = TGLifecycle.logPersonalGearUsage(shell, { date: "2026-12-21", trailName: "武功山", days: 2 });

  assert.equal(shell.usageCount, 10);
  assert.equal(shell.totalDaysUsed, 20);
  assert.equal(shell.usageLogs.length, 1);

  const lc = TGLifecycle.evaluateGearLifecycle(shell);
  assert.equal(lc.costPerUse, 150);
  assert.equal(lc.status, "maintain");
  assert.ok(lc.advice.includes("DWR"));
});
