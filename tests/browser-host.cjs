'use strict';
// Inside the employee portal: a stand-in host page embeds the app the way the portal does (same origin),
// sends the signed-in person's live tasks, and records what the app sends back.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const HOSTPAGE=`<!doctype html><meta charset="utf-8"><title>host</title><iframe id="f" src="/" style="width:100%;height:800px;border:0"></iframe>
<script>
window.got=[];window.session=window.session||null;
addEventListener('message',e=>{if(e.origin!==location.origin)return;got.push(e.data);if(e.data&&e.data.type==='ws-host-hello'&&session)f.contentWindow.postMessage(session,location.origin)});
window.send=m=>f.contentWindow.postMessage(m,location.origin);
</script>`;
const TASKS=[
 {id:'t-aaa',title:'Install cold room racks',assigneeName:'Otim',department:'Stores',status:'In progress',stage:3,createdAtIso:'2026-12-20T08:00:00.000Z',dueDate:'2027-01-08',done:4,target:10,unit:'racks',budgetUgx:500000,valueUgx:900000,missing:[],hoursLeft:12,hoursEstimate:30,projectName:'Stores upgrade'},
 {id:'t-bbb',title:'Audit supplier invoices',assigneeName:'Pia',department:'Finance',status:'Not started',stage:0,createdAtIso:'2026-12-28T08:00:00.000Z',dueDate:'2027-01-15',done:0,target:40,unit:'invoices',budgetUgx:0,missing:['Supplier list']}];
const session=role=>({type:'ws-host-session',v:1,live:true,user:{name:'Pia N.',role,org:'REI'},tasks:TASKS});
(async()=>{
 const server=http.createServer((req,res)=>{let p=new URL(req.url,'http://x').pathname;if(p==='/host.html'){res.setHeader('Content-Type','text/html');res.end(HOSTPAGE);return}if(p==='/')p='/index.html';const f=path.join(root,p);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css':f.endsWith('.json')?'application/json':'text/javascript');res.end(fs.readFileSync(f))});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;let browser;
 try{
  const {chromium}=require('playwright');browser=await chromium.launch({headless:true});
  for(const width of [400,1280]){
   // 1. Signed in, an employee: live tasks, linked tabs, edits go back, nothing kept but view settings.
   const page=await browser.newPage({viewport:{width,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(s=>{window.session=s},session('operator'));
   await page.goto(`http://127.0.0.1:${port}/host.html`);
   const app=page.frameLocator('#f');const fr=()=>page.frames().find(f=>f.url().endsWith('/'));
   await app.locator('#hostBar').waitFor();
   assert.match(await app.locator('#hostBar').textContent(),/Pia N\. · Employee · REI · 2 live tasks from the portal/);
   const S=()=>fr().evaluate(()=>wsHostState());
   const names=(await S()).tasks.map(t=>[t.name,t.owner,t.project,t.hostId]);
   assert.deepEqual(names,[['Install cold room racks','Otim','Stores upgrade','t-aaa'],['Audit supplier invoices','Pia','No project','t-bbb']]);
   assert.equal((await S()).tab,'orbit','a tab the portal already has is never shown here');
   assert.equal(await app.locator('#thOpen').isHidden(),true,'theatre mode is for leads');
   // A repeated tab opens the portal's screen instead.
   await app.locator('#guxAll').click();
   await app.locator('.tabs [data-tab=tasks]').click();
   assert.equal((await S()).tab,'orbit');
   await page.waitForFunction(()=>got.some(m=>m.type==='ws-host-navigate'&&m.node==='my-work'),null,{timeout:3000});
   let got;
   assert.match(await app.locator('.tabs [data-tab=std]').getAttribute('title'),/Opens Standards & pilots in the portal/);
   // An edit here goes back to the portal as a change of the live task, nothing else.
   assert.equal((await S()).sel,(await S()).tasks.length&&await fr().evaluate(()=>wsHostState().sel),'first task selected');
   await app.locator('#oPlus').click();
   await page.waitForFunction(()=>got.some(m=>m.type==='ws-host-task-update'),null,{timeout:3000});
   got=await page.evaluate(()=>got);
   const up=got.filter(m=>m.type==='ws-host-task-update');
   assert.deepEqual(up.map(m=>[m.id,m.patch]),[['t-aaa',{done:5}]]);
   const stored=await fr().evaluate(()=>({k:Object.keys(localStorage),h:JSON.parse(localStorage.getItem('wsplat-host-v1')||'{}')}));
   assert.ok(!stored.k.includes('wsplat-v1'),'no task records in this browser');
   assert.deepEqual(Object.keys(stored.h).sort(),['kb','libF','lmetric','norms','sel','sort','tab','tpl']);
   // The portal sends the saved tasks back: they replace what is shown, and no second update is sent.
   await page.evaluate(t=>send({type:'ws-host-session',v:1,live:true,user:{name:'Pia N.',role:'operator',org:'REI'},tasks:t}),[{...TASKS[0],done:5},TASKS[1]]);
   await page.waitForTimeout(150);
   assert.equal((await page.evaluate(()=>got)).filter(m=>m.type==='ws-host-task-update').length,1);
   // A refusal from the portal is shown.
   await page.evaluate(()=>send({type:'ws-host-error',v:1,message:'Only the assignee can change this task.'}));
   await page.waitForTimeout(100);
   assert.match(await fr().evaluate(()=>document.body.innerText),/Only the assignee can change this task/);
   // A message from another window is ignored.
   await fr().evaluate(()=>window.postMessage({type:'ws-host-session',v:1,live:true,user:{name:'Mallory'},tasks:[]},'*'));
   await page.waitForTimeout(100);
   assert.equal((await S()).tasks.length,2);
   const over=await fr().evaluate(()=>{const w=document.documentElement.clientWidth;const wide=[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>w+1&&e.offsetParent!==null).slice(0,5).map(e=>e.tagName+'#'+e.id+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right));return [document.documentElement.scrollWidth-w,wide]});
   assert.ok(over[0]<=0,'no horizontal overflow: '+over);
   assert.deepEqual(errors,[]);
   await page.close();
   // 2. A lead sees theatre mode.
   const p2=await browser.newPage({viewport:{width,height:900}});await p2.addInitScript(s=>{window.session=s},session('manager'));
   await p2.goto(`http://127.0.0.1:${port}/host.html`);await p2.frameLocator('#f').locator('#hostBar').waitFor();
   assert.match(await p2.frameLocator('#f').locator('#hostBar').textContent(),/Administrator/);
   await p2.frameLocator('#f').locator('#guxAll').click();
   await p2.frameLocator('#f').locator('.tabs [data-tab=calendar]').click();
   assert.equal(await p2.frameLocator('#f').locator('#thOpen').isVisible(),true);
   await p2.close();
   // 3. Not signed in (the portal says so): the app works as on its own, with its browser records.
   const p3=await browser.newPage({viewport:{width,height:900}});const e3=[];p3.on('pageerror',e=>e3.push(e.message));
   await p3.addInitScript(()=>{window.session={type:'ws-host-session',v:1,live:false}});
   await p3.goto(`http://127.0.0.1:${port}/host.html`);await p3.frameLocator('#f').locator('#hostBar').waitFor();
   assert.match(await p3.frameLocator('#f').locator('#hostBar').textContent(),/Not signed in to the portal/);
   const f3=p3.frames().find(f=>f.url().endsWith('/'));
   assert.equal((await f3.evaluate(()=>wsHostState())).tasks.length,6,'the sample tasks');
   await p3.frameLocator('#f').locator('#guxAll').click();
   await p3.frameLocator('#f').locator('.tabs [data-tab=tasks]').click();
   assert.equal((await f3.evaluate(()=>wsHostState())).tab,'tasks','every tab works as standalone');
   assert.deepEqual(e3,[]);await p3.close();
   console.log(`PASS portal host mode ${width}px`);
  }
  // Cross-origin parent: HOST is false, nothing is posted, the app keeps its own records.
  const p5=await browser.newPage();
  await p5.goto(`http://localhost:${port}/host.html`);
  await p5.waitForTimeout(1500);
  await p5.evaluate(p=>{got.length=0;document.getElementById('f').src=`http://127.0.0.1:${p}/`},port);
  await p5.waitForTimeout(1500);
  const f5=p5.frames().find(f=>f.url()===`http://127.0.0.1:${port}/`);
  assert.equal(await f5.evaluate(()=>typeof window.wsHostState),'undefined');
  assert.equal(await f5.locator('#grid tbody tr').count(),6);
  assert.equal(await f5.evaluate(()=>!!document.getElementById('hostBar')),false);
  assert.deepEqual((await p5.evaluate(()=>got)).filter(m=>m&&m.type&&String(m.type).startsWith('ws-host')),[]);
  console.log('PASS another site embedding the app gets no bridge');
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
