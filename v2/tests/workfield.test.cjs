'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const W=require('../web/workfield.js'),{createStore}=require('../server/store.cjs');
const date=W.kampalaDay(),pwd='workfield-test-123456';
const task=(o={})=>({id:'a',name:'A',version:1,status:'In progress',missing:[],done:5,target:10,unit:'pieces',projectId:'p',teamId:'t',departmentId:'d',objectiveId:'goal',...o});
const measurement=(o={})=>({axis:'quality',version:1,day:date,metric:'Accepted tests',unit:'checks',plan:10,actual:8,direction:'higher',reference:'QA-1',...o});
test('eleven axes, no fabricated missing scores, bounded ratios and exact-zero guard',()=>{
 const x=W.vector(task());assert.equal(W.AXES.length,11);assert.equal(x.output.score,50);assert.equal(x.objective,null);assert.equal(x.process,null);assert.equal(x.quality,null);assert.equal(x.evidence,null);assert.equal(x.time,null);
 assert.equal(W.ratio(4,0),null);assert.equal(W.ratio(-1,10),null);assert.equal(W.ratio(25,10),100);assert.equal(W.ratio(0,10,'lower'),100);assert.equal(W.ratio(20,10,'lower'),50);
 assert.equal(W.vector(task({done:-1})).output,null);assert.equal(W.vector(task({missing:['source']})).risk.score,0);
});
test('time planned schedule dates with Kampala basis, not progress fabrication',()=>{
 const x=W.vector(task({start:'2026-01-01',due:'2026-01-11'}),'2026-01-06');
 assert.equal(x.time.score,100);assert.equal(W.vector(task({start:'2026-01-01',due:'2026-01-11',done:2}),'2026-01-06').time.score,40);
 assert.equal(W.vector(task({start:'2026-02-30',due:'2026-03-10'}),'2026-03-02').time,null);
});
test('manual comparisons require source reference, correct revision and no future date',()=>{
 assert.equal(W.vector(task({measurements:[measurement()]})).quality.score,80);
 assert.equal(W.vector(task({version:2,measurements:[measurement()]})).quality,null);
 assert.equal(W.vector(task({measurements:[measurement({reference:''})]})).quality,null);
 assert.equal(W.vector(task({measurements:[measurement({day:'2099-01-01'})]})).quality,null);
 assert.equal(W.vector(task({measurements:[measurement({axis:'output',actual:100})]})).output.score,50);
});
test('group rollup equal-task weights; distinct units and missing coverage; explicit scopes',()=>{
 const a=task(),b=task({id:'b',done:100,target:100,unit:'kg',teamId:'t2',departmentId:'d',measurements:[measurement()]}),c=task({id:'c',projectId:'p2',teamId:'t3',departmentId:'d2',objectiveId:'other'});
 for(const [scope,id,n] of [['task','a',1],['project','p',2],['team','t2',1],['department','d',2],['objective','goal',2],['org','',3],['department','absent',0]])assert.equal(W.fields([a,b,c],scope,id).length,n);
 const r=W.aggregate([a,b]);assert.equal(r.find(x=>x.key==='output').score,75);const q=r.find(x=>x.key==='quality');assert.deepEqual([q.score,q.known,q.total],[80,1,2]);assert.equal(r.find(x=>x.key==='capacity').score,null);
});
test('renderer escapes references and preserves incomplete radar without false polygon',()=>{
 const host={innerHTML:'',onchange:null};W.render(host,[task({name:'<script>bad</script>',measurements:[measurement({reference:'<img src=x onerror=1>'})]})],{scope:'task',id:'a'});
 assert.match(host.innerHTML,/11 dimensions/);assert.match(host.innerHTML,/Unavailable/);assert.match(host.innerHTML,/&lt;img src=x onerror=1&gt;/);assert.doesNotMatch(host.innerHTML,/<img|<script|wf-observed closed/);
});
function make(s,slug){
 const org=s.provision({slug,orgName:slug,name:'Owner',email:'owner@'+slug+'.test',password:pwd}),a=s.login({slug,email:'owner@'+slug+'.test',password:pwd}).user;
 const d=s.addDepartment(a,{name:'Operations'}),team=s.addTeam(a,{name:'Team A',purpose:'Task performance'}),p=s.addProject(a,{name:'Project A',objective:'Objective A',teamId:team.id}),t=s.addTask(a,{projectId:p.id,name:'A',goal:'Goal A',kind:'routine',unit:'items',target:10,due:date});
 return {org,a,d,team,p,t};
}
test('department links and comparison writes are isolated, audited, versioned, append only',()=>{
 const s=createStore(':memory:');try{
 const A=make(s,'alpha'),B=make(s,'beta');
 for(const action of [()=>s.assignDepartment(A.a,{teamId:B.team.id,departmentId:A.d.id}),()=>s.assignDepartment(A.a,{teamId:A.team.id,departmentId:B.d.id}),()=>s.recordField(A.a,B.t.id,measurement())])assert.throws(action,e=>e.status===404);
 s.assignDepartment(A.a,{teamId:A.team.id,departmentId:A.d.id});s.recordField(A.a,A.t.id,measurement());
 let view=s.overview(A.a);assert.deepEqual(view.departmentTeams.map(x=>({...x})),[{team_id:A.team.id,department_id:A.d.id}]);assert.equal(view.fieldMeasurements[0].actual,8);assert.equal(s.overview(B.a).fieldMeasurements.length,0);
 s.recordField(A.a,A.t.id,measurement({actual:9}));assert.equal(s.overview(A.a).fieldMeasurements[0].actual,9);
 assert.throws(()=>s.db.exec("UPDATE field_measurements SET actual=0"),/append only/);
 assert.throws(()=>s.recordField(A.a,A.t.id,measurement({day:'2099-01-01'})),e=>e.status===400);
 const invite=s.invite(A.a,{email:'viewer@alpha.test',name:'Viewer',role:'viewer'});s.accept({token:invite.token,password:pwd});const viewer=s.login({slug:'alpha',email:'viewer@alpha.test',password:pwd}).user;
 assert.throws(()=>s.recordField(viewer,A.t.id,measurement()),e=>e.status===403);assert.throws(()=>s.addDepartment(viewer,{name:'Wrong'}),e=>e.status===403);
 s.patchTask(A.a,A.t.id,{version:1,status:'In progress',stage:0,done:1,missing:[],reason:'New observation'});assert.equal(s.overview(A.a).fieldMeasurements.length,0);assert.throws(()=>s.recordField(A.a,A.t.id,measurement()),e=>e.status===409);
 assert.equal(s.details(A.a,A.t.id).task.done,1);assert.equal(s.overview(A.a).audit.valid,true);assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM field_measurements').get().n,2);
 }finally{s.close()}
});
test('HTTP exposes GUX assets and authenticates new mutation routes',async()=>{
 const {createApp}=require('../server/http.cjs'),app=createApp();try{
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+app.server.address().port;
 for(const f of ['framework-contract.js','workfield.js','gux.css','theme.js']){const r=await fetch(origin+'/v2/'+f);assert.equal(r.status,200);assert.match(r.headers.get('content-security-policy'),/script-src 'self'/)}
 const A=make(app.store,'httpfield');
 const login=await fetch(origin+'/api/v2/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({slug:'httpfield',email:'owner@httpfield.test',password:pwd})});
 const csrf=(await login.json()).csrf,cookie=login.headers.get('set-cookie').split(';')[0];
 const post=(route,data,withCsrf=true)=>fetch(origin+'/api/v2'+route,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie,...(withCsrf?{'X-CSRF-Token':csrf}:{})},body:JSON.stringify(data)});
 assert.equal((await post('/department-teams',{teamId:A.team.id,departmentId:A.d.id},false)).status,403);
 assert.equal((await post('/department-teams',{teamId:A.team.id,departmentId:A.d.id})).status,201);
 assert.equal((await post('/tasks/'+A.t.id+'/field',measurement())).status,201);
 const workspace=await fetch(origin+'/api/v2/workspace',{headers:{Cookie:cookie}});assert.equal((await workspace.json()).fieldMeasurements.length,1);
 }finally{await new Promise(r=>app.server.close(r));app.store.close()}
});
