'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const load=async()=>({...await import('../integration/core.mjs'),...await import('../integration/scenarios.mjs')});
test('synthetic end-to-end: standards, prerequisites, rejected evidence, four gates, reviewed learning and tamper detection',async()=>{
 const {demoLedger,approveDemo,syntheticEvidence,replay,learningManifest,digest,attachGuide,baselinePlan}=await load();
 const d=await demoLedger('hotel');
 await a.rejects(d.send('openRun',{id:'run-1',workflowId:d.scenario.workflow.id,site:'DEMO',localDate:'2026-12-24'},'operator'),/not approved/);
 await a.rejects(d.send('approveRule',{id:d.scenario.rule.id,reviewRef:'x',reviewHash:await digest('x')},'admin'),/not authorized/);
 await approveDemo(d);
 const p=await attachGuide(d,baselinePlan,'baseline',await digest('model'),'baseline','reference');
 a.equal(p.score.validFeasible,true);a.equal(d.state.runs['run-1'].tasks.linen.gate,0);
 await a.rejects(d.send('startGate',{runId:'run-1',taskId:'clean'},'operator'),/Prerequisite/);
 await d.send('startGate',{runId:'run-1',taskId:'linen'},'operator');
 let ev=await syntheticEvidence(d,'linen');await a.rejects(d.send('submitGate',{runId:'run-1',taskId:'linen',evidence:{...ev,measure:{...ev.measure,elapsedMinutes:-1}}},'operator'),/Invalid elapsed/);
 await d.send('submitGate',{runId:'run-1',taskId:'linen',evidence:ev},'operator');
 let review={runId:'run-1',taskId:'linen',evidenceId:ev.id,decision:'reject',reason:'missing evidence',ruleChecks:[]};
 await a.rejects(d.send('reviewGate',review,'operator'),/not authorized/);
 await d.send('reviewGate',review,'reviewer');a.equal(d.state.runs['run-1'].tasks.linen.gate,0);
 for(let i=0;i<4;i++){await d.send('startGate',{runId:'run-1',taskId:'linen'},'operator');ev=await syntheticEvidence(d,'linen');await d.send('submitGate',{runId:'run-1',taskId:'linen',evidence:ev},'operator');await a.rejects(d.send('reviewGate',{runId:'run-1',taskId:'linen',evidenceId:ev.id,decision:'accept',reason:'review',ruleChecks:[]},'reviewer'),/require reviewer/);await d.send('reviewGate',{runId:'run-1',taskId:'linen',evidenceId:ev.id,decision:'accept',reason:'review',ruleChecks:ev.ruleChecks},'reviewer')}
 const m=learningManifest(d.state);a.equal(m.eligibility,'LAB_ONLY');a.equal(m.exactQLabels,0);a.equal(m.observations.length,5);a.equal(m.observations.filter(x=>x.decision==='rejected').length,1);a.equal((await replay(d.orgId,d.origin,d.events)).head,d.state.head);
 const changed=structuredClone(d.events);changed[0].payload.scope='tampered';await a.rejects(replay(d.orgId,d.origin,changed),/hash mismatch/);await a.rejects(replay('other',d.origin,d.events),/Tenant/);
 await d.send('retireRule',{id:d.scenario.rule.id,reason:'new edition'},'reviewer');a.equal(learningManifest(d.state).observations.length,0);await a.rejects(d.send('startGate',{runId:'run-1',taskId:'fault'},'operator'),/retired/);
});
test('template DAG rejects unknown prerequisites and cycles; Guide plan validation rejects fabricated cost and overlap',async()=>{
 const {demoLedger,approveDemo,compileBoard,baselinePlan,validatePlan}=await load();const d=await demoLedger('engineering');
 const bad=structuredClone(d.scenario.workflow);bad.id='bad';bad.tasks[0].after=['ghost'];await a.rejects(d.send('registerWorkflow',bad),/Unknown dependency/);
 bad.tasks[0].after=['drawing'];await a.rejects(d.send('registerWorkflow',bad),/cycle/);
 await approveDemo(d);const b=compileBoard(d.state,'run-1'),p=baselinePlan(b);a.equal(validatePlan(b,p).validFeasible,true);a.throws(()=>validatePlan(b,{...p,cost:p.cost-1}),/objective/);
 const wrong=structuredClone(p);wrong.rows[1].start=0;wrong.rows[1].end=b[0].gates[1].blocks;a.throws(()=>validatePlan(b,wrong),/order|overlap/);
});
test('intake rejects malformed dates/counts/units, duplicated and overlapping data; keeps missing and zero distinct',async()=>{
 const {demoLedger,approveDemo,generateImport,digest,learningManifest,summarizeImport}=await load();const d=await demoLedger('hotel');await approveDemo(d);const {origin,...p}=await generateImport(d,73,3);
 const fix=async(v)=>({...v,dataHash:await digest({rows:v.rows,coverage:v.coverage})});
 let b=structuredClone(p);b.rows[0].attempted=-1;await a.rejects(d.send('stageImport',await fix(b),'operator'),/Invalid attempted/);
 b=structuredClone(p);b.coverage[0].date='2026-02-30';await a.rejects(d.send('stageImport',await fix(b),'operator'),/Invalid local date/);
 b=structuredClone(p);b.rows[0].unit='wrong';await a.rejects(d.send('stageImport',await fix(b),'operator'),/unit mismatch/);
 b=structuredClone(p);b.rows.push(b.rows[0]);await a.rejects(d.send('stageImport',await fix(b),'operator'),/Duplicate observation/);
 b=structuredClone(p);b.rows[0].accepted=null;b.rows[0].timedUnits=null;b.rows[0].elapsedMinutes=null;b=await fix(b);
 await d.send('stageImport',b,'operator');a.equal(learningManifest(d.state).calibrations.length,0);await a.rejects(d.send('reviewImport',{id:p.id,dataHash:p.dataHash,decision:'approve',reason:'wrong hash'},'reviewer'),/hash-bound/);await a.rejects(d.send('reviewImport',{id:p.id,dataHash:b.dataHash,decision:'approve',reason:'self'},'operator'),/not authorized/);
 await d.send('reviewImport',{id:p.id,dataHash:b.dataHash,decision:'approve',reason:'reviewed'},'reviewer');
 const metrics=summarizeImport(d.state.imports[p.id]);a.equal(metrics.reduce((x,v)=>x+v.knownAttempts,0),b.rows.filter(x=>x.accepted!==null).reduce((x,r)=>x+r.attempted,0));a.equal(metrics.reduce((x,v)=>x+v.timedUnits,0),b.rows.reduce((x,r)=>x+(r.timedUnits??0),0));a.equal(metrics.reduce((x,v)=>x+v.missingDays,0),b.coverage.filter(x=>x.status==='missing').length);
 await a.rejects(d.send('stageImport',{...b,id:'other'},'operator'),/Duplicate import digest/);
});
test('server boundary: bearer membership, actor injection rejection, artifact hash binding, concurrent append conflict',async()=>{
 const {append,digest,scenario,generateImport,demoLedger}=await load();const {createService}=await import('../integration/server.mjs');const events=[],members={admin:{id:'00000000-0000-0000-0000-000000000001',role:'admin'},reviewer:{id:'00000000-0000-0000-0000-000000000002',role:'reviewer'},operator:{id:'00000000-0000-0000-0000-000000000003',role:'operator'},learner:{id:'00000000-0000-0000-0000-000000000004',role:'learner'}};let head='0'.repeat(64);const artifacts=new Map();
 const adapter={async authorize(org,token){if(org!=='tenant'||!members[token])throw Error('Membership required');return {actor:members[token],org:{id:'tenant',origin:'OBSERVED',head,seq:events.length}}},async getEvents(){return structuredClone(events)},async append(org,actor,expected,e){if(expected!==head)throw Error('Stale head');events.push(e);head=e.hash},async assertAssignees(){},async putArtifact(org,actor,ref,bytes){const hash=require('node:crypto').createHash('sha256').update(bytes).digest('hex');artifacts.set(actor.id+'/'+ref,{hash,bytes});return {ref,sha256:hash}},async getArtifact(org,actor,ref){const x=artifacts.get(actor.id+'/'+ref);if(!x)throw Error('Missing artifact');return x.bytes},async verifyArtifact(org,actor,ref,hash){const x=artifacts.get(actor.id+'/'+ref);if(x?.hash!==hash)throw Error('Evidence content hash mismatch');return x.bytes}};
 const server=createService(adapter);await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/api/integration/';
 async function req(token,route,body,org='tenant'){const res=await fetch(url+org+'/'+route,{method:body?'POST':'GET',headers:{...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});return [res.status,await res.json()]}
 try{
 a.equal((await req(null,'state'))[0],401);a.equal((await req('admin','state',null,'other'))[0],403);a.equal((await req('operator','learning'))[0],403);
 const rule=scenario('hotel').rule,c={id:'reg',type:'registerRule',payload:rule,expectedHead:head};
 a.equal((await req('operator','command',c))[0],400);a.equal((await req('admin','command',{...c,actor:members.admin}))[0],400);
 a.equal((await req('admin','command',c))[0],201);a.equal((await req('admin','command',c))[0],200);
 const review={id:'approve',type:'approveRule',expectedHead:head,payload:{id:rule.id,reviewRef:'r1',reviewHash:await digest('review')}};
 a.equal((await req('reviewer','command',review))[0],400);
 a.equal((await req('reviewer','artifact',{ref:'r1',base64:Buffer.from('review').toString('base64')}))[0],201);
 a.equal((await req('reviewer','command',review))[0],201);
 a.equal((await req('learner','command',review))[0],403);
 const wf=scenario('hotel').workflow;for(const task of wf.tasks){task.owner=members.operator.id;task.receiver=members.reviewer.id}
 a.equal((await req('admin','command',{id:'wf',type:'registerWorkflow',expectedHead:head,payload:wf}))[0],201);
 a.equal((await req('reviewer','command',{id:'wfa',type:'approveWorkflow',expectedHead:head,payload:{id:wf.id,reviewRef:'r1',reviewHash:review.payload.reviewHash}}))[0],201);
 const fixture=await generateImport(await demoLedger('hotel'),73,1),{origin,...intake}=fixture;
 // Simulated OBSERVED source for service boundary testing; this does not constitute real observations.
 const source={origin:'OBSERVED',rows:intake.rows,coverage:intake.coverage};
 const art=await req('operator','artifact',{ref:'source-1',base64:Buffer.from(JSON.stringify(source)).toString('base64')});a.equal(art[0],201);
 const route='artifact?owner='+members.operator.id+'&ref=source-1';
 a.equal((await req('learner',route))[0],403);
 a.equal((await req('reviewer',route))[1].sha256,art[1].sha256);
 a.equal((await req('operator',route))[0],200);
 const stolen='artifact?owner='+members.reviewer.id+'&ref=r1';
 a.equal((await req('operator',stolen))[0],403);
 const p={...intake,sourceRef:'source-1',sourceHash:art[1].sha256};
 const altered=structuredClone(p);altered.coverage[0].minutes+=1;altered.dataHash=await digest({rows:altered.rows,coverage:altered.coverage});
 a.equal((await req('operator','command',{id:'bad-import',type:'stageImport',expectedHead:head,payload:altered}))[0],400);
 a.equal((await req('operator','command',{id:'good-import',type:'stageImport',expectedHead:head,payload:p}))[0],201);
 a.equal((await req('admin','learning'))[1].calibrations.length,0);
 a.equal((await req('reviewer','command',{id:'import-review',type:'reviewImport',expectedHead:head,payload:{id:p.id,dataHash:p.dataHash,decision:'approve',reason:'test review'}}))[0],201);
 a.equal((await req('admin','learning'))[1].calibrations.length,1);
 const [status,manifest]=await req('admin','learning');a.equal(status,200);a.equal(manifest.origin,'OBSERVED');a.equal(manifest.observations.length,0);
 const expectedHead=head,cs=['a','b'].map(y=>({id:y,type:'registerRule',payload:{...rule,id:y},expectedHead}));const codes=await Promise.all(cs.map(c=>req('admin','command',c)));a.equal(codes.filter(x=>x[0]===201).length,1);a.equal(codes.filter(x=>x[0]===409).length,1);
 }finally{await new Promise(r=>server.close(r))}
});
