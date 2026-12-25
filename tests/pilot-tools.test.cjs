'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../calc-core.js');
const core=()=>import('../portal/pilot-core.mjs'),sample=()=>import('../portal/pilot-samples.mjs');
test('payroll uses shared job rubric, holds points where gross comparison is short, job score never changes pay',async()=>{
 const {payrollPreview}=await core(),job={revenue:200000,operationsCost:120000,hours:4,expectedQuantity:25,claimedQuantity:20,provenQuantity:18},benchmark={gainRatio:.6,throughput:6},entry={payMode:'hourly',approvedHours:4,approvedUnits:18,agreedRate:20000,marketRate:25000,difficulty:1.2,quality:1,cashPaid:60000}; const r=payrollPreview(C,job,benchmark,entry,2);a.equal(r.job.label,'0.83');a.equal(r.grossPayUGX,80000);a.equal(r.indicativePoints,null);a.equal(r.cashComparisonUGX,20000);a.equal(r.neverPayment,true);
 const z=payrollPreview(C,{...job,revenue:10000},benchmark,{...entry,cashPaid:80000},2);a.equal(z.job.score,null);a.equal(z.grossPayUGX,80000);a.equal(z.indicativePoints,80000);
 a.throws(()=>payrollPreview(C,job,benchmark,{...entry,payMode:'piece',approvedUnits:19},2),/proven/);
 a.throws(()=>payrollPreview(C,job,benchmark,{...entry,agreedRate:0},2),/positive rates/);
});
test('hotel and engineering staffing reproduce supplied forecast, distinguish peak shortage from aggregate hours',async()=>{
 const {staffing,staffingSamples}=await core(),h=staffing(staffingSamples.hotel),e=staffing(staffingSamples.engineering);
 a.equal(h.peakPeople,7);a.equal(h.shortage,1);a.ok(Math.abs(h.standardHours-32.8)<.1);a.equal(h.availableHours,48);a.equal(e.peakPeople,5);a.equal(e.shortage,0);a.ok(Math.abs(e.standardHours-312.6)<.1);
 a.equal(staffing({...staffingSamples.hotel,arrivals:0}).valid,false);
 a.throws(()=>staffing({...staffingSamples.hotel,cycle:0}),/range/);
});
test('PERT sample estimates and a resource collision are visible, missing/cyclic dependency fails closed',async()=>{
 const {projectPreview}=await core(),{projects}=await sample();a.ok(Math.abs(projectPreview(projects.hotel,5).finishHours-47)<.1);a.equal(projectPreview(projects.engineering,5).finishHours,61.5);
 const x=[{id:'a',name:'A',low:2,likely:2,high:2,people:2,after:[]},{id:'b',name:'B',low:2,likely:2,high:2,people:2,after:[]}];
 a.equal(projectPreview(x,2).capacityConflict,true);a.throws(()=>projectPreview([{...x[0],after:['z']}],2),/Missing dependency/);
 a.throws(()=>projectPreview([{...x[0],after:['b']},{...x[1],after:['a']}],2),/cycle/);
});
test('cycle priority blocks waiting work, shares five-day capacity, validates calendar',async()=>{
 const {cyclePriority}=await core(),t=[{id:'a',hours:30,impact:5,due:'2026-12-28'},{id:'b',hours:30,impact:1,due:'2026-12-29'},{id:'c',hours:1,impact:5,due:'2026-12-28',blocked:true}];const r=cyclePriority(t,'2026-12-25',8);
 a.equal(r.ready.length,2);a.equal(r.ready[0].id,'a');a.equal(r.blocked[0].id,'c');a.deepEqual(r.ready.map(x=>x.fitsFiveDays),[true,false]);a.throws(()=>cyclePriority(t,'2026-02-30',8),/Invalid date/);
});
test('guard rejects an unknown prerequisite and progressed task with unfinished prerequisite; engine unchanged',async()=>{
 const {guardedEngine}=await import('../guide-engine/guard.mjs'),raw=await import('../guide-engine/guideEngine.mjs'),{hotel}=await import('../guide-engine/samples.mjs'),E=guardedEngine(raw);
 const clone=()=>structuredClone(hotel);let t=clone();t[0].after='unloaded';a.match(E.plan(t).errors.join(' '),/unresolved prerequisite/);a.equal(E.whatIf(t,'t1').allowed,false);
 t=clone();t[1].step=1;a.match(E.plan(t).errors.join(' '),/progressed before prerequisite/);a.equal(E.plan(clone()).cost,147);
});
test('supplied reference ladder checkpoints are reproduced; endpoint is fitted, poles guarded, Laplacian telescopes',()=>{
 require('../ladder-core.js');const r=globalThis.StepLadder.build(),rows=new Map(r.rows.map(x=>[x.step,x]));a.equal(rows.size,101);
 for(const [k,xi,c] of [[5,.7056297751,1.3060591955],[12,1.3610668593,.5488526758],[16,1.3746590242,.5404233206],[50,1.4148898240,.5163848162],[105,1.3953396301,.5279000000]]){a.ok(Math.abs(rows.get(k).xi-xi)<1e-9);a.ok(Math.abs(rows.get(k).csch-c)<1e-9)}
 a.equal(rows.get(105).f1_circ,null);a.ok(Math.abs(r.rows.reduce((s,x)=>s+x.laplacian_DminusA,0))<1e-12);
});
