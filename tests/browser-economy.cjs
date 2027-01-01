'use strict';
// Economy view: bulletin feed, live operations headlines, construction and guest cost calculators, tasks from actions.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),WC=require('../calc-core.js'),RJ=require('../economy/rates.json'),ugx=n=>'UGX '+Math.round(+n||0).toLocaleString('en-GB'),
 R={diesel:RJ.rates.diesel.value,power:RJ.rates.power_commercial.value,water:RJ.rates.water.value,nssfPct:RJ.rates.nssf.value,vatPct:RJ.rates.vat.value,vatFrom:RJ.rates.vat_from.value,loanPct:RJ.rates.loan.value,usd:RJ.rates.usd.value},types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json'};
(async()=>{
 const server=http.createServer((req,res)=>{let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);
  if(!f.startsWith(root+path.sep)||/node_modules|\.git/.test(f)||!types[path.extname(f)]||!fs.existsSync(f)){res.writeHead(404);res.end();return}res.setHeader('Content-Type',types[path.extname(f)]);res.end(fs.readFileSync(f))});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
 try{
  const {chromium}=require('playwright');browser=await chromium.launch({headless:true});
  for(const width of [400,1280]){
   const page=await browser.newPage({viewport:{width,height:820}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
   // Tuesday 05/01/2027 11:00 in Kampala.
   await page.clock.install({time:new Date('2027-01-05T11:00:00+03:00')});
   await page.goto(base+'/index.html?view=economy',{waitUntil:'domcontentloaded'});
   await page.locator('#ecoHead').filter({hasText:'Fuel and food'}).waitFor();
   assert.match(await page.locator('#ecoMeta').textContent(),/issue 1 · 01\/01\/2027/);
   const live=await page.locator('#ecoLive').textContent();
   for(const k of ['Tasks','Construction','Hotel','Inflation: above target'])assert.ok(live.includes(k),'headline missing: '+k+' in '+live);
   assert.match(live,/not paying back, starting with “Warehouse layout redesign”/);
   const S=async()=>{await page.waitForTimeout(700);return page.evaluate(()=>JSON.parse(localStorage.getItem('wsplat-v1')))};
   assert.match(await page.locator('#ecoBOut').textContent(),/Planned spending by now: UGX [\d,]+, after 0\.4 of 66 working days/);
   await page.locator('[data-eco="job.contractPrice"]').fill('40000000');
   // Construction: the page shows what calc-core.js gives for the job.
   let st=await S();const e=WC.constructionEstimate(st.econ.job,R),b=await page.locator('#ecoBOut').textContent();
   assert.ok(b.includes(ugx(e.cost))&&b.includes(ugx(e.price))&&b.includes(e.statement),b);{const got=+b.match(/Planned spending by now: UGX ([\d,]+)/)[1].replace(/,/g,''),exp=WC.plannedSpend(e.cost,66,3/8);assert.ok(Math.abs(got-exp)/exp<0.002,got+' vs '+exp)}
   assert.match(await page.locator('#ecoBOut').textContent(),/Agreed contract: Not paying back\. UGX 40,000,000 against/);
   assert.match(await page.locator('#ecoLive').textContent(),/agreed contract is not paying back/);
   // Guest cost: a rate one shilling under break-even stops paying back.
   const be=WC.guestNightCost(st.econ.lodge,R).breakEvenRate;
   await page.locator('[data-eco="lodge.rate"]').fill(String(Math.ceil(be)));assert.match(await page.locator('#ecoGOut').textContent(),/Paying backyour rate/);
   await page.locator('[data-eco="lodge.rate"]').fill(String(Math.floor(be)-1));assert.match(await page.locator('#ecoGOut').textContent(),/Not paying backyour rate/);
   assert.match(await page.locator('#ecoGOut').textContent(),/Output is worth less than it costs/);
   // Bill of quantities: add a dollar line.
   await page.locator('#ecoAddLine').click();const last=page.locator('.eco-boq tbody tr').last();
   await last.locator('[aria-label=Item]').fill('Water pump');await last.locator('[aria-label=Quantity]').fill('1');await last.locator('[aria-label="Unit price"]').fill('1000');await last.locator('[aria-label=Currency]').selectOption('USD');
   st=await S();assert.equal(st.econ.job.lines.at(-1).cur,'USD');
   // Actions become tasks only after a person confirms.
   const n0=st.tasks.length;
   await page.locator('[data-eco-ask="0"]').click();assert.equal((await S()).tasks.length,n0);
   await page.locator('[data-eco-ok="0"]').click();st=await S();assert.equal(st.tasks.length,n0+1);
   assert.match(st.ledger.at(-1).text,/economic bulletin, issue 1 \(Engineering and building\).*Source: /);
   await page.locator('[data-eco-job]').click();await page.locator('[data-eco-job-ok]').click();
   st=await S();const j2=WC.constructionEstimate(st.econ.job,R),t={t:st.tasks.at(-1),cost:Math.round(j2.cost),price:Math.round(j2.price)};
   assert.equal(t.t.cost,t.cost);assert.equal(t.t.value,t.price);assert.equal(t.t.start,'2027-01-05');assert.ok(t.t.due>'2027-03-01',t.t.due);
   // Tenders: best match first, with its confirmation level, time left on the work calendar and a bid task on confirm.
   const first=page.locator('#ecoBidList article').first();assert.equal(await first.getAttribute('data-bid'),'uegcl-isimba-oe');
   assert.match(await first.textContent(),/Official · Consultancy services[\s\S]*Too little time to prepare · Closes 08\/01\/2027 at 11:00 Kampala time · (?:2\.9|3) working days left/);
   await page.locator('#bidPrep').fill('2');await page.locator('#bidPrep').press('Tab');
   assert.match(await first.textContent(),/Closes 08\/01\/2027 at 11:00 Kampala time · (?:2\.9|3) working days left[\s\S]*Matches: construction supervision and owner's engineer, feasibility, design and planning, your sector/);
   assert.equal(await page.locator('[data-bid="nwsc-nakivale"]').count(),0);
   await page.locator('[data-bid-skill="water"]').click();assert.equal(await page.locator('[data-bid="nwsc-nakivale"]').count(),1);
   assert.match(await page.locator('[data-bid="nwsc-nakivale"]').textContent(),/Lead: confirm first · Works[\s\S]*Closes 26\/02\/2027 Kampala time/);
   assert.match(await page.locator('#ecoLive').textContent(),/open tenders match your work[\s\S]*The next closes 05\/01\/2027/);
   await first.locator('[data-bid-ask]').click();await page.locator('[data-bid-ok]').click();
   st=await S();const bt=st.tasks.at(-1);assert.match(bt.name,/^Bid: Owner's engineer/);assert.equal(bt.due,'2027-01-08');assert.equal(bt.missing.length,4);
   assert.match(st.ledger.at(-1).text,/Sources: UEGCL bids and tenders https:\/\/uegcl\.com/);assert.match(await first.textContent(),/A bid task is on your task list/);
   // Reader choice: hotel puts the guest calculator first and is kept after reload.
   await page.locator('[data-tab=economy]').click();await page.locator('[data-eco-r=hotel]').click();
   assert.equal(await page.locator('#ecoCalcs > .card').first().getAttribute('id'),'ecoGuestCard');
   assert.match(await page.locator('#ecoYou').textContent(),/Room prices rose 9\.2%/);
   const ow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);assert.ok(ow<=0,'horizontal overflow '+ow+' at '+width);
   await page.screenshot({path:path.join(process.env.SHOTS||'/tmp','economy-'+width+'.png'),fullPage:false});
   await page.waitForTimeout(800);await page.reload({waitUntil:'domcontentloaded'});await page.locator('#ecoHead').filter({hasText:'Fuel'}).waitFor();
   st=await S();assert.equal([st.econ.reader,st.econ.job.contractPrice].join(),'hotel,40000000');
   // The minute tick refreshes the live headlines.
   const at0=await page.locator('#ecoAt').textContent();await page.clock.runFor(61000);assert.notEqual(await page.locator('#ecoAt').textContent(),at0);
   assert.deepEqual(errors,[],'page errors at '+width);await page.close();
  }
  // The full bulletin page loads from its registered route.
  const p=await browser.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(base+'/economy/index.html');await p.locator('#head').filter({hasText:'Fuel'}).waitFor();
  await p.goto(base+'/economy/index.html#costs');await p.locator('#cBody').waitFor({state:'visible'});assert.deepEqual(errs,[]);
  console.log('browser-economy: PASS');
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
