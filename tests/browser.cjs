// 独立运行，使用开发机已有的 Playwright 和 Chrome；不依赖项目构建。
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
let broken = false;
const server = http.createServer(async (req,res) => {
  const file = new URL(req.url,"http://localhost").pathname.slice(1) || "index.html";
  const type = {js:"text/javascript",html:"text/html",css:"text/css",webmanifest:"application/manifest+json",svg:"image/svg+xml"};
  try {
    if (!/^(?:js\/|assets\/(?:gears|logos)\/)?[\w.-]+$/.test(file)) throw Error();
    let content = await fs.readFile(path.join(__dirname,"..",file));
    if (broken && file==="sw.js") content = content.toString().replaceAll("0.7.0","0.7.1");
    if (broken && file==="app.js") return res.writeHead(503).end();
    res.writeHead(200,{"Content-Type":type[file.split(".").pop()]||"application/octet-stream","Cache-Control":"no-store"});
    res.end(content);
  } catch {res.writeHead(404).end();}
});
async function check062(page, mobile) {
  const click = selector => mobile ? page.tap(selector) : page.click(selector);
  const checks = [];
  async function shot(selector, name) {
    if (!process.env.TG_SHOTS) return;
    const element = page.locator(selector);
    await element.evaluate(el => el.scrollIntoView({block:"center",behavior:"instant"}));
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    await element.screenshot({path:path.join(process.env.TG_SHOTS,(mobile?"mobile":"desktop")+"-"+name+".png")});
  }
  const verify = (ok, label) => { if (!ok) checks.push(label); };
  await click('[data-view="trails"]');
  await click('[data-import-trail="wugongshan"][data-import-mode="new"]');
  if (mobile) await click("#togglePackModel");
  await page.waitForSelector(mobile ? ".pack-3d-card .webgl-fallback-card" : ".hud-balance-head");
  const weight = async kg => {
    const summary = await page.innerText("#packDepartWeight");
    const model = await page.innerText(mobile ? ".pack-3d-card .webgl-fallback-card" : ".hud-balance-head");
    verify(summary.includes(kg) && model.includes(kg),"05 "+kg+" / "+model);
  };
  await weight("7.81");
  await click('[data-water-set="2000"]');
  await weight("8.31");
  const total = await page.innerText("#packTotalWeight");
  if (mobile) await page.locator("tr").filter({hasText:"登山杖"}).locator("[data-pack-edit]").tap();
  await page.locator("tr").filter({hasText:"登山杖"}).locator("[data-pack-carry]").selectOption("base");
  await weight("8.82");
  assert.equal(await page.innerText("#packTotalWeight"),total);
  await click("#addTeamMemberBtn");
  if (mobile) await page.locator("tr").filter({hasText:"Copper Spur"}).locator("[data-pack-edit]").tap();
  await page.locator("tr").filter({hasText:"Copper Spur"}).locator("[data-pack-split]").click();
  await click("#saveSplitBtn");
  await weight("8.11");
  await click('[data-view="catalog"]');
  await click("#openShellFinderBtn");
  await click('[data-finder-key=budget] [data-val=under1000]');
  for (const scene of ["light","ridge","alpine"]) {
    await click('[data-finder-key=scene] [data-val='+scene+']');
    for(const priority of ["lightweight","breathable","durable","value"]) {
      await click('[data-finder-key=priority] [data-val='+priority+']');
      const prices = (await page.locator(".finder-card .finder-meta").allTextContents())
        .map(t=>Number(t.split(" ·")[0].replace(/[^0-9]/g,"")));
      const compare = page.locator("#compareFinderTop3Btn");
      verify(prices.length>0 && prices.every(p=>p>0 && p<=1000) &&
        (await compare.innerText()).includes(String(prices.length)) &&
        await compare.isDisabled()===(prices.length<2),"06 "+scene+"/"+priority);
    }
  }
  await click("[data-finder-key=scene] [data-val=ridge]");
  await shot("#shellFinderResults","finder");
  assert.equal(await page.locator(".finder-more").evaluate(el=>el.open),false);
  await click(".finder-more summary");
  assert.match(await page.innerText(".finder-more"),/多花 ¥299/);
  await click('[data-close="shellFinderModal"]');
  await click('[data-view="decision"]');
  const plans = page.locator("#decPlanCards");
  verify((await page.innerText("#view-decision")).includes("5,475") &&
    !(await plans.innerText()).includes("预算内最优"),"07 预算缺口");
  await shot("#decSummary","budget");
  await click("#decSummary summary");
  await page.locator("#decSummary input").first().check();
  assert.match(await page.innerText("#borrowResult"),/10,795/);
  await page.fill("#decBudgetCapInput","13793");
  if(await page.locator("#decObjective").count()) {
    assert.match(await plans.innerText(),/12,475/);
    await page.selectOption("#decObjective","lightest");
    assert.equal(await plans.locator(".plan-card").count(),2);
    assert.match(await plans.locator(".plan-featured").innerText(),/13,793/);
    await click('[data-apply-plan="balanced"]');
    assert.match(await page.innerText("#packBaseWeight"),/5.05 kg/);
  } else checks.push("07 优化目标");
  await click('[data-view="catalog"]');
  await page.fill("#searchInput","GTX");
  await page.selectOption("#priceFilter","under1000");
  await click('[data-jump="catalog"]');
  verify(await page.locator("#gearGrid .gear-card").count()===20,"08 全库");
  await click('[data-cat="all"]');
  const titles = await page.locator(".showcase-tile").evaluateAll(tiles=>tiles.map(t=>[t.dataset.id,t.querySelector("h3").textContent]));
  const search = async q => {
    await page.fill("#searchInput",q);
    return page.locator("#gearGrid .gear-name").evaluateAll(els=>els.map(el=>el.dataset.id));
  };
  for(const [id,q] of titles) verify((await search(q))[0]===id,"08 "+q);
  const gtx = await search("GTX");
  verify(gtx.length>0 && JSON.stringify(gtx)===JSON.stringify(await search("GORE-TEX")),"08 GTX");
  verify((await page.innerText("#gearGrid")).includes("仅文案提及"),"08 来源");
  assert.deepEqual(checks,[]);
  await page.fill("#searchInput","");
}

