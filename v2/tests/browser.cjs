'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createApp}=require('../server/http.cjs');
const password='Browser-test-pass-12345',token='test-setup-token-'.repeat(4);
const date=new Date(Date.now()+3*3600000).toISOString().slice(0,10);
async function run(width,browser){
  const app=createApp({setupToken:token});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+app.server.address().port+'/v2/';
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const form=(k)=>page.locator('form[data-form="'+k+'"]'), input=(f,n)=>f.locator('[name="'+n+'"]');
  const go=async i=>{await page.locator('.sector.s'+i).click();await page.locator('.sector.s'+i+'[aria-pressed=true]').waitFor()};
  const submit=async(k)=>{await form(k).locator('button[type=submit]').click();await page.waitForFunction(()=>document.querySelector('#message').textContent!=='Working…');};
  const fill=async(f,k,v)=>input(f,k).fill(v);
  try{
    await page.goto(url);await page.waitForFunction(()=>document.querySelector('#connection').textContent.includes('online'));
    await page.locator('[data-auth=setup]').click();const auth=page.locator('#authForm');
    for(const [k,v] of Object.entries({slug:'rei',orgName:'Rapid Engineering Institute',name:'Kenneth Test',email:'owner@rei.test',password,setupToken:token}))await fill(auth,k,v);
    await page.locator('#authSubmit').click();await page.waitForFunction(()=>document.querySelector('#authMessage').textContent.includes('Sign in'));
    await fill(auth,'email','owner@rei.test');await fill(auth,'password',password);await page.locator('#authSubmit').click();await page.locator('#workspace').waitFor({state:'visible'});
    await page.locator('[data-gux-theme]').selectOption('light');assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
    assert.equal(await page.locator('.sector').count(),8);
    await fill(form('team'),'name','Engineering');await fill(form('team'),'purpose','Run projects');await submit('team');
    await page.waitForFunction(()=>document.querySelector('#detail').textContent.includes('Engineering'));
    await fill(form('department'),'name','Operations');await submit('department');
    await input(form('departmentTeam'),'teamId').selectOption({label:'Engineering'});await input(form('departmentTeam'),'departmentId').selectOption({label:'Operations'});await submit('departmentTeam');
    await fill(form('project'),'name','Platform v2');await fill(form('project'),'objective','Deliver reliable work');
    await input(form('project'),'teamId').selectOption({label:'Engineering'});await submit('project');
    await go(2);
    await fill(form('createTask'),'name','Validate workflow');await fill(form('createTask'),'goal','Complete two review items');await fill(form('createTask'),'target','2');await fill(form('createTask'),'due',date);await submit('createTask');
    await page.waitForFunction(()=>document.querySelector('#focusTitle').textContent==='Validate workflow');
    await go(1);await input(form('event'),'kind').selectOption('handoff');await input(form('event'),'from').selectOption('0');await input(form('event'),'to').selectOption('1');await fill(form('event'),'minutes','30');await fill(form('event'),'reference','log-1');await submit('event');
    await page.waitForFunction(()=>document.querySelector('#detail').textContent.includes('handoff · reported'));
    await input(form('event'),'kind').selectOption('output');await fill(form('event'),'quantity','2');await fill(form('event'),'reference','output-log');await submit('event');
    await input(form('event'),'kind').selectOption('coverage');await fill(form('event'),'reference','daily-summary');await input(form('event'),'complete').check();await submit('event');
    await fill(form('evidence'),'title','Review evidence');await fill(form('evidence'),'reference','evidence-log');await submit('evidence');
    await go(5);await fill(form('analytics'),'K','10');await submit('analytics');
    assert.match(await page.locator('#detail').textContent(),/1 \/ 11\.639/);
    assert.match(await page.locator('#detail').textContent(),/2 \/ 5\.379/);
    await page.locator('[name=tensor]').selectOption('G');assert.match(await page.locator('#tensorMatrix').textContent(),/0\.5/);
    await go(6);await submit('assistant');assert.match(await page.locator('.answer').textContent(),/Validate workflow/);assert.match(await page.locator('#detail').textContent(),/Local deterministic rules/);
    await go(4);
    await page.locator('#enterpriseWorkField .wf-chart').waitFor({state:'visible'});
    assert.match(await page.locator('#enterpriseWorkField').textContent(),/Unavailable/);
    await page.locator('#enterpriseWorkField [data-wf=scope]').selectOption('department');
    assert.match(await page.locator('#enterpriseWorkField [data-wf=id]').textContent(),/Operations/);
    await input(form('updateTask'),'status').selectOption('Done');await input(form('updateTask'),'stage').selectOption('6');await fill(form('updateTask'),'done','2');await fill(form('updateTask'),'reason','Completed review items');await submit('updateTask');
    await page.waitForFunction(()=>document.querySelector('#focusBasis').textContent.includes('105'));
    await fill(form('fieldMeasurement'),'metric','Accepted review checks');await fill(form('fieldMeasurement'),'unit','checks');
    await fill(form('fieldMeasurement'),'plan','10');await fill(form('fieldMeasurement'),'actual','8');await fill(form('fieldMeasurement'),'reference','quality-log');await submit('fieldMeasurement');
    assert.match(await page.locator('#enterpriseWorkField').textContent(),/80\.0%/);
    await page.locator('#enterpriseWorkField [data-wf=scope]').selectOption('task');
    assert.match(await page.locator('#enterpriseWorkField').textContent(),/quality-log/);
    await page.locator('[data-gux-theme]').selectOption('dark');
    await go(7);await input(form('decision'),'decision').selectOption('ready-for-review');await fill(form('decision'),'reason','Ready for independent review');await submit('decision');
    assert.match(await page.locator('#detail').textContent(),/Ready for independent review/);
    await page.locator('#auditButton').click();await page.waitForFunction(()=>document.querySelector('#auditResults').textContent.includes('Chain consistent'));
    for(let i=0;i<8;i++){await go(i);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+'px overflow in sector '+i)}
    await go(5);await fill(form('analytics'),'K','10');await submit('analytics');
    if(process.env.WS_SCREENSHOTS){fs.mkdirSync(process.env.WS_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.WS_SCREENSHOTS,'octohead-'+width+'.png'),fullPage:true})}
    await page.reload();await page.locator('#workspace').waitFor({state:'visible'});assert.equal(await page.locator('#focusTitle').textContent(),'Validate workflow');assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
    await page.locator('#logout').click();await page.locator('#auth').waitFor({state:'visible'});assert.equal(await page.locator('#detail').textContent(),'');
    assert.deepEqual(errors,[],width+'px errors');console.log('PASS '+width+'px: setup, projects, tasks, event coverage, analytics, assistant, decision, audit, eight sectors and reload');
  }finally{await context.close();await new Promise(r=>app.server.close(r));app.store.close()}
}
(async()=>{let browser;try{browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});for(const width of [1280,400])await run(width,browser)}finally{await browser?.close()}})().catch(e=>{console.error(e);process.exitCode=1});
