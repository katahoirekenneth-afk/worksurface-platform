'use strict';
// Measure view: coρ and coπ statements from calc-core.js at 400 and 1280 px (co-series SDD build step 2).
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const files=new Map([['/','index.html'],['/framework-contract.js','framework-contract.js'],['/calc-core.js','calc-core.js'],['/ladder-core.js','ladder-core.js'],['/integrity-core.js','integrity-core.js'],['/dynamics-core.js','dynamics-core.js'],['/axis-core.js','axis-core.js'],['/regression-core.js','regression-core.js'],['/org-report-core.js','org-report-core.js'],['/linkage-core.js','linkage-core.js'],['/v2/web/workfield.js','v2/web/workfield.js'],['/v2/web/theme.js','v2/web/theme.js'],['/v2/web/gux.css','v2/web/gux.css'],['/gux-legacy.js','gux-legacy.js'],['/gux-legacy.css','gux-legacy.css']]);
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
   // Lifting check: before coρ/coπ, Unsafe first, NIOSH limit, exclusions.
   assert.ok(await page.evaluate(()=>document.getElementById('liftCard').compareDocumentPosition(document.getElementById('coCard'))&Node.DOCUMENT_POSITION_FOLLOWING),'lifting card comes first');
   const ls=()=>page.locator('[data-lift-statement]').textContent(),lc=()=>page.locator('#liftCard').textContent();
   await page.locator('#liftClear').click();assert.equal(await ls(),'Not enough data');assert.match(await lc(),/Enter the load, horizontal reach/);
   await page.locator('#liftSampleBtn').click();assert.equal(await ls(),'Unsafe');
   assert.match(await lc(),/Sample figures/);assert.match(await lc(),/Recommended weight limit for this lift: 23(\.0)? kg; load 50(\.0)? kg/);assert.match(await lc(),/use a trolley, a hoist or smaller loads/);
   assert.doesNotMatch(await lc(),/°\s*$|65\.3/,'no angle');
   assert.equal(await page.locator('#coUnsafe').isVisible(),true,'Unsafe shown first in the coρ/coπ card too');
   const set=async(k,v)=>{const el=page.locator(`[data-lift=${k}]`);await el.fill(String(v));await el.dispatchEvent('change')};
   await set('load',20);assert.equal(await ls(),'Within limit');assert.equal(await page.locator('#coUnsafe').isVisible(),false);
   await set('h',50);assert.equal(await ls(),'Unsafe');assert.match(await lc(),/lowered most by the reach/);
   await set('h',70);assert.match(await lc(),/Recommended weight limit: 0 kg/);
   await page.locator('[data-liftx=carry]').check();assert.equal(await ls(),'Not covered by this check');assert.match(await lc(),/Ask a safety officer/);
   await page.locator('[data-liftx=carry]').uncheck();await set('h',25);
   await page.locator('[data-lift=coupling]').selectOption('poor');assert.match(await lc(),/limit for this lift: 20\.7 kg/);
   // coτ and coλ from the task and the Dynamics hand-off log.
   const tws=k=>page.locator(`[data-tw-op=${k}] [data-tw-statement]`).textContent();
   assert.equal(await tws('co_lambda_flow'),'Not enough data');
   const tw=async(k,v)=>{const el=page.locator(`[data-tw=${k}]`);await el.fill(String(v));await el.dispatchEvent('change')};
   const since=await page.evaluate(()=>new Date(Date.now()+3*3600e3-30*3600e3).toISOString().slice(0,16));   // 30 h ago, Kampala time
   await tw('since',since);await tw('allowed',24);
   assert.equal(await tws('co_tau_wait'),'Waiting too long');assert.match(await page.locator('#twCard').textContent(),/Assign it or escalate it today/);
   assert.match(await page.locator('#twOrg').textContent(),/Waiting too long\. The open task furthest past its allowance is/);
   await tw('allowed',48);assert.equal(await tws('co_tau_wait'),'On time');
   await page.evaluate(()=>{const S=JSON.parse(localStorage.getItem('wsplat-v1')),t=S.tasks.find(x=>x.id===S.sel)||S.tasks[0],src=t.sample?'simulation':'reported',day='2026-12-20',ev=[];
     const mk=(kind,from,to)=>({version:WorksurfaceDynamics.VERSION,id:crypto.randomUUID(),orgId:String(S.org?.at||'unregistered-local'),taskId:String(t.id),taskName:t.name,unit:String(t.unit||'units'),day,recordedAt:'2026-12-20T15:00:00.000Z',kind,source:src,from,to,minutes:null,quantity:null,reference:'test',note:''});
     for(let i=0;i<9;i++)ev.push(mk('handoff',1,2));ev.push(mk('coverage',1,1));localStorage.setItem('ws-dynamics-v1',JSON.stringify(ev))});
   await page.reload({waitUntil:'domcontentloaded'});await page.locator('#guxAll').click();await page.locator('[data-tab=measure]').click();
   assert.match(await page.locator('#twCard').textContent(),/Enter the target hand-offs per day/);
   await tw('target',12);assert.equal(await tws('co_lambda_flow'),'Flow too slow');assert.match(await page.locator('#twFlow').textContent(),/9 hand-offs forward on 1 closed day, 9(\.0)? a day/);
   await tw('target',8);assert.equal(await tws('co_lambda_flow'),'Flowing');
   assert.doesNotMatch(await page.locator('#twCard').textContent(),/36\.9|°/);
   // Workload lift: same energy, different work units for a lead and a beginner.
   await page.locator('#wlSampleBtn').click();
   const wv=await page.locator('[data-wl-wvu]').allTextContents(),kj=await page.locator('[data-wl-kj]').allTextContents();
   assert.equal(wv.length,2);assert.equal(kj[0],kj[1],'same energy');assert.ok(parseFloat(wv[0])>parseFloat(wv[1]),'lead lifts more work units');
   assert.match(kj[0],/1,?296/);assert.match(await page.locator('#wlCard').textContent(),/Sample: a lead and a beginner engineer/);
   await page.locator('[data-wlr="1"][data-k=grade]').selectOption('A');assert.ok(parseFloat((await page.locator('[data-wl-wvu]').allTextContents())[1])>parseFloat(wv[1]),'better quality, more units');
   await page.locator('[data-wl=cls]').selectOption('moderate');assert.notEqual((await page.locator('[data-wl-kj]').allTextContents())[0],kj[0]);
   await page.locator('#wlAdd').click();assert.equal(await page.locator('[data-wl-wvu]').count(),3);
   await page.locator('[data-wldel="2"]').click();assert.equal(await page.locator('[data-wl-wvu]').count(),2);
   assert.match(await page.locator('#liftH').textContent(),/Physical lifting check \(safety\)/);
   for(const id of ['twCard','wlCard']){await page.locator('#'+id).scrollIntoViewIfNeeded();if(process.env.SHOT)await page.locator('#'+id).screenshot({path:process.env.SHOT+'-'+id+'-'+width+'.png'})}
   await page.locator('#liftCard').scrollIntoViewIfNeeded();
   if(process.env.SHOT)await page.locator('#liftCard').screenshot({path:process.env.SHOT+'-lift-'+width+'.png'});
   await page.locator('#coCard').scrollIntoViewIfNeeded();
   if(process.env.SHOT)await page.locator('#coCard').screenshot({path:process.env.SHOT+'-'+width+'.png'});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+'px overflow');
   assert.deepEqual(errors,[]);await page.close();console.log('PASS co-series and lifting Measure '+width+'px');
  }
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
