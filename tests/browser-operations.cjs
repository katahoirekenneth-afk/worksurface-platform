'use strict';
// Operations state in the Switchboard: live state from real tasks, the 24-state console in sample mode, the weekly record
// at the week's close, the organization report line in Operations headlines, and the Value chain left as it was.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json'};
const seed=()=>{const T=(id,name,team,status,done,target,o={})=>({id,name,owner:team,team,status,stage:1,start:'2027-01-04',due:'2027-01-20',done,target,cost:100000,value:300000,missing:[],arrived:'2027-01-04',...o});
 localStorage.setItem('wsplat-v1',JSON.stringify({tab:'switch',sel:1,next:7,org:{name:'REI',isic:'M',at:'2026-12-01',teams:[{name:'Design',n:2},{name:'Site',n:3}]},
  tasks:[T(1,'Bridge drawings','Design','In progress',10,60),T(2,'Survey report','Design','Not started',0,40),T(3,'Slab pour','Site','In progress',5,80),T(4,'Rebar order','Site','Blocked',0,20),T(5,'Old task','Site','Not started',0,30,{arrived:''}),
   {id:6,name:'Cold room stock count',owner:'Site',team:'Site',status:'In progress',stage:3,start:'2027-01-04',due:'2027-01-09',done:0,target:400,cost:1,value:2,missing:[],sample:true}]}))};
(async()=>{
 const server=http.createServer((req,res)=>{let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);
  if(!f.startsWith(root+path.sep)||/node_modules|\.git/.test(f)||!types[path.extname(f)]||!fs.existsSync(f)){res.writeHead(404);res.end();return}res.setHeader('Content-Type',types[path.extname(f)]);res.end(fs.readFileSync(f))});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
 try{
  const {chromium}=require('playwright');browser=await chromium.launch({headless:true});
  for(const [width,scheme] of [[400,'dark'],[1280,'light']]){
   const page=await browser.newPage({viewport:{width,height:860},colorScheme:scheme});const errors=[];page.on('pageerror',e=>errors.push(e.message));
   // Sunday 10/01/2027 23:58 in Kampala: two minutes before the week closes.
   await page.clock.install({time:new Date('2027-01-10T23:58:00+03:00')});await page.addInitScript(`if(!localStorage.getItem('wsplat-v1'))(${seed})()`);
   await page.goto(base+'/index.html?view=switch',{waitUntil:'domcontentloaded'});
   const S=async()=>{await page.waitForTimeout(400);return page.evaluate(()=>JSON.parse(localStorage.getItem('wsplat-v1')))};
   await page.locator('#opsNow').filter({hasText:'this week so far'}).waitFor();
   assert.equal(await page.locator('[data-pane="switch"] .card h2').first().textContent(),'Value chain');
   const now=await page.locator('#opsNow').innerText();
   assert.match(now,/REI this week so far: #\d+ [A-Z]/);assert.match(now,/200 h of capacity this week/);assert.match(now,/Source: 5 tasks on this device; 1 sample task is left out/);
   assert.match(await page.locator('#opsCard').innerText(),/USER FRAMEWORK — PROVISIONAL/);
   await page.locator('[data-ops-scope="Design"]').click();assert.match(await page.locator('#opsNow').innerText(),/Design this week so far: #\d+[\s\S]*80 h of capacity/);
   await page.locator('[data-ops-scope="org"]').click();
   // Console: sample mode, approval before Relax limit, run to target, undo. The tasks never change.
   const before=JSON.stringify((await S()).tasks);
   await page.locator('[data-ops-state="jSki"]').click();const sim=()=>page.locator('#opsSim').innerText();
   assert.match(await sim(),/Sample: #10 Crisis[\s\S]*check on/);
   const relax=page.locator('#opsSim [data-ops-act]').filter({hasText:'Relax limit'});await relax.click();assert.match(await relax.textContent(),/^Approve: Relax limit/);await relax.click();
   assert.match(await sim(),/Sample: #20 Density priority/);assert.match(await sim(),/Approved\. Relax limit: kλ ×0\.17, #10 Crisis → #20 Density priority/);
   await page.locator('#opsUndo').click();assert.match(await sim(),/Sample: #10 Crisis/);
   await page.locator('[data-ops-state="iSjk"]').click();await page.locator('#opsTarget').selectOption('kSji');await page.locator('#opsRun').click();
   assert.match(await sim(),/Paused: Relax limit needs an owner’s approval|Reached #12 Standby/);
   assert.equal(JSON.stringify((await S()).tasks),before,'the console changed a task');
   // Regression needs history.
   assert.match(await page.locator('#opsReg').innerText(),/Not enough data\. 0 of 12 matched weeks[\s\S]*does not prove that one causes the other/);
   // The week closes at midnight; the next minute tick saves one record per team.
   assert.equal((await S()).axisWeeks,undefined);
   await page.clock.runFor(180000);
   const st=await S();assert.equal(st.axisWeeks.length,2);assert.deepEqual(st.axisWeeks.map(r=>[r.scope,r.week,r.capacity,r.complete]),[['Design','2027-01-04',80,true],['Site','2027-01-04',120,true]]);
   assert.ok(st.notes.some(n=>/^Weekly operations state for the week of 04\/01\/2027: REI: #\d+/.test(n.msg)),'no weekly notice');
   await page.waitForTimeout(1100);
   const wk=await page.locator('#opsWeeks').innerText();assert.match(wk,/04\/01\/2027\s+Design\s+#\d+/);assert.match(wk,/Organization report: REI: #\d+ [\s\S]*\(Current\)/);assert.match(wk,/Coverage\. 2 of 2 teams reported for the week of 04\/01\/2027/);
   assert.match(wk,/Worksurface tasks on this device · weekly records \(2\) · 04\/01\/2027 · Tasks and hours → Weekly record → Team totals → State → Organization report/);
   // A second tick in the same window does not add records.
   await page.clock.runFor(120000);assert.equal((await S()).axisWeeks.length,2);
   // Operations headlines carry the organization line.
   await page.goto(base+'/index.html?view=economy',{waitUntil:'domcontentloaded'});await page.locator('#ecoLive li').first().waitFor();
   assert.match(await page.locator('#ecoLive').innerText(),/Organization REI: #\d+ [^(]+\(Current\)\. #\d+ .*Crisis alarm (on|off)\..*Worksurface tasks on this device, week of 04\/01\/2027/);
   await page.goto(base+'/index.html?view=switch',{waitUntil:'domcontentloaded'});await page.locator('#opsNow').filter({hasText:'this week so far'}).waitFor();
   const ov=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);assert.ok(ov<=1,'sideways scroll '+ov+' at '+width);
   if(process.env.SHOTS)await page.locator('#opsCard').screenshot({path:process.env.SHOTS+'/ops-'+width+'.png'});
   assert.deepEqual(errors,[],'page errors at '+width);await page.close()}
  console.log('browser-operations: PASS');
 }catch(e){console.error(e);process.exitCode=1}finally{if(browser)await browser.close();server.close()}})();
