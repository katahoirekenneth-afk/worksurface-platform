'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createStore}=require('../server/store.cjs'),{createApp}=require('../server/http.cjs'),{createAssistant}=require('../server/assistant.cjs');
const D=require('../../dynamics-core.js');
const date=D.kampalaDay();
const PASSWORD='long-test-only-123';
const person=(slug='rei',email='owner@rei.test')=>({slug,orgName:slug.toUpperCase(),name:'Workspace Owner',email,password:PASSWORD});
const login=(s,slug='rei',email='owner@rei.test')=>s.login({slug,email,password:PASSWORD}).user;
function setup(s,who=person()){const org=s.provision(who),a=login(s,who.slug,who.email),team=s.addTeam(a,{name:'Engineering',purpose:'Deliver projects'}),p=s.addProject(a,{name:'Platform',objective:'Build a shared workspace',teamId:team.id}),t=s.addTask(a,{projectId:p.id,name:'Validate interface',goal:'Complete two verified review activities',kind:'routine',unit:'items',target:2,due:date});return {org,a,team,p,t}}
const event=(kind,over={})=>({kind,source:'reported',day:date,from:0,to:0,minutes:null,quantity:null,reference:'log-ref',note:'',...over});
test('persistent SQLite state and sessions survive restart; private password not returned',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ws-v2-')),file=path.join(dir,'test.sqlite');let s;
  try{s=createStore(file);const {a,t}=setup(s),session=s.login({slug:'rei',email:a.email,password:PASSWORD});assert.equal(s.overview(a).tasks.length,1);assert.equal(session.user.password_hash,undefined);s.close();s=createStore(file);assert.equal(s.authenticate(session.key).id,a.id);assert.equal(s.details(a,t.id).task.name,t.name);assert.equal(s.overview(a).audit.valid,true);s.logout(session.key);assert.equal(s.authenticate(session.key),null)}finally{s?.close();fs.rmSync(dir,{recursive:true,force:true})}
});
test('tenant isolation and prepared parameters, including across references',()=>{
  const s=createStore(':memory:');try{
    const A=setup(s),B=setup(s,person('other','owner@other.test'));
    assert.equal(s.overview(A.a).tasks.length,1);
    for(const attempt of [()=>s.details(A.a,B.t.id),()=>s.analytics(A.a,B.t.id),()=>s.record(A.a,B.t.id,event('work')),()=>s.addProject(A.a,{name:'x',objective:'y',teamId:B.team.id}),()=>s.addTask(A.a,{projectId:B.p.id,name:'x',goal:'y',kind:'new',unit:'units',target:1,due:date}),()=>s.addEvidence(A.a,B.t.id,{title:'x',reference:'y'})])assert.throws(attempt,e=>e.status===404);
    assert.throws(()=>s.login({slug:'rei',email:"x'/**/OR/**/1=1--@x.test",password:PASSWORD}),e=>e.status===401);
    assert.equal(s.auditView(A.a).check.count,4);assert.equal(s.auditView(B.a).check.count,4)
  }finally{s.close()}
});
test('one-time setup, password hashing, invitation replay and viewer access',()=>{
  const s=createStore(':memory:');try{
    const {a,t}=setup(s);assert.throws(()=>s.provision(person('second'),{firstOnly:true}),e=>e.status===409);
    assert.notEqual(s.db.prepare('SELECT password_hash FROM users').get().password_hash,PASSWORD);
    const i=s.invite(a,{email:'reader@rei.test',name:'Reader',role:'viewer'});assert.equal(s.accept({token:i.token,password:PASSWORD}).slug,'rei');assert.throws(()=>s.accept({token:i.token,password:PASSWORD}),e=>e.status===400);
    const r=login(s,'rei','reader@rei.test');assert.equal(s.overview(r).tasks[0].id,t.id);
    for(const f of [()=>s.addTeam(r,{name:'No'}),()=>s.patchTask(r,t.id,{}),()=>s.record(r,t.id,event('work')),()=>s.invite(r,{name:'x',email:'x@x.test',role:'editor'}),()=>s.decide(r,t.id,{})])assert.throws(f,e=>e.status===403);
  }finally{s.close()}
});
test('owner can revoke member sessions and restore access without deleting history',()=>{
  const s=createStore(':memory:');try{
    const {a}=setup(s),i=s.invite(a,{name:'Editor',email:'editor@rei.test',role:'editor'});s.accept({token:i.token,password:PASSWORD});
    const session=s.login({slug:'rei',email:'editor@rei.test',password:PASSWORD});assert.ok(s.authenticate(session.key));
    assert.throws(()=>s.memberStatus(session.user,a.id,{active:false}),e=>e.status===403);
    assert.throws(()=>s.memberStatus(a,a.id,{active:false}),e=>e.status===403);
    s.memberStatus(a,session.user.id,{active:false});assert.equal(s.authenticate(session.key),null);
    assert.throws(()=>s.login({slug:'rei',email:'editor@rei.test',password:PASSWORD}),e=>e.status===401);
    s.memberStatus(a,session.user.id,{active:true});assert.equal(login(s,'rei','editor@rei.test').id,session.user.id);
    assert.equal(s.overview(a).audit.valid,true)
  }finally{s.close()}
});
test('optimistic concurrency and closure guard; no certificate side effects',()=>{
  const s=createStore(':memory:');try{
    const {a,t}=setup(s);
    const bad={version:t.version,status:'Done',stage:1,done:2,missing:[],reason:'Done early'};
    assert.throws(()=>s.patchTask(a,t.id,bad),e=>e.status===400);
    const done=s.patchTask(a,t.id,{...bad,stage:6,reason:'Human reported completion'});assert.equal(done.step,105);
    assert.throws(()=>s.patchTask(a,t.id,{...bad,stage:6}),e=>e.status===409);
    assert.throws(()=>s.decide(a,t.id,{version:done.version,decision:'ready-for-review',reason:'Review'}),e=>e.status===400);
    s.addEvidence(a,t.id,{title:'Review record',reference:'doc-1'});s.decide(a,t.id,{version:done.version,decision:'ready-for-review',reason:'Ready for independent review'});
    assert.equal(s.details(a,t.id).decisions.length,1);assert.equal(s.overview(a).audit.valid,true);
    assert.equal(s.db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name='certificates'").get().n,0)
  }finally{s.close()}
});
test('shared event store reuses dynamics engine with coverage and source isolation',()=>{
  const s=createStore(':memory:');try{
    const {a,t}=setup(s);
    s.record(a,t.id,event('handoff',{to:1,minutes:30}));s.record(a,t.id,event('output',{quantity:2}));s.record(a,t.id,event('work',{source:'simulation'}));
    assert.equal(s.analytics(a,t.id,{K:10}).gauges.P,null);
    s.record(a,t.id,event('coverage',{complete:true}));
    const an=s.analytics(a,t.id,{K:10});assert.equal(an.gauges.P,1);assert.equal(an.gauges.O,2);assert.equal(an.network.F[0][1],1);assert.equal(an.network.G[0][1][2],.5);
    assert.equal(s.analytics(a,t.id,{source:'simulation'}).network.total,1);
    assert.throws(()=>s.record(a,t.id,event('work')),e=>e.status===400);
    assert.equal(s.details(a,t.id).task.done,0)
  }finally{s.close()}
});
test('append only audit, chain consistency and rollback on corrupted prior record',()=>{
  const s=createStore(':memory:');try{
    const {a}=setup(s);assert.throws(()=>s.db.exec("UPDATE audit SET action='changed'"),/append only/);
    s.db.exec("DROP TRIGGER audit_no_update; UPDATE audit SET action='changed' WHERE seq=2");
    assert.equal(s.auditView(a).check.valid,false);const n=s.overview(a).teams.length;
    assert.throws(()=>s.addTeam(a,{name:'Will roll back'}),e=>e.status===409);assert.equal(s.overview(a).teams.length,n)
  }finally{s.close()}
});
test('assistant provider truth, explicit consent, minimum selected context, no task state mutation',async()=>{
  const s=createStore(':memory:');try{
    const {a,t}=setup(s);s.addEvidence(a,t.id,{title:'Sensitive',reference:'PRIVATE-REFERENCE',note:'PRIVATE-NOTE'});
    let requests=0,body;const ai=createAssistant(s,{apiKey:'test-key-not-real',model:'test-model',fetcher:async(url,opt)=>{requests++;body=JSON.parse(opt.body);assert.equal(url,'https://api.openai.com/v1/responses');return {ok:true,json:async()=>({status:'completed',model:'test-model',output:[{type:'reasoning'},{type:'message',role:'assistant',content:[{type:'output_text',text:'Review the record.'}]}]})}}});
    const local=await ai.ask(a,{taskId:t.id,question:'What is next?',mode:'local'});assert.equal(local.external,false);assert.equal(requests,0);assert.match(local.answer,/Step 4|Measure/);
    await assert.rejects(ai.ask(a,{taskId:t.id,question:'Next?',mode:'openai'}),e=>e.status===400);
    const external=await ai.ask(a,{taskId:t.id,question:'Next?',mode:'openai',consent:true});assert.equal(external.provider,'OpenAI');assert.equal(requests,1);assert.equal(body.store,false);assert.equal(body.tools,undefined);
    assert.doesNotMatch(body.input,/PRIVATE-REFERENCE|PRIVATE-NOTE|owner@rei.test|password/);assert.equal(s.details(a,t.id).task.version,1);
    const i=s.invite(a,{email:'editor@rei.test',name:'Editor',role:'editor'});s.accept({token:i.token,password:PASSWORD});const editor=login(s,'rei','editor@rei.test');
    await assert.rejects(ai.ask(editor,{taskId:t.id,question:'Next?',mode:'openai',consent:true}),e=>e.status===403);
    await assert.rejects(createAssistant(s).ask(a,{taskId:t.id,question:'Next?',mode:'openai',consent:true}),e=>e.status===503)
  }finally{s.close()}
});
test('HTTP authentication, origin, CSRF, cookies, cross-tenant ID and end-to-end API',async()=>{
  const app=createApp({setupToken:'x'.repeat(40)});const {server,store}=app;await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
  let cookie='',csrf='';
  async function req(p,method='GET',data,override={}){const headers={...(cookie?{cookie}:{}),...(method==='GET'?{}:{Origin:base,'Content-Type':'application/json','X-CSRF-Token':csrf}),...override};const r=await fetch(base+'/api/v2'+p,{method,headers,...(method==='GET'?{}:{body:JSON.stringify(data||{})})});return {r,data:await r.json()}}
  try{
    assert.equal((await req('/workspace')).r.status,401);
    assert.equal((await req('/setup','POST',{...person(),setupToken:'wrong'})).r.status,403);
    assert.equal((await req('/setup','POST',{...person(),setupToken:'x'.repeat(40)})).r.status,201);
    const l=await req('/login','POST',{slug:'rei',email:'owner@rei.test',password:PASSWORD});assert.equal(l.r.status,200);
    assert.match(l.r.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);cookie=l.r.headers.get('set-cookie').split(';')[0];csrf=l.data.csrf;
    assert.equal((await req('/teams','POST',{name:'Operations'},{Origin:'https://bad.example'})).r.status,403);
    assert.equal((await req('/teams','POST',{name:'Operations'},{'X-CSRF-Token':'wrong'})).r.status,403);
    const team=await req('/teams','POST',{name:'Operations'});assert.equal(team.r.status,201);
    const p=await req('/projects','POST',{name:'Operations',objective:'Review',teamId:team.data.id});assert.equal(p.r.status,201);
    const t=await req('/tasks','POST',{projectId:p.data.id,name:'Task',goal:'Output',kind:'routine',unit:'items',target:2,due:date});assert.equal(t.r.status,201);
    const B=setup(store,person('other','other@rei.test'));assert.equal((await req('/tasks/'+B.t.id)).r.status,404);
    const id=t.data.id;assert.equal((await req('/tasks/'+id+'/events','POST',event('work'))).r.status,201);
    assert.equal((await req('/tasks/'+id+'/events','POST',event('coverage',{complete:true}))).r.status,201);
    assert.equal((await req('/tasks/'+id+'/analytics','POST',{K:10})).data.gauges.P,1);
    assert.equal((await req('/assistant','POST',{taskId:id,question:'Next step?',mode:'local'})).data.provider,'Local deterministic rules');
    assert.equal((await req('/audit')).data.check.valid,true);
    const page=await fetch(base+'/v2/');assert.match(page.headers.get('content-security-policy'),/script-src 'self'/);
    assert.equal((await fetch(base+'/v2/server/schema.sql')).status,404);
    assert.equal((await req('/logout','POST',{})).r.status,200);assert.equal((await req('/workspace')).r.status,401)
  }finally{await new Promise(r=>server.close(r));store.close()}
});
test('operations state weekly records: owners only, append-only, corrections keep the original, tenants apart',()=>{
  const s=createStore(':memory:');try{
    const A=setup(s),B=setup(s,person('other','owner@other.test')),rec={type:'team',scope:'Engineering',week:'2026-12-28',arrived:20,queued:10,active:30,held:5,capacity:80,queueAllowed:80};
    const r=s.recordAxisWeek(A.a,rec);assert.equal(r.scope,'Engineering');
    assert.throws(()=>s.recordAxisWeek(A.a,rec),e=>e.status===409);
    assert.throws(()=>s.recordAxisWeek(A.a,{...rec,week:'2026-12-29'}),e=>e.status===400);
    assert.throws(()=>s.recordAxisWeek(A.a,{...rec,type:'individual'}),e=>e.status===400);
    assert.throws(()=>s.recordAxisWeek(A.a,{...rec,active:40,correctsId:r.id}),e=>e.status===400);
    const c=s.recordAxisWeek(A.a,{...rec,active:40,correctsId:r.id,reason:'Timesheet arrived late'});
    assert.deepEqual(s.axisWeeks(A.a).map(x=>[x.id,x.active]),[[c.id,40]]);assert.equal(s.axisWeeks(B.a).length,0);
    assert.throws(()=>s.db.exec(`UPDATE axis_weeks SET active=1 WHERE id='${r.id}'`),/append only/);
    assert.throws(()=>s.db.exec(`DELETE FROM axis_weeks`),/append only/);
    assert.ok(s.auditView(A.a).records.some(x=>x.action==='axis-week.corrected'))
  }finally{s.close()}
});
