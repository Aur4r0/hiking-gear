const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
global.window = global;
require("../js/validation");
require("../data");
const G = require("../js/gpx");
const S = require("../js/storage");
const E = require("../js/export");
const P = require("../js/packing-list");
const R = require("../js/requirements");

const segment = n => "<trkseg>" + Array.from({length:50}, (_, i) =>
  `<trkpt lat="${30+n}" lon="118.${100+i}">${i ? "<ele>10</ele>" : ""}<time>2026-12-01T0${n}:${String(i).padStart(2,"0")}:00Z</time></trkpt>`
).join("") + "</trkseg>";
const xml = `<gpx><trk><name>双段</name>${segment(0)}${segment(1)}</trk></gpx>`;
const trail = G.parseGPXString(xml).trail;

test("100 点两段 GPX 原文往返，缺失海拔不补值，段间不计距离", () => {
  assert.equal(G.exportTrailToGPX(JSON.parse(JSON.stringify(trail))), xml);
  assert.equal(trail.topo.waypoints[0].altM, null);
  assert.ok(trail.gpxStats.distanceKm < 11);
});
test("内置、手工、历史摘要均不可导出", () => {
  for (const t of [...OUTDOOR_DATA.trails, G.createCustomTrail({title:"山"}).trail, {...trail, originalGpx:undefined}])
    assert.equal(G.exportTrailToGPX(t), null);
});
test("补给只有明确确认且水量一致才计入进度", () => {
  for (const waterMl of ["",0,1,1500]) {
    const pack = P.createTripPack({consumables:{waterMl}});
    const check = () => R.evaluateTripRequirements(pack,{activeRows:[]},[],new Map());
    assert.equal(check().requiredSatisfied,0);
    if (!waterMl) continue;
    pack.waterConfirmedMl = waterMl;
    assert.equal(check().requiredSatisfied,1);
    pack.consumables.waterMl++;
    assert.equal(check().requiredSatisfied,0);
  }
});

const data = {
  personalGear:[{id:"p",name:"鞋"}], customGear:[], settings:{}, activePackId:"t",
  packingLists:[{id:"t",name:"行程",trailId:trail.id,teamMembers:[{id:"a",name:"甲"}],items:[{id:"i",personalGearId:"p"}]}],
  customTrails:[trail],priceHistory:{shoe:[{id:"q",price:100}]},testLogs:{shoe:[{id:"r",rating:5,experience:"舒适"}]}
};
function memory() {
  const db = new Map();
  const store = S.createStorageAdapter({
    getItem:k=>db.get(k)??null, removeItem:k=>db.delete(k),
    setItem(k,v){if(k.endsWith(store.fail)) throw Error("quota");db.set(k,v);}
  });
  return store;
}
test("本地保存与新版备份字段一致，旧版缺项不清空", () => {
  const store = memory();
  store.saveAllV03(data);
  const {schemaVersion,...loaded} = store.loadAllV03();
  assert.deepEqual(loaded,data);
  const backup = {schemaVersion:"0.6.1",...loaded};
  assert.ok(E.validateBackupPayload(backup).valid);
  for (const invalid of [{customTrails:[{}]}, {priceHistory:{shoe:[null]}}, {testLogs:[]}, {packingLists:{}}])
    assert.equal(E.validateBackupPayload({...backup,...invalid}).valid,false);
  store.saveAllV03({packingLists:[]});
  assert.deepEqual(store.loadAllV03().customTrails,data.customTrails);
});
for (const field of ["customTrails","priceHistory","testLogs"]) {
  test(field+" 写入失败时不留下部分恢复的数据", () => {
    const store = memory();
    store.saveAllV03({activePackId:"old"});
    const before = store.loadAllV03();
    store.fail = field;
    assert.equal(store.saveAllV03(data).ok,false);
    assert.deepEqual(store.loadAllV03(),before);
  });
}
test("合并去重、覆盖同 ID、保留两份时重映射行程引用", () => {
  const incoming = {...data, customTrails:[{...trail,title:"新"}], personalGear:[{id:"p",name:"新鞋"}],
    priceHistory:{shoe:[{id:"q",price:99}]}};
  for (const strategy of ["keep_local","use_import","keep_both"]) {
    const once = E.mergeBackupIntoState(data,incoming,strategy);
    const twice = E.mergeBackupIntoState(once,incoming,strategy);
    for (const k of ["customTrails","priceHistory","testLogs","packingLists","personalGear"]) assert.deepEqual(twice[k],once[k]);
    assert.equal(once.priceHistory.shoe.at(-1).price,strategy==="keep_local"?100:99);
    if(strategy==="keep_both"){
      assert.equal(once.customTrails.length,2);
      assert.equal(once.packingLists[1].trailId,once.customTrails[1].id);
      assert.equal(once.packingLists[1].items[0].personalGearId,once.personalGear[1].id);
    }
  }
});
function worker(fail=false) {
  const events = {}, deleted = [], urls = [];
  const self = {registration:{scope:"https://example.org/hiking/"},clients:{claim(){}},skipWaiting(){},
    addEventListener:(name,handler)=>events[name]=handler};
  const caches = {
    keys:async()=>["other","trailgear-v06-cache-v1","trailgear-other"],
    delete:async k=>deleted.push(k),
    open:async()=>({addAll:async list=>{if(fail)throw Error("503");urls.push(...list);}})
  };
  vm.runInNewContext(fs.readFileSync(require.resolve("../sw.js"),"utf8"),{self,caches,URL,Request});
  return {deleted,urls,run:name=>new Promise((resolve,reject)=>events[name]({waitUntil:p=>p.then(resolve,reject)}))};
}
test("核心资源失败必须阻止安装",async()=>assert.rejects(worker(true).run("install"),/503/));
test("激活只清理项目旧缓存",async()=>{
  const w=worker(); await w.run("activate");assert.deepEqual(w.deleted,["trailgear-v06-cache-v1"]);
});
test("首次预缓存覆盖 HTML 引用的带版本资源",async()=>{
  const w=worker();await w.run("install");
  const html=fs.readFileSync(require.resolve("../index.html"),"utf8");
  for(const [,url] of html.matchAll(/(?:src|href)="([^"]+\.(?:css|js)\?v=[^"]+)"/g))
    assert.ok(w.urls.some(u=>String(u.url||u).endsWith("/"+url)),url);
});
test("新版备份拒绝无效的设置、同行成员和线路结构", () => {
  const backup = {schemaVersion:"0.6.1",...data};
  for (const invalid of [{settings:null}, {packingLists:[{...data.packingLists[0],teamMembers:[null]}]},
    {customTrails:[{...trail,variants:"错误"}]}])
    assert.equal(E.validateBackupPayload({...backup,...invalid}).valid,false);
});
test("仅加载导出模块也能校验新备份", () => {
  const {execFileSync}=require("node:child_process");
  const code = 'const E=require("./js/export");console.log(E.validateBackupPayload(JSON.parse(require("node:fs").readFileSync(0))).valid)';
  assert.equal(execFileSync(process.execPath,["-e",code],{cwd:require("node:path").join(__dirname,".."),input:JSON.stringify({schemaVersion:"0.6.1",...data})}).toString().trim(),"true");
});
