const test = require("node:test");
const assert = require("node:assert/strict");
global.window = global;
require("../js/validation");
require("../data");
const W = require("../js/weight");
const SH = require("../js/shared-gear");
const PL = require("../js/packing-list");
const D = require("../js/decision");
const R = require("../js/recommendation");
const {gears, trails} = OUTDOOR_DATA;
const catalogById = new Map(gears.map(g => [g.id,g]));
const camp = trails.find(t => t.id === "wugongshan");

test("05 武功山：模拟与摘要按克一致，水量与登山杖各计一次", () => {
  const pack = PL.createTripFromTrail(camp,camp.variants[0],catalogById);
  const check = expected => {
    const m = W.calculatePackWeights(pack,{catalogById});
    const simulated = m.packingRows.filter(r => r.carryType !== "worn").reduce((n,r)=>n+r.subtotalWeightG,0);
    assert.equal(simulated,expected);
    assert.equal(m.packWeightG,expected);
    return m.totalCarryWeightG;
  };
  check(7807);
  pack.consumables.waterMl += 500;
  const total = check(8307);
  pack.items.find(i=>i.gearId==="blackdiamond-distance-z").carryType="base";
  assert.equal(check(8819),total);
});

test("05 共享明细保留整件重量，个人摘要和模拟只含分配量", () => {
  const pack = {teamMembers:[{id:"a",name:"甲"},{id:"b",name:"乙"}],items:[
    {overrideWeightG:501,qty:2,sharedSplit:{enabled:true,mode:"equal"}},
    {overrideWeightG:250,status:"excluded"}, {overrideWeightG:null}
  ],consumables:{waterMl:500,foodG:100,fuelG:50,otherG:25}};
  const m = W.calculatePackWeights(pack);
  assert.equal(m.activeRows[0].subtotalWeightG,1002);
  assert.equal(m.packWeightG,1176);
  assert.equal(m.packingRows[0].subtotalWeightG,501);
  assert.equal(m.unknownWeightCount,1);
  assert.equal(SH.calculateTeamLoads(m.activeRows,pack.teamMembers,675).memberLoads[0].packWeightG,m.packWeightG);
});

test("06 预算上限含等号，价格未知单列，多目标选装使用同一边界", () => {
  const sample = [999,1000,1001,null].map((price,i)=>({...gears[0],id:String(i),referencePrice:price,price}));
  const ranked = D.scoreMultiObjective(sample,{}, {budgetCap:1000});
  assert.deepEqual(ranked.map(x=>x.gear.id).sort(),["0","1"]);
  const result = D.shellCandidates(sample,"light",1000);
  assert.deepEqual(result.eligible.map(g=>g.id),["0","1"]);
  assert.equal(result.over[0].extra,1);
  assert.equal(result.unknown[0].id,"3");
  assert.equal(D.shellCandidates(sample,"light",0).eligible.length,0);
});
test("06 武功山多雨、雨崩重装采用已有场景门槛",()=>{
  assert.ok(!D.shellCandidates(gears,"ridge",null).eligible.some(g=>g.id==="marmot-precip-eco"));
  assert.ok(!D.shellCandidates(gears,"alpine",null).eligible.some(g=>g.id==="tnf-summit-futurelight"));
});

const plans = (budgetCap,opts={})=>D.generateMultiPlanComparison({catalogGears:gears,budgetCap,...opts});
test("07 预算缺口、效率优先与预算内最轻分别计算",()=>{
  const [cheap,limited]=plans(6000);
  assert.equal(cheap.shortfall,5475);
  assert.doesNotMatch(limited.label,/最优/);
  assert.equal(plans(13793)[1].newSpendCny,12475);
  const light=plans(13793,{objective:"lightest"})[1];
  assert.equal(light.newSpendCny,13793);
  assert.equal(light.baseWeightG,5047);
  assert.equal(plans(13792,{objective:"lightest"})[1].baseWeightG,5077);
});
test("07 实称缺失回退公共重量；未知容量不自动满足露营；未知重量不计为零",()=>{
  const shoe={id:"shoe",name:"鞋",gearId:"hoka-anacapa-mid",category:"footwear",status:"owned"};
  const pack={id:"bag",name:"背包",category:"pack",status:"owned",actualWeight:900};
  const [p]=plans(14000,{personalGears:[shoe,pack]});
  assert.equal(p.items.find(i=>i.personalGearId==="shoe").weightG,860);
  assert.ok(!p.items.some(i=>i.personalGearId==="bag"));
  assert.match(p.warnings.join(""),/容量/);
  const [unknown]=plans(14000,{personalGears:[{id:"x",name:"自备外套",category:"shell",status:"owned"}]});
  assert.equal(unknown.totalWeightG,null);
  assert.equal(unknown.baseWeightG,null);
});
test("08 材料同义词匹配规格，单纯文案提及单列",()=>{
  for(const q of ["GTX","gore tex","GORE-TEX","GoreTex"]){
    assert.equal(R.catalogMatch(gears[0],q),"material");
    assert.equal(R.catalogMatch(catalogById.get("marmot-precip-eco"),q),"mention");
  }
  assert.equal(R.catalogMatch(gears[0],"Arc'teryx Beta Lightweight Jacket"),"model");
  assert.equal(R.catalogMatch(gears[0],"Beta LT"),null);
});

test("05 未分配重量单列，导出明细使用本人分摊量", () => {
  const pack = {name:"双人",teamMembers:[{id:"a",name:"甲"},{id:"b",name:"乙"}],
    items:[{nameSnapshot:"帐篷",overrideWeightG:1420,sharedSplit:{enabled:true,mode:"manual",allocations:{a:600,b:500}}}]};
  const metrics = W.calculatePackWeights(pack);
  assert.equal(metrics.unallocatedG,320);
  assert.equal(metrics.packWeightG,600);
  const text = require("../js/export").buildTripMarkdown({
    pack,metrics,lodgingLabels:{},statusLabels:{},formatWeight:W.formatWeightG,formatKg:W.formatKg
  });
  assert.match(text,/未分配.*320 g/);
  assert.match(text,/帐篷.*600 g/);
});

test("07 预算内最轻与露营全部可行组合逐一核对",()=>{
  const fixed = gears.filter(g=>!["shell","insulation"].includes(g.category) && g.id!=="osprey-talon-33");
  const combos = gears.filter(g=>g.category==="shell").flatMap(shell=>
    gears.filter(g=>g.category==="insulation").map(layer=>{
      const kit=[...fixed,shell,layer];
      return [kit.reduce((n,g)=>n+g.weight.value,0),kit.reduce((n,g)=>n+g.referencePrice,0)];
    }));
  for (const [,cap] of combos) {
    const expected = combos.filter(([,cost])=>cost<=cap).sort(([a,b],[c,d])=>a-c||b-d)[0];
    const actual = plans(cap,{objective:"lightest"})[1];
    assert.deepEqual([actual.totalWeightG,actual.newSpendCny],expected);
  }
});