async function run(browser,width) {
  const mobile = width===390;
  const opts = {viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile};
  const url = "http://127.0.0.1:"+server.address().port+"/";
  const errors = [];
  const open = async () => {
    const page = await browser.newPage(opts);
    page.setDefaultTimeout(8000);
    page.on("pageerror",err=>errors.push(err.message));
    page.on("dialog",d=>d.accept("队友"));
    if (mobile) await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type,...args) {
        return type.includes("webgl") ? null : original.call(this,type,...args);
      };
    });
    await page.goto(url);
    return page;
  };
  const page = await open();
  await check062(page,mobile);
  const click = selector => mobile ? page.tap(selector) : page.click(selector);
  await click('[data-view="trails"]');
  assert.equal(await page.locator("[data-export-gpx]:disabled").count(),3);
  const original = '<gpx><trk><name>路线</name><trkseg><trkpt lat="30" lon="110"/><trkpt lat="30.1" lon="110"/></trkseg></trk></gpx>';
  await page.setInputFiles("#importGpxInput",{name:"test.gpx",mimeType:"application/gpx+xml",buffer:Buffer.from(original)});
  await page.waitForSelector('[data-export-gpx^="custom-gpx"]');
  if (mobile) assert.match(await page.innerText("#terrainHud"),/海拔未知/);
  const track = page.waitForEvent("download");
  await click('[data-export-gpx^="custom-gpx"]');
  assert.equal(await fs.readFile(await (await track).path(),"utf8"),original);
  await click('[data-import-trail^="custom-gpx"][data-import-mode="new"]');
  const report = page.locator("#tripRequirementsCard");
  assert.match(await report.innerText(),/已填，待确认/);
  await page.fill("#consWaterMl","1");
  assert.match(await report.innerText(),/已填，待确认/);
  await page.fill("#waterPlan","途中补水");
  await click("#waterConfirmed");
  assert.match(await report.innerText(),/已确认补给计划/);
  await click('[data-water-set="2000"]');
  assert.equal(await page.isChecked("#waterConfirmed"),false);
  await click("#waterConfirmed");
  await page.locator(".water-plan").scrollIntoViewIfNeeded();
  const box = await page.locator(".water-plan").boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= width);
  if (process.env.TG_SHOTS) await page.locator(".consumables-card").screenshot({path:path.join(process.env.TG_SHOTS,width+".png")});
  await click("#addTeamMemberBtn");
  await click('[data-view="catalog"]');
  await page.locator("#gearGrid .card-detail-link").first().click();
  await page.fill("#addPriceRecordForm [name=channel]","门店");
  await page.fill("#addPriceRecordForm [name=price]","399");
  await click("#addPriceRecordForm button");
  for (const name of ["trail","weather","experience"]) await page.fill("#addTestLogForm [name="+name+"]","测试");
  await click("#addTestLogForm button");
  await click('[data-close="detailModal"]');
  await click('[data-view="mypack"]');
  if (mobile) await click("#packMoreBtn");
  const download = page.waitForEvent("download");
  await click("#exportJsonBtn");
  const backup = JSON.parse(await fs.readFile(await (await download).path(),"utf8"));
  assert.equal(backup.customTrails[0].originalGpx,original);
  assert.equal(Object.values(backup.priceHistory)[0][0].price,399);
  assert.equal(Object.values(backup.testLogs)[0][0].experience,"测试");
  assert.equal(backup.packingLists.find(p=>p.id===backup.activePackId).teamMembers.length,2);
  const dest = await open();
  await dest.click('[data-view="mypack"]');
  async function restore(payload,mode) {
    if (mobile && !(await dest.isVisible("#importJsonBtn"))) await dest.click("#packMoreBtn");
    await dest.setInputFiles("#importJsonInput",{name:"test.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(payload))});
    await dest.selectOption("#backupImportMode",mode);
    const preview = await dest.innerText("#backupImportBody");
    await dest.click("#confirmBackupImportBtn");
    return preview;
  }
  // 模拟最后一类数据写入失败，旧行程应保持不变，允许重试。
  await dest.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function(k,v) {
      if (k.endsWith(":testLogs")) throw new DOMException("quota","QuotaExceededError");
      return write.call(this,k,v);
    };
    window.resumeWrites = () => Storage.prototype.setItem = write;
  });
  await restore(backup,"overwrite");
  assert.match(await dest.innerText("#toast"),/存储空间不足/);
  assert.equal(await dest.evaluate(()=>TGStorage.createStorageAdapter().loadAllV03().activePackId),"trip-default");
  await dest.evaluate(()=>window.resumeWrites());
  await dest.click("#confirmBackupImportBtn");
  await restore(backup,"merge");
  const read = () => dest.evaluate(()=>TGStorage.createStorageAdapter().loadAllV03());
  const restored = await read();
  for (const k of ["personalGear","activePackId","customTrails","priceHistory","testLogs","packingLists"]) assert.deepEqual(restored[k],backup[k]);
  await dest.waitForFunction(()=>document.querySelector("#offlineStatus")?.textContent==="清单已可离线");
  if (!mobile) {
    await dest.evaluate(async()=>{
      await caches.open("other");
      const key = (await caches.keys()).find(k=>k.includes(":shell:"));
      await (await caches.open(key)).delete("./js/gpx.js?v=0.7.0");
    });
    await dest.reload();
    await dest.waitForFunction(()=>document.querySelector("#offlineStatus").textContent==="尚未就绪");
    await dest.click('[data-view="catalog"]');
    await dest.click("#offlineRetry");
    await dest.waitForFunction(()=>document.querySelector("#offlineStatus").textContent==="清单已可离线");
    broken = true;
    await dest.evaluate(async()=>{await (await navigator.serviceWorker.ready).update();});
    await dest.waitForFunction(()=>document.querySelector("#offlineStatus").textContent.includes("尚未就绪"));
    assert.ok(await dest.evaluate(()=>caches.has("other")));
  }
  await dest.context().setOffline(true);
  await dest.reload();
  await dest.click('[data-view="mypack"]');
  assert.ok(await dest.isChecked("#waterConfirmed"));
  assert.equal(await dest.inputValue("#waterPlan"),"途中补水");
  assert.equal(await dest.inputValue("#consWaterMl"),"2000");
  assert.ok(await dest.locator("#packTableWrap tbody tr").count()>0);
  assert.match(await restore({schemaVersion:"0.3",packingLists:[],personalGear:[]},"overwrite"),/该版本未包含/);
  for(const k of ["customTrails","priceHistory","testLogs"]) assert.deepEqual((await read())[k],backup[k]);
  await restore({packs:[{name:"旧行程",id:"older",items:[]}],customGears:[{id:"old",name:"杯子",weightG:50,category:"accessories"}]},"overwrite");
  assert.equal((await read()).personalGear.length,1);
  await restore({schemaVersion:"0.3",packingLists:[]},"overwrite");
  assert.equal((await read()).personalGear.length,1);
  assert.deepEqual(errors,[]);
  await dest.context().close();
  await page.context().close();
  broken=false;
  console.log(width,"通过：计重与分摊、12 组预算、配装与借用、搜索、线路、补给、价格、实测、同行成员、跨环境恢复、离线刷新、旧版覆盖");
}
(async()=>{
  server.listen(0,"127.0.0.1");
  const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]});
  try {
    await require("./v07-browser.cjs")(browser,"http://127.0.0.1:"+server.address().port+"/");
    for(const width of [1440,390]) await run(browser,width);
  }
  finally {await browser.close();server.close();}
})().catch(err=>{console.error(err);process.exit(1);});
