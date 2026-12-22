/**
 * v0.4 Unit Tests — Scenario Recommendation (FR-08), Replacement Analysis (FR-09),
 * Multi-Person Shared Gear Splitting (FR-10), and GPX Import/Export
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

global.window = global;
require(path.join(__dirname, "../js/validation.js"));
require(path.join(__dirname, "../js/compare.js"));
const TGRec = require(path.join(__dirname, "../js/recommendation.js"));
const TGShared = require(path.join(__dirname, "../js/shared-gear.js"));
const TGGpx = require(path.join(__dirname, "../js/gpx.js"));
require(path.join(__dirname, "../data.js"));

const gears = global.window.OUTDOOR_DATA.gears;
const shells = gears.filter((g) => g.category === "shell");

test("FR-08: Scenario scoring changes ranking order and enforces hard safety gates", () => {
  const lightRanked = TGRec.rankGearsByScenario(shells, "lightweight");
  const heavyRanked = TGRec.rankGearsByScenario(shells, "heavy");
  const rainyRanked = TGRec.rankGearsByScenario(shells, "rainy");

  // Lightweight scenario favors ultra-light shells (Storm Cruiser / Summit Papsura) at top
  assert.ok(
    ["montbell-storm-cruiser", "tnf-summit-futurelight"].includes(lightRanked[0].gear.id),
    `Expected ultralight shell #1, got ${lightRanked[0].gear.id}`
  );

  // Heavy trekking scenario disqualifies ultralight 7D×15D shell via hard safety gate
  const papsuraHeavy = heavyRanked.find((r) => r.gear.id === "tnf-summit-futurelight");
  assert.ok(papsuraHeavy.disqualifiedReason !== null);
  assert.equal(papsuraHeavy.score, null);

  // Rainy scenario disqualifies 10,000mm PreCip Eco (< 15,000mm hard threshold)
  const precipRainy = rainyRanked.find((r) => r.gear.id === "marmot-precip-eco");
  assert.ok(precipRainy.disqualifiedReason !== null);
  assert.equal(precipRainy.score, null);
});

test("FR-09: Replacement suggestions prioritize owned personal gear and calculate weight savings", () => {
  const mh500 = gears.find((g) => g.id === "decathlon-mh500");
  const currentRow = {
    gearId: mh500.id,
    personalGearId: null,
    unitWeightG: 545,
    unitPrice: 699,
    gear: mh500
  };
  const personalGears = [
    { id: "pg-owned-sc", gearId: "montbell-storm-cruiser", name: "我的风暴巡洋舰", brand: "Montbell", category: "shell", status: "owned", actualWeight: 260, purchasePrice: 1500 }
  ];

  const suggestions = TGRec.suggestReplacements(currentRow, personalGears, gears);
  assert.equal(suggestions[0].type, "personal");
  assert.equal(suggestions[0].addedCost, 0);
  assert.equal(suggestions[0].savedGrams, 285);

  const catalogSc = suggestions.find((s) => s.type === "catalog" && s.id === "montbell-storm-cruiser");
  assert.ok(catalogSc);
  assert.equal(catalogSc.savedGrams, 291);
  assert.equal(catalogSc.costPer100g, 337);
});

test("FR-10: Shared gear splitting validates over-allocation, unallocated remainder, and per-member loads", () => {
  const members = [
    { id: "m-a", name: "成员 A" },
    { id: "m-b", name: "成员 B" }
  ];

  // PRD 6.67 example: 1420g tent -> A: 800g, B: 620g
  const validSplit = TGShared.validateSplit({ "m-a": 800, "m-b": 620 }, 1420);
  assert.equal(validSplit.valid, true);
  assert.equal(validSplit.isComplete, true);
  assert.equal(validSplit.unallocatedG, 0);

  // Over-allocation must be rejected
  const overSplit = TGShared.validateSplit({ "m-a": 900, "m-b": 600 }, 1420);
  assert.equal(overSplit.valid, false);
  assert.equal(overSplit.overAllocatedG, 80);

  // Unallocated remainder must be reported
  const partialSplit = TGShared.validateSplit({ "m-a": 800, "m-b": 400 }, 1420);
  assert.equal(partialSplit.valid, true);
  assert.equal(partialSplit.unallocatedG, 220);

  // Per-member load calculation
  const rows = [
    {
      gear: { name: "双人帐篷" },
      carryType: "base",
      subtotalWeightG: 1420,
      sharedSplit: { enabled: true, mode: "manual", allocations: { "m-a": 800, "m-b": 620 } }
    },
    {
      gear: { name: "个人冲锋衣" },
      carryType: "base",
      subtotalWeightG: 300,
      sharedSplit: null
    }
  ];
  const teamCalc = TGShared.calculateTeamLoads(rows, members, 1000);
  assert.equal(teamCalc.totalSharedG, 1420);
  assert.equal(teamCalc.memberLoads[0].sharedCarryG, 800);
  assert.equal(teamCalc.memberLoads[0].packWeightG, 800 + 300 + 1000);
  assert.equal(teamCalc.memberLoads[1].sharedCarryG, 620);
  assert.equal(teamCalc.memberLoads[1].packWeightG, 620);
});

test("v0.4 GPX parser extracts distance, elevation gain/loss, waypoints and roundtrips export", () => {
  const sampleGpx = `<?xml version="1.0" encoding="UTF-8"?>
  <gpx version="1.1">
    <trk>
      <name>测试清凉峰环线</name>
      <trkseg>
        <trkpt lat="30.1000" lon="118.8500"><ele>600</ele></trkpt>
        <trkpt lat="30.1100" lon="118.8600"><ele>1100</ele></trkpt>
        <trkpt lat="30.1200" lon="118.8700"><ele>1787</ele></trkpt>
        <trkpt lat="30.1300" lon="118.8800"><ele>900</ele></trkpt>
      </trkseg>
    </trk>
  </gpx>`;

  const res = TGGpx.parseGPXString(sampleGpx);
  assert.equal(res.ok, true);
  assert.equal(res.trail.title, "测试清凉峰环线");
  assert.equal(res.trail.gpxStats.gainM, 1187);
  assert.equal(res.trail.gpxStats.lossM, 887);
  assert.equal(res.trail.gpxStats.maxEleM, 1787);
  assert.ok(res.trail.gpxStats.distanceKm > 3);
  assert.equal(res.trail.topo.waypoints.length, 4);

  // Export back to GPX and re-parse
  const exported = TGGpx.exportTrailToGPX(res.trail);
  const reParsed = TGGpx.parseGPXString(exported);
  assert.equal(reParsed.ok, true);
  assert.equal(reParsed.trail.title, "测试清凉峰环线");

  // Invalid XML rejected cleanly
  assert.equal(TGGpx.parseGPXString("<html>not gpx</html>").ok, false);
});
