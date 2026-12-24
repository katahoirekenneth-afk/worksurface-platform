'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const catalog=require('../portal/catalog.json'),{rank}=require('../portal/catalog-core.js');
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
test('numbered catalog is permanent and exact page lookup overrides semantic ranking',()=>{
 a.equal(catalog.length,20);a.deepEqual(rank(catalog).map(x=>x.entry.id),catalog.map(x=>x.id));a.equal(rank(catalog,{query:'page 12'})[0].entry.id,'integration');a.equal(rank(catalog,{query:'12'}).length,1);
 a.equal(rank(catalog,{query:'11D'})[0].entry.id,'measurement');a.equal(rank(catalog,{query:'standards',intent:'review'})[0].entry.id,'standards');
 a.ok(rank(catalog,{intent:'research'}).every(x=>x.entry.intents.includes('research')));a.equal(rank(catalog,{query:'unmatchednotfound'}).length,0);
 a.deepEqual(rank(catalog,{query:'evidence'}).map(x=>x.rank),rank(catalog,{query:'evidence'}).map((_,i)=>i+1));a.equal(catalog[11].number,'12');
});
test('same-tab synthetic session restores exact chain, task, plan, review and calculated outputs; tampering fails closed',async()=>{
 const {demoLedger,approveDemo,syntheticEvidence,generateImport,attachGuide,baselinePlan}=await import('../integration/scenarios.mjs');
 const {digest}=await import('../integration/core.mjs');
 const {writeSession,readSession,projectSession,KEY,nextAction}=await import('../integration/session.mjs');
 const store=memory(),d=await demoLedger('hotel');await approveDemo(d);
 a.match(nextAction(d,'clean').label,/predecessor/);
 await attachGuide(d,baselinePlan,'baseline',await digest('baseline'),'artifact','baseline');
 a.equal(projectSession(d,'linen').plan.fresh,true);
 const initial=projectSession(d,'linen');a.equal(initial.reviewedMinutes,null);a.equal(initial.acceptedOutput,null);
 for(let n=0;n<4;n++){await d.send('startGate',{runId:'run-1',taskId:'linen'},'operator');const ev=await syntheticEvidence(d,'linen');await d.send('submitGate',{runId:'run-1',taskId:'linen',evidence:ev},'operator');await d.send('reviewGate',{runId:'run-1',taskId:'linen',evidenceId:ev.id,decision:'accept',reason:'review',ruleChecks:ev.ruleChecks},'reviewer')}
 const {origin,...payload}=await generateImport(d,73,3);await d.send('stageImport',payload,'operator');a.equal(projectSession(d,'linen').reviewedImports,0);await d.send('reviewImport',{id:payload.id,dataHash:payload.dataHash,decision:'approve',reason:'test'},'reviewer');
 writeSession(store,d,'hotel','linen');const restored=await readSession(store);a.equal(restored.taskId,'linen');a.equal(restored.ledger.state.head,d.state.head);
 const p=projectSession(restored.ledger,restored.taskId);a.equal(p.complete,1);a.equal(p.acceptedGates,4);a.equal(p.acceptedOutput,1);a.equal(p.unit,'linen_set');a.equal(p.varianceMinutes,0);a.equal(p.reviewedMinutes,p.plannedMinutes);a.equal(p.evidence.length,4);a.equal(p.learningCount,4);a.equal(p.calibrationCount,1);a.equal(p.plan.fresh,false);
 await restored.ledger.send('startGate',{runId:'run-1',taskId:'fault'},'operator');a.equal(restored.ledger.state.seq,d.state.seq+1);
 const bad=JSON.parse(store.getItem(KEY));bad.events[2].payload.reviewHash='0'.repeat(64);store.setItem(KEY,JSON.stringify(bad));await a.rejects(readSession(store),/hash mismatch/);
});
test('legacy draft snapshot is explicit, minimal, and never enters synthetic learning',async()=>{
 const {writeLegacy,readLegacy,readSession}=await import('../integration/session.mjs');const s=memory();writeLegacy(s,{taskId:'77',title:'Local example',unit:'room',status:'In progress',step:12,target:5,done:2,cost:30,gainEstimate:50,netEstimate:20,owner:'not copied',secret:'not copied'});
 const draft=readLegacy(s);a.equal(draft.origin,'LOCAL_DRAFT');a.equal(draft.netEstimate,20);a.equal(draft.owner,undefined);a.equal(draft.secret,undefined);a.equal(await readSession(s),null);
});
