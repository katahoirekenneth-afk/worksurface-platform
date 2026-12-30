'use strict';
// Measure view: coρ and coπ statements from calc-core.js at 400 and 1280 px (co-series SDD build step 2).
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const files=new Map([['/','index.html'],['/framework-contract.js','framework-contract.js'],['/calc-core.js','calc-core.js'],['/ladder-core.js','ladder-core.js'],['/integrity-core.js','integrity-core.js'],['/dynamics-core.js','dynamics-core.js'],['/v2/web/workfield.js','v2/web/workfield.js'],['/v2/web/theme.js','v2/web/theme.js'],['/v2/web/gux.css','v2/web/gux.css'],['/gux-legacy.js','gux-legacy.js'],['/gux-legacy.css','gux-legacy.css']]);
(async()=>{
 const server=http.createServer((req,res)=>{const f=files.get(new URL(req.url,'http://localhost').pathname);if(!f){res.writeHead(404);res.end();return}res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css':'text/javascript');res.end(fs.readFileSync(path.join(root,f)))});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  const {chromium}=require('playwright');browser=await chromium.launch({headless:true});
  for(const width of [400,1280]){
   const page=await browser.newPage({viewport:{width,height:820}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
   await page.locator('#guxAll').click();await page.locator('[data-tab=measure]').click();
   const st=k=>page.locator(`[data-co-op=${k}] [data-co-statement]`).textContent();
   const card=()=>page.locator('#coCard').textContent();
   await page.locator('#coClear').click();
   assert.equal(await st('co_rho_load'),'Not enough data');assert.match(await card(),/Enter the observed study minutes per unit/);
   await page.locator('#coSampleBtn').click();
   assert.equal(await st('co_rho_load'),'Not worth it');assert.equal(await st('co_pi_cycle'),'Slower than standard');
   const text=await card();
   assert.match(text,/Sample figures/);assert.match(text,/Standard time 24\.5 min/);assert.match(text,/Work planned: 19\.6 h; hours available: 22\.5 h/);
   assert.match(text,/Too much work for the capacity planned\. Next step: Add people/);assert.match(text,/Check the method, tools and training/);
   assert.doesNotMatch(text,/°|41\.1|48\.8|score/i,'no angle or score on screen');
   await page.locator('#coPpl').fill('4');await page.locator('#coPpl').dispatchEvent('change');
   assert.equal(await st('co_rho_load'),'Healthy');
   await page.locator('#coHrs').fill('10');await page.locator('#coHrs').dispatchEvent('change');
   assert.equal(await page.locator('#coLaw').isVisible(),true);assert.match(await page.locator('#coLaw').textContent(),/above the normal 8-hour working day/);
   assert.match(await card(),/hours available: 32(\.0)? h/,'only 8 h each counted');
   await page.locator('#coOwn').click();assert.equal(await page.locator('#coSample').isVisible(),false);
   await page.reload({waitUntil:'domcontentloaded'});await page.locator('#guxAll').click();await page.locator('[data-tab=measure]').click();
   assert.equal(await st('co_rho_load'),'Healthy','inputs kept with the task');
   await page.locator('#coCard').scrollIntoViewIfNeeded();
   if(process.env.SHOT)await page.locator('#coCard').screenshot({path:process.env.SHOT+'-'+width+'.png'});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+'px overflow');
   assert.deepEqual(errors,[]);await page.close();console.log('PASS co-series Measure '+width+'px');
  }
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
