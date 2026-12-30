'use strict';
// Calendar view and the one clock: Kampala time, work calendar, deadlines, report card, coτ timed by delegation.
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
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+'px calendar overflow');
   if(process.env.SHOT){await page.locator('[data-pane=calendar]').screenshot({path:process.env.SHOT+'/cal-'+width+'.png'})}
   assert.deepEqual(errors,[]);console.log('PASS clock and calendar '+width+'px');await page.close();
  }
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
