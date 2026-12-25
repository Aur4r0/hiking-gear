const assert = require("node:assert/strict");
const path = require("node:path");

module.exports = async function check07(browser,url) {
  for(const width of [360,390,660,768,1440]) {
    const mobile = width<=768;
    const page = await browser.newPage({viewport:{width,height:844},isMobile:mobile,hasTouch:mobile});
    page.setDefaultTimeout(7000);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    const click = s=>mobile?page.tap(s):page.click(s);
    await page.goto(url);
    await click('[data-view="mypack"]');
    const empty=await page.locator("#emptyGoTrails").boundingBox();
    await click('[data-view="trails"]');
    await click('[data-import-trail="wugongshan"][data-import-mode="new"]');
    const baseline=await page.evaluate(()=>{
      const table=document.querySelector("#packTableWrap");
      const nav=document.querySelector(".nav-tabs");
      return {top:Math.round(table.getBoundingClientRect().top),width:table.clientWidth,content:table.scrollWidth,
        nav:nav.scrollWidth,available:nav.clientWidth,count:document.querySelector("#navPackCount").textContent};
    });
    console.log(width,baseline);
    assert.match(baseline.count,/10 件/);
    assert.ok(baseline.nav<=baseline.available);
    assert.ok(await page.locator(".nav-tab").evaluateAll(tabs=>tabs.every(tab=>{
      const range=document.createRange();
      range.selectNodeContents(tab.firstChild);
      return range.getClientRects().length===1;
    })),"导航文字应保持单行");
    if(mobile){
      assert.ok(empty.y+empty.height<844);
      assert.ok(baseline.content<=baseline.width);
      assert.ok(await page.locator(".pack-3d-card").isHidden());
      assert.ok(await page.locator("#exportJsonBtn").isHidden());
      const row = page.locator("#packTableWrap tbody tr:visible").first();
      const first=row.locator("[data-pack-toggle]");
      const pos=await first.boundingBox();
      assert.ok(pos.y>0 && pos.y+pos.height<844 && pos.width>=44 && pos.height>=44);
      assert.match(await row.innerText(),/\d+ g/);
      assert.match(await page.innerText("#mobilePackSummary"),/7.81.*10/);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(process.env.TG_SHOTS) {
        await page.waitForSelector("#toast",{state:"hidden"});
        await page.screenshot({path:path.join(process.env.TG_SHOTS,"pack-"+width+".png")});
      }
      await first.tap();
      assert.match(await page.innerText("#mobilePackSummary"),/1\s*\/\s*10/);
      await click("#unfinishedOnly");
      assert.equal(await page.locator("#packTableWrap tbody tr:visible").count(),9);
      await page.reload();
      assert.ok(await page.locator("#view-mypack").isVisible());
      assert.equal(await first.getAttribute("aria-pressed"),"true");
      await first.tap();
      assert.match(await row.innerText(),/待购买/);
      await row.locator("[data-pack-edit]").tap();
      assert.ok(await page.locator("#packTableWrap").evaluate(el=>el.scrollWidth<=el.clientWidth),"展开编辑不应横向溢出");
      const plus=row.locator("[data-qty-delta='1']");
      assert.ok((await plus.boundingBox()).width>=44,"数量按钮宽度至少 44 px");
      await plus.tap();
      assert.match(await page.innerText("#mobilePackSummary"),/0\s*\/\s*11/);
      await click("#packMoreBtn");
      assert.ok(await page.locator("#exportJsonBtn").isVisible());
      await click("#adjustTrip");
      assert.ok(await page.locator("#tripDaysInput").isVisible());
    } else {
      assert.ok(await page.locator("#packTableWrap thead").isVisible());
      if(process.env.TG_SHOTS){
        await page.locator("#packTableWrap").scrollIntoViewIfNeeded();
        await page.screenshot({path:path.join(process.env.TG_SHOTS,"pack-"+width+".png")});
      }
      assert.ok(await page.locator("#exportJsonBtn").isVisible());
    }
    await click('[data-view="catalog"]');
    await click("#resumePack");
    assert.ok(await page.locator("#view-mypack").isVisible());
    await click('[data-view="trails"]');
    assert.match(await page.locator('#trail-card-wugongshan [data-id="blackice-g700"]').innerText(),/待核实/);
    await click('[data-view="decision"]');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),"方案页不应横向溢出");
    await page.locator('#decPlanCards [data-id="blackice-g700"]').first().click();
    assert.match(await page.innerText("#gearEvidence"),/待核实/);
    assert.ok(await page.locator("#detailModal .modal-close").evaluate(btn=>{
      const r=btn.getBoundingClientRect();
      return r.right<=document.documentElement.clientWidth && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===btn;
    }),"关闭按钮须可见且可点击");
    await click('[data-close="detailModal"]');
    await click('[data-view="catalog"]');
    for(const id of ["arc-beta-lt","montbell-storm-cruiser","decathlon-mh500"]) {
      await click('#gearGrid .card-detail-link[data-id="'+id+'"]');
      const evidence=page.locator("#gearEvidence");
      assert.match(await evidence.innerText(),/重量/);
      assert.match(await evidence.locator("a").first().getAttribute("href"),/s24beta-epe|1128615|8612171/);
      if(id==="decathlon-mh500"){
        assert.match(await evidence.innerText(),/待核实/);
        for(const field of ["trail","weather","experience"]) await page.fill("#addTestLogForm [name="+field+"]","个人体验");
        await click("#addTestLogForm button");
        assert.match(await evidence.innerText(),/待核实/);
        assert.equal(await page.locator(".test-log-item").count(),1);
      }
      await click('[data-close="detailModal"]');
    }
    if(width===390){
      await click('[data-view="mypack"]');
      await click("#unfinishedOnly");
      for(let i=0;i<10;i++) await page.locator("[data-pack-toggle]:visible").first().tap();
      assert.match(await page.innerText("#mobilePackSummary"),/11\s*\/\s*11/);
      assert.ok(await page.locator(".quick-empty").isVisible());
      await click('[data-view="catalog"]');
      assert.ok(await page.locator("#resumePack").isHidden());
    }
    assert.deepEqual(errors,[]);
    await page.context().close();
  }
};
