'use strict';
// Calendar view and the one clock: Kampala time, work calendar, deadlines, report card, coτ timed by delegation.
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
   // Wednesday 30/12/2026 10:00 in Kampala. The page's one clock reads this.
   await page.clock.install({time:new Date('2026-12-30T10:00:00+03:00')});
   await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
   await page.clock.runFor(1100);
   assert.match(await page.locator('#clkChip').textContent(),/30\/12 10:00 · 6 h of work left/);
   await page.locator('#guxAll').click();await page.locator('[data-tab=calendar]').click();
   assert.match(await page.locator('#ckDate').textContent(),/Wednesday, 30\/12\/2026/);
   assert.match(await page.locator('#ckWork').textContent(),/Working hours: 6 h left today/);
   assert.match(await page.locator('#ckMonthH').textContent(),/December 2026/);
   assert.match(await page.locator('[data-ckd="2026-12-25"]').getAttribute('aria-label'),/Christmas Day/);
   assert.match(await page.locator('#ckHol').textContent(),/Good Friday/);
   // Deadlines: Cold room stock count starts 6 days ago and is due in 2 (sample data is relative to today).
   const row=page.locator('#ckTab tr',{hasText:'Cold room stock count'});
   assert.match(await row.locator('[data-ck-count]').textContent(),/2 d · 2 work d/);
   assert.match(await row.textContent(),/6 d · 3 work d/);
   assert.match(await row.locator('[data-ck-deadline]').textContent(),/On track|Will be late|Set the work/);
   // Report card: Unsafe first when present; never an angle or a score.
   await row.locator('[data-cksel]').click();
   assert.match(await page.locator('#rcH').textContent(),/Cold room stock count/);
   const rc=await page.locator('#rcBody').textContent();
   assert.match(rc,/As of Wed, 30\/12\/2026 10:00 Kampala/);assert.match(rc,/Time since start6 days, 3 work days/);
   assert.match(rc,/coτ/);assert.match(rc,/Project:/);assert.doesNotMatch(rc,/°|score/i);
   // People on this project: per owner, hours planned, done and left, days since their first project task, finish and deadline.
   const ppl=await page.locator('[data-rc-person]').evaluateAll(r=>r.map(x=>[x.getAttribute('data-rc-person'),[...x.children].map(c=>c.textContent)]));
   assert.deepEqual(ppl.map(r=>r[0]),['Facilities','Stores lead','']);
   const sl=ppl[1][1];
   assert.deepEqual([sl[1],sl[6],sl[8]],['1 (1)','6 (3)','01/01/2027']);
   assert.match(sl[7],/Wed, 30\/12\/2026 14:1\d/,'3 h 11 m of standard work from 10:00: 3 h before the break, the rest after 14:00');
   assert.match(sl[9],/to spare/);
   assert.match(ppl[2][1][7],/ · last: Facilities$/,'the project finishes when its last owner does');
   assert.match(await page.locator('#rcBody').textContent(),/People on this project/);
   // Work calendar: add Saturday, then a holiday; every countdown follows.
   await page.locator('[data-ckday-w="6"]').check();
   assert.match(await page.locator('#ckCalNote').textContent(),/8 working hours a day, 48 a week/);
   await page.locator('#ckXDay').fill('2026-12-31');await page.locator('#ckXName').fill('Company closure');await page.locator('#ckXAdd').click();
   assert.match(await page.locator('#ckXList').textContent(),/31\/12\/2026 · Company closure/);
   assert.match(await row.locator('[data-ck-count]').textContent(),/2 d · 1 work d/,'Saturday counts, the closure does not');
   await page.locator('#ckStart').fill('17:30');await page.locator('#ckStart').dispatchEvent('change');
   assert.match(await page.locator('#ckCalNote').textContent(),/Not saved/);
   // Delegation: a new owner restarts the coτ wait from that moment, on the same clock.
   await page.locator('[data-tab=measure]').click();
   await page.locator('[data-tw=allowed]').fill('4');await page.locator('[data-tw=allowed]').dispatchEvent('change');
   await page.locator('[data-tw=since]').fill('');await page.locator('[data-tw=since]').dispatchEvent('change');
   const before=await page.locator('#twSince').textContent();assert.doesNotMatch(before,/delegated/);
   await page.locator('[data-tab=tasks]').click();
   const owner=page.locator('#grid tr:has([data-k=name][value="Cold room stock count"]) [data-k=owner]');
   await owner.fill('Night shift lead');await owner.dispatchEvent('change');
   await page.clock.fastForward(2*3600e3);
   await page.locator('[data-tab=measure]').click();
   assert.match(await page.locator('#twSince').textContent(),/Waiting 2 h in hours, since Wed, 30\/12\/2026 10:00 \(delegated to a new owner\)/);
   assert.equal(await page.locator('[data-tw-op=co_tau_wait] [data-tw-statement]').textContent(),'On time');
   await page.clock.fastForward(3*3600e3);await page.locator('[data-tab=calendar]').click();await page.locator('[data-tab=measure]').click();
   assert.notEqual(await page.locator('[data-tw-op=co_tau_wait] [data-tw-statement]').textContent(),'On time','5 h against 4 h allowed');
   await page.locator('[data-tw=basis]').selectOption('work');
   assert.match(await page.locator('#twSince').textContent(),/Waiting 4 h in working hours/,'10:00–15:00 less the 13:00 break');
   // coρ hours from the work calendar.
   await page.locator('#coCalHrs').click();assert.equal(await page.locator('#coHrs').inputValue(),'8');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+'px horizontal overflow');
   await page.locator('[data-tab=calendar]').click();
   // Automatic messages: the delegation reply and the clock's reminders (in-app only).
   const am=await page.locator('#amLog').textContent();
   assert.match(am,/To Night shift lead: "Cold room stock count" is now yours, due 01\/01\/2027 17:00/);
   assert.match(am,/Deadline passed: "Rider dispatch reconciliation"/);
   assert.match(await page.locator('[data-am-msg]').first().textContent(),/30\/12\/2026/);
   // Schedule: the new owner's queue; week view shows the blocks; the Schedule layer hides them.
   assert.match(await page.locator('#scTab').textContent(),/Cold room stock countNight shift lead/);
   assert.match(await page.locator('#scOwners').textContent(),/Night shift lead: 1 task queued/);
   await page.locator('[data-ckv=week]').click();
   assert.equal(await page.locator('[data-ckday]').count(),7);assert.match(await page.locator('#ckMonthH').textContent(),/Week 28\/12\/2026 – 03\/01\/2027/);
   assert.match(await page.locator('[data-ckday="2026-12-31"]').textContent(),/Company closure/);
   assert.ok(await page.locator('[data-ck-block]').count()>0);assert.match(await page.locator('[data-ckday="2027-01-02"]').textContent(),/Cold room stock count · Night shift lead/);
   await page.locator('[data-ckl=sched]').uncheck();assert.equal(await page.locator('[data-ck-block]').count(),0);await page.locator('[data-ckl=sched]').check();
   await page.locator('[data-ckv=day]').click();assert.equal(await page.locator('[data-ckday]').count(),1);await page.locator('[data-ckv=month]').click();
   // Period summary by owner role, then by project.
   assert.match(await page.locator('#psHead').textContent(),/Work week 28\/12\/2026 – 03\/01\/2027/);
   assert.match(await page.locator('[data-ps-row="Night shift lead"] [data-ps-rho]').textContent(),/Healthy|Not worth it|Not enough data|Over|Under|Idle/);
   await page.locator('#psBy').selectOption('project');assert.ok(await page.locator('[data-ps-row="Stores upgrade"]').count()===1);
   await page.locator('#psKind').selectOption('month');assert.match(await page.locator('#psHead').textContent(),/Work month 01\/12\/2026 – 31\/12\/2026/);
   // Status checks and the delivery review.
   assert.match(await page.locator('[data-vs=overdue]').first().textContent(),/Rider dispatch reconciliation: Past its deadline and not done/);
   const dr=page.locator('[data-rv]').first();await dr.selectOption('Accepted');
   assert.equal(await page.locator('[data-rv]').first().inputValue(),'Accepted');assert.match(await page.locator('[data-dr]').first().textContent(),/Time not recorded|On time|Late by/);
   // Theatre mode for leads: open, group by owner role, close with Esc.
   await page.locator('#thOpen').click();assert.equal(await page.locator('#theatre').isVisible(),true);
   assert.ok(await page.locator('[data-th-tile]').count()>0);
   await page.locator('#thBy').selectOption('owner');assert.equal(await page.locator('[data-th-tile="Night shift lead"]').count(),1);
   const th=await page.locator('#theatre').textContent();assert.match(th,/Work week 28\/12\/2026 – 03\/01\/2027/);assert.doesNotMatch(th,/°|score|rank/i);
   assert.ok(await page.evaluate(()=>{const e=document.getElementById('theatre');return e.scrollWidth<=e.clientWidth+1}),width+'px theatre overflow');
   if(process.env.SHOT)await page.screenshot({path:process.env.SHOT+'/theatre-'+width+'.png'});
   await page.keyboard.press('Escape');assert.equal(await page.locator('#theatre').isVisible(),false);
   // End of the work day: one summary message.
   await page.clock.fastForward(2.5*3600e3);await page.clock.runFor(1100);
   assert.match(await page.locator('#amLog').textContent(),/Work day summary 30\/12\/2026: /);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+'px calendar overflow');
   if(process.env.SHOT){await page.locator('[data-pane=calendar]').screenshot({path:process.env.SHOT+'/cal-'+width+'.png'})}
   assert.deepEqual(errors,[]);console.log('PASS clock and calendar '+width+'px');await page.close();
  }
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
