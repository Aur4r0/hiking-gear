const test = require("node:test");
const assert = require("node:assert/strict");
global.window = global;
const V = require("../js/validation");
const P = require("../js/packing-list");
const W = require("../js/weight");
require("../data");
const gear = id => OUTDOOR_DATA.gears.find(g=>g.id===id);

test("09 按件统计，排除不携带，待购也可直接勾选并恢复原状态",()=>{
  const items = [{status:"excluded",qty:5},{status:"packed",qty:2},{status:"wishlist",qty:3}];
  assert.deepEqual(P.packingProgress(items),{packed:2,total:5});
  P.togglePacked(items[2]);
  assert.deepEqual(P.packingProgress(items),{packed:5,total:5});
  const restored=JSON.parse(JSON.stringify(items));
  restored.forEach(P.togglePacked);
  assert.deepEqual(restored.map(row=>row.status),["excluded","ready","wishlist"]);
});
test("09 继续打包优先当前未完成行程，跳过空行程和已完成行程",()=>{
  const packs=["ready","packed","excluded","wishlist"].map((status,id)=>({id,items:[{status}]}));
  packs.push({id:4,items:[]});
  assert.equal(P.unfinishedPack(packs,0).id,0);
  assert.equal(P.unfinishedPack(packs,4).id,3);
  assert.equal(P.unfinishedPack(packs.slice(1,3),1),null);
});
test("10 品牌首页、无引用字段、个人体验均不能核实产品参数",()=>{
  const original=gear("arc-beta-lt");
  for(const g of [original,gear("blackice-g700"),gear("decathlon-mh500")])
    assert.deepEqual(V.getTrustStatus({...g,testLogs:[{rating:5}]}),V.getTrustStatus(g));
  for(const patch of [{url:"https://example.org/"},{fields:[]},{checkedAt:null},{scope:"related"}])
    assert.equal(V.getTrustStatus({...original,sources:[{...original.sources[0],...patch}]}).level,"unverified");
});
test("10 Beta 男款与旧 LT 分开，公共参数修正不覆盖用户重量",()=>{
  const beta=gear("arc-beta-lt");
  assert.equal(beta.weight.value,340);
  assert.equal(beta.weightG,340);
  assert.equal(beta.modelYear,2024);
  assert.match(beta.sources[0].url,/s24beta-epe/);
  assert.ok(beta.sources[0].fields.includes("weight"));
  assert.equal(W.resolveUnitWeightG({}, {actualWeight:395},beta).unitWeightG,395);
  assert.equal(W.resolveUnitWeightG({overrideWeightG:401},{actualWeight:395},beta).unitWeightG,401);
});
test("10 Storm Cruiser 对应 1128615 的平均重量，MH500 不借用其他货号的背书",()=>{
  const storm=gear("montbell-storm-cruiser"), mh=gear("decathlon-mh500");
  assert.match(storm.sources[0].url,/1128615/);
  assert.match(storm.weight.size,/平均/);
  assert.notEqual(storm.specs.waterproofMm,50000);
  assert.match(mh.sources[0].url,/8612171/);
  assert.equal(mh.sources[0].scope,"related");
  assert.equal(V.getTrustStatus(mh).level,"unverified");
  assert.equal(mh.weight.sourceType,"unverified");
  assert.doesNotMatch(mh.evaluation.summary,/实测|4 小时/);
  for(const g of OUTDOOR_DATA.gears) {
    assert.equal(g.testLogs.length,0);
    if(!g.sources.some(s=>s.scope==="model")) assert.equal(V.getTrustStatus(g).level,"unverified");
  }
});
