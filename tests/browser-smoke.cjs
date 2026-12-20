// Optional full browser regression: run with Playwright + Chromium installed.
// Use isolated contexts and localhost; never touch a live organization.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const files = new Map([['/','index.html'],['/ladder-core.js','ladder-core.js'],['/integrity-core.js','integrity-core.js']]);
(async () => {
  const server = http.createServer((req,res) => {
    const f = files.get(new URL(req.url,'http://localhost').pathname);
    if (!f) {res.writeHead(404);res.end();return}
    res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':'application/javascript; charset=utf-8');res.end(fs.readFileSync(path.join(root,f)));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({headless:true});
    for(const width of [1280,400]) {
      const context=await browser.newContext({viewport:{width,height:900}, reducedMotion:'reduce'});
      const page=await context.newPage(), errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
      const tabs=await page.locator('[data-tab]').evaluateAll(els=>els.map(el=>el.dataset.tab));
      assert.equal(tabs.length,14);
      for(const tab of tabs) {
        await page.locator('[data-tab="'+tab+'"]').click();
        await page.locator('[data-pane="'+tab+'"]').first().waitFor({state:'visible'});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+'px '+tab+' horizontal overflow');
      }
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
      console.log('PASS '+width+'px: all tabs, local draft, seal lock and singularity guard');
    }
  } finally {
    if(browser) await browser.close();
    server.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
