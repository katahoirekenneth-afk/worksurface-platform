// Optional full browser regression: run with Playwright + Chromium installed.
// Use isolated contexts and localhost; never touch a live organization.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const files = new Map([['/','index.html'],['/calc-core.js','calc-core.js'],['/economy/economy-core.js','economy/economy-core.js'],['/economy/feed.json','economy/feed.json'],['/economy/rates.json','economy/rates.json'],['/economy/tenders.json','economy/tenders.json'],['/ladder-core.js','ladder-core.js'],['/integrity-core.js','integrity-core.js'],['/framework-contract.js','framework-contract.js'],['/dynamics-core.js','dynamics-core.js'],['/axis-core.js','axis-core.js'],['/regression-core.js','regression-core.js'],['/org-report-core.js','org-report-core.js'],['/linkage-core.js','linkage-core.js'],['/v2/web/workfield.js','v2/web/workfield.js'],['/v2/web/theme.js','v2/web/theme.js'],['/v2/web/gux.css','v2/web/gux.css'],['/gux-legacy.js','gux-legacy.js'],['/gux-legacy.css','gux-legacy.css']]);
(async () => {
  const server = http.createServer((req,res) => {
    const f = files.get(new URL(req.url,'http://localhost').pathname);
    if (!f) {res.writeHead(404);res.end();return}
    res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'application/javascript; charset=utf-8');res.end(fs.readFileSync(path.join(root,f)));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
    for(const width of [1280,400]) {
      const context=await browser.newContext({viewport:{width,height:900}, reducedMotion:'reduce'});
      const page=await context.newPage(), errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
      const tabs=await page.locator('[data-tab]').evaluateAll(els=>els.map(el=>el.dataset.tab));
      assert.equal(tabs.length,18);assert.ok(tabs.includes('economy'));
      await page.locator('[data-gux-theme]').selectOption('light');
      assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
      // Phones start with the hub collapsed and no bottom bar; hub names match the tab buttons.
      assert.equal(await page.locator('#guxModules').isHidden(),width<=700);
      assert.equal(await page.locator('.gux-decision').isVisible(),width>700);
      for(const [tab,group] of [['measure','measure'],['value','value']]){const label=(await page.locator('[data-tab="'+tab+'"]').textContent()).trim();
        assert.match(await page.locator('.gux-list [data-gux-group='+group+'] small').textContent(),new RegExp(label));}
      if(await page.locator('#guxModules').isHidden())await page.locator('#guxToggle').click();
      await page.locator('#guxHub .gux-petal[data-gux-group=measure]').click();
      await page.locator('[data-tab=field]').click();
      await page.locator('#legacyWorkField .wf-chart').waitFor({state:'visible'});
      assert.match(await page.locator('#legacyWorkField').textContent(),/Illustrative sample records/);
      assert.match(await page.locator('#legacyWorkField').textContent(),/Unavailable/);
      await page.locator('#legacyWorkField [data-wf=scope]').selectOption('org');
      assert.match(await page.locator('#legacyWorkField .wf-chip').textContent(),/6 tasks/);
      await page.locator('[data-gux-theme]').selectOption('dark');
      assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
      await page.locator('#guxAll').click();
      for(const tab of tabs) {
        await page.locator('[data-tab="'+tab+'"]').click();
        await page.locator('[data-pane="'+tab+'"]').first().waitFor({state:'visible'});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+'px '+tab+' horizontal overflow');
      }
      await page.locator('[data-tab="dynamics"]').click();
      assert.equal(await page.locator('#dyAdd').isDisabled(),true,'sample task cannot be recorded as reported');
      await page.locator('#dySource').selectOption('simulation');
      await page.locator('#dyKind').selectOption('handoff');
      await page.locator('#dyStage').selectOption('0');
      await page.locator('#dyDest').selectOption('1');
      await page.locator('#dyMinutes').fill('30');
      await page.locator('#dyAdd').click();
      await page.waitForFunction(()=>document.querySelector('#dyStatus').textContent.includes('Appended locally'));
      assert.match(await page.locator('#dyNetwork').textContent(),/1 hand-off/);
      await page.locator('#dyKind').selectOption('output');
      await page.locator('#dyQty').fill('3');
      await page.locator('#dyAdd').click();
      await page.waitForFunction(()=>JSON.parse(localStorage.getItem('ws-dynamics-v1')).length===2);
      await page.locator('#dyKind').selectOption('coverage');
      await page.locator('#dyConfirm').check();
      await page.locator('#dyAdd').click();
      await page.waitForFunction(()=>JSON.parse(localStorage.getItem('ws-dynamics-v1')).length===3);
      await page.locator('#dyK').fill('10');
      assert.match(await page.locator('#dyBasis').textContent(),/1 covered day/);
      assert.match(await page.locator('#dyGauges').textContent(),/Process count P \/ E\(P\)1 \/ 11\.639/);
      assert.match(await page.locator('#dyGauges').textContent(),/Output O \/ E\(O\)3 \/ 5\.379/);
      await page.locator('#dySlice').selectOption('handoff');
      await page.locator('#dyTensor').selectOption('G');
      assert.match(await page.locator('#dyTensorTable').textContent(),/0\.5/);
      await page.locator('#dySource').selectOption('reported');
      assert.match(await page.locator('#dyNetwork').textContent(),/0 hand-off/);
      await page.locator('#dySource').selectOption('simulation');
      assert.match(await page.locator('#dyNetwork').textContent(),/1 hand-off/);
      await page.reload({waitUntil:'domcontentloaded'});
      assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
      await page.locator('#guxAll').click();
      await page.locator('[data-tab="dynamics"]').click();
      await page.locator('#dySource').selectOption('simulation');
      assert.match(await page.locator('#dyNetwork').textContent(),/1 hand-off/);
      await page.locator('#dyKind').selectOption('work');
      await page.locator('#dyAdd').click();
      await page.waitForFunction(()=>document.querySelector('#dyStatus').textContent.includes('Not saved'));
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ws-dynamics-v1')).length),3);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+'px dynamics populated overflow');
      await page.locator('[data-tab="value"]').click();
      await page.locator('#mHolder').fill('Draft tester');
      await page.locator('#mRoutine').selectOption('r1');
      await page.locator('#mQty').fill('1');
      await page.locator('#mGo').click();
      assert.match(await page.locator('#mDraft').inputValue(),/DRAFT — NOT CERTIFIED/);
      assert.equal(await page.locator('#chSeal').isDisabled(),true);
      const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('wsplat-v1')));
      assert.equal(state.wvu.length,0);
      await page.locator('[data-tab="std"]').click();
      await page.locator('#lgZ').fill('0');
      assert.match(await page.locator('#lgRo').textContent(),/Unavailable/);
      assert.equal(await page.locator('#lgPub').isDisabled(),true);
      await page.waitForTimeout(100);
      assert.deepEqual(errors,[],width+'px page errors');
      await context.close();
      console.log('PASS '+width+'px: all tabs, process capture, gauges, tensors, reload, source isolation, draft and seal locks');
    }
  } finally {
    if(browser) await browser.close();
    server.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
