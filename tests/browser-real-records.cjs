'use strict';
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const files=new Map([['/','index.html'],['/framework-contract.js','framework-contract.js'],['/calc-core.js','calc-core.js'],['/ladder-core.js','ladder-core.js'],['/integrity-core.js','integrity-core.js'],['/dynamics-core.js','dynamics-core.js'],['/axis-core.js','axis-core.js'],['/regression-core.js','regression-core.js'],['/org-report-core.js','org-report-core.js'],['/linkage-core.js','linkage-core.js'],['/v2/web/workfield.js','v2/web/workfield.js'],['/v2/web/theme.js','v2/web/theme.js'],['/v2/web/gux.css','v2/web/gux.css'],['/gux-legacy.js','gux-legacy.js'],['/gux-legacy.css','gux-legacy.css']]);
(async()=>{
 const server=http.createServer((req,res)=>{const f=files.get(new URL(req.url,'http://localhost').pathname);if(!f){res.writeHead(404);res.end();return}res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'application/javascript; charset=utf-8');res.end(fs.readFileSync(path.join(root,f)))});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  const {chromium}=require('playwright');browser=await chromium.launch({headless:true});
  for(const width of [390,1280]){
   const page=await browser.newPage({viewport:{width,height:820}});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
   await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('wsplat-v1')),base=s.tasks[0];const real={...base,id:99121,name:'Non-sample dispatch regression',sample:false,done:36,target:40,unit:'crates',missing:[],goal:'Verify evidence-gated dispatch'};s.tasks=[real];s.sel=real.id;s.backing=[];localStorage.setItem('wsplat-v1',JSON.stringify(s));});
   await page.reload({waitUntil:'domcontentloaded'});
   const contract=await page.evaluate(()=>WorksurfaceFramework.evaluate({
    step12:{contradiction:true,rawStateRef:'audit:raw-001',reason:'Count mismatch',contradictionRef:'contradiction:001',provenanceRefs:['count:001','dispatch:001'],nextValidAction:'Reconcile records',owner:'Operations lead'},
    step16:{validationRefs:['validation:001'],safetyReviewRef:'safety:reviewed',provenanceReviewRef:'provenance:reviewed',capacityRef:'capacity:checked',regressionRef:'ci:browser-real-record',humanCommitRef:'decision:001',reversible:true},
    step36:{expected:{value:40,unit:'crates',reference:'plan:001'},observed:{value:36,unit:'crates',references:['count:001']},windowStart:'2026-12-21',windowEnd:'2026-12-21',uncertaintyMethod:'complete count',allowNegativeGain:true,provenanceSeparated:true}
   }));
   assert.deepEqual([contract.step12.status,contract.step16.status,contract.step36.status],['pass','pass','pass']);assert.equal(contract.step36.gain,-4);
   const measure=page.locator('#guxHub .gux-petal[data-gux-group=measure]');if(!await measure.isVisible())await page.locator('#guxToggle').click();await measure.click();await page.locator('[data-tab=field]').click();
   const field=await page.locator('#legacyWorkField').textContent();assert.match(field,/Non-sample dispatch regression/);assert.doesNotMatch(field,/Illustrative sample records/);assert.match(field,/provisional/i);
   await page.locator('#guxAll').click();await page.locator('[data-tab=dynamics]').click();await page.locator('#dySource').selectOption('reported');
   assert.equal(await page.locator('#dyAdd').isDisabled(),false,'real record permits referenced reported observations');
   assert.match(await page.locator('#dyTensorInfo').textContent(),/provisional/i);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+'px overflow');
   assert.deepEqual(errors,[]);await page.close();console.log('PASS real non-sample record '+width+'px');
  }
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
