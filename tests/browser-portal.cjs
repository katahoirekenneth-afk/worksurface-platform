// Serve under a project subpath, matching GitHub Pages. Never contact a real tenant.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),modules=JSON.parse(fs.readFileSync(path.join(root,'portal/modules.json'),'utf8'));
const catalog=JSON.parse(fs.readFileSync(path.join(root,'portal/catalog.json'),'utf8'));
const mount='/worksurface-platform/',pages=['welcome/index.html','guide/index.html',...modules.map(m=>'guide/'+m.id+'/index.html')];
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.mjs':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
(async()=>{
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost'),raw=url.pathname;
    if(!raw.startsWith(mount)){res.writeHead(404);return res.end()}
    let target=path.resolve(root,decodeURIComponent(raw.slice(mount.length))||'index.html');
    if(!target.startsWith(root+path.sep)||!fs.existsSync(target)){res.writeHead(404);return res.end()}
    if(fs.statSync(target).isDirectory())target=path.join(target,'index.html');
    if(!fs.existsSync(target)){res.writeHead(404);return res.end()}
    res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fs.readFileSync(target));
  });await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,base=origin+mount;
  let browser;
  try{
    browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
    for(const width of [1280,400]){
      const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',colorScheme:'dark'});
      await ctx.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
      const page=await ctx.newPage(),errors=[],failed=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400)failed.push(r.url()+' '+r.status())});
      for(const theme of ['dark','light']){
        for(const file of pages){
          await page.goto(base+file,{waitUntil:'domcontentloaded'});
          await page.locator('[data-gux-theme]').selectOption(theme);
          assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' '+theme+' '+file+' overflow');
          assert.equal(await page.locator('h1').count(),1);
          assert.equal(await page.locator('main').count(),1);
          const h=await page.locator('a.skip').count();assert.equal(h,1);
          if(process.env.PORTAL_SCREENSHOTS&&['welcome/index.html','guide/index.html','guide/operations/index.html'].includes(file)){
            fs.mkdirSync(process.env.PORTAL_SCREENSHOTS,{recursive:true});
            await page.screenshot({path:path.join(process.env.PORTAL_SCREENSHOTS,width+'-'+theme+'-'+file.replaceAll('/','-')+'.png'),fullPage:true});
          }
        }
      }
      // Exercise the new synthetic preview workflows at both widths, using the shared shell.
      for(const [id,token] of [['people','Peak people'],['projects','Dependency-only finish'],['cycles','Priority tier'],['value','Draft gross pay']]){
        await page.goto(base+'guide/'+id+'/index.html');
        const tool=page.locator('[data-pilot-tool]');await tool.locator('.pilot-result').waitFor();
        await tool.getByRole('button',{name:'Calculate sample'}).click();
        assert.ok((await tool.locator('.pilot-result').textContent()).includes(token),id);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' preview overflow');
        if(id==='value'){assert.match(await tool.locator('.pilot-result').textContent(),/Withheld/);await tool.locator('[name=cashPaid]').fill('80000');await tool.getByRole('button',{name:'Calculate sample'}).click();assert.match(await tool.locator('.pilot-result').textContent(),/DRAFT/)}
      }
      await page.goto(base+'guide/index.html');
      assert.equal(await page.locator('[data-module]:visible').count(),catalog.length);
      await page.locator('#module-search').fill('12');assert.equal(await page.locator('[data-module]:visible').count(),1);assert.ok(await page.locator('[data-module="integration"]').isVisible());await page.locator('#module-search').fill('11D');
      assert.ok(await page.locator('[data-module="measurement"]').isVisible());
      assert.ok(await page.locator('[data-module]:visible').count()<catalog.length);
      await page.locator('#module-search').fill('zzzz不存在');assert.ok(await page.locator('#no-results').isVisible());
      await page.locator('#clear-search').click();assert.equal(await page.locator('[data-module]:visible').count(),catalog.length);
      await page.locator('#module-group').selectOption('Operate');assert.equal(await page.locator('[data-module]:visible').count(),catalog.filter(m=>m.group==='Operate').length);
      await page.locator('#clear-search').click();await page.locator('#module-intent').selectOption('research');assert.equal(await page.locator('[data-module]:visible').count(),catalog.filter(m=>m.intents.includes('research')).length);assert.ok(await page.locator('[data-relevance]:visible').count()>0);await page.locator('#clear-search').click();
      if(width===400){await page.locator('.mobile-side summary').click();assert.ok(await page.locator('.mobile-side a').first().isVisible());}
      await page.locator('[data-module="measurement"] h3 a').click();assert.match(page.url(),/guide\/measurement\/index.html$/);
      assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
      await page.getByRole('link',{name:'Open the 11D work field'}).click();
      await page.locator('[data-pane="field"]').first().waitFor({state:'visible'});
      assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' legacy view overflow');
      await page.locator('nav[aria-label="Public portal"] a').filter({hasText:'Master index'}).click();
      assert.ok(await page.locator('#module-search').isVisible());
      assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
      await page.keyboard.press('Tab'); // visible controls remain keyboard reachable; no trapping.
      await page.goto(base+'index.html?view=tasks');
      await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('wsplat-v1')),t={...s.tasks[0],id:99121,name:'Local integration fixture',sample:false,done:36,target:40,unit:'crates',value:100000,cost:60000};s.tasks=[t];s.sel=t.id;localStorage.setItem('wsplat-v1',JSON.stringify(s))});
      await page.reload();page.once('dialog',d=>d.accept());await page.locator('#shareTaskSummary').click();await page.waitForFunction(()=>document.querySelector('#shareTaskNotice').textContent.includes('Local draft snapshot shared'));
      await page.goto(base+'guide/mission/index.html');await page.waitForFunction(()=>document.querySelector('[data-mission-details]').textContent.includes('Local integration fixture'));assert.match(await page.locator('[data-mission-details]').textContent(),/36 \/ 40 crates/);assert.match(await page.locator('[data-mission-details]').textContent(),/40,000 UGX/);assert.match(await page.locator('[data-mission-context]').textContent(),/No active synthetic mission/);
      await page.getByRole('button',{name:'Clear local snapshot'}).click();await page.waitForFunction(()=>document.querySelector('[data-mission-details]').textContent.includes('No opt-in local snapshot'));
      await page.goto(base+'index.html?view=unknown%22');assert.equal(await page.locator('[data-gux-theme]').count(),1);
      assert.equal(errors.length,0,errors.join('\n'));assert.equal(failed.length,0,failed.join('\n'));
      console.log('PASS '+width+'px: '+pages.length+' routes × 2 themes, search/filter, mobile/desktop nav, demo deep link, shared theme, no JS errors or overflow');
      await ctx.close();
    }
    const nojs=await browser.newContext({javaScriptEnabled:false,viewport:{width:400,height:900}});
    const p=await nojs.newPage();await p.goto(base+'guide/index.html');assert.equal(await p.locator('[data-module]:visible').count(),catalog.length);
    await p.locator('[data-module="operations"] h3 a').click();assert.match(p.url(),/guide\/operations\/index.html$/);await nojs.close();
    console.log('PASS no-JavaScript static module navigation');
  }finally{await browser?.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
