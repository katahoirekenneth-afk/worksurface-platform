'use strict';
// Shared calculation module: worked examples from the Work value & payroll SDD (section 10) and the Guide SDD v0.3.
const test=require('node:test'),a=require('node:assert/strict'),C=require('../calc-core.js');
const close=(x,y,e=1e-9)=>a.ok(Math.abs(x-y)<e,`${x} is not ${y}`);
const job={expectedQuantity:25,claimedQuantity:20,provenQuantity:18,hours:4,revenue:200000,operationsCost:120000},bench={gainRatio:0.6,throughput:6};
const entry={payMode:'hourly',approvedHours:40,approvedUnits:0,agreedRate:20000,marketRate:20000,difficulty:1.2,quality:1,cashPaid:300000};

test('section 3.1 example: score 0.83, gain ratio 0.67, throughput 5, unit cost 6,000, evidence gap 10%, estimate gap 20%',()=>{
 const r=C.scoreJob(job,bench);
 a.equal(r.netGain,80000);a.equal(r.gainRatio.toFixed(2),'0.67');a.equal(r.throughput,5);a.equal(r.unitCost,6000);
 close(r.evidenceGap,0.1);close(r.estimateGap,0.2);a.equal(r.label,'0.83');close(r.score,0.8333333333,1e-9);
});
test('revenue below cost: "No profit" and no combined score',()=>{
 const r=C.scoreJob({...job,revenue:100000},bench);a.equal(r.score,null);a.equal(r.label,'No profit');a.equal(r.parityGap,null);
 a.equal(C.scoreJob({...job,revenue:120000},bench).label,'No profit');
});
test('proven above claimed, or hours empty or zero, is an error',()=>{
 a.throws(()=>C.scoreJob({...job,provenQuantity:21},bench),/Proven quantity cannot exceed claimed/);
 a.throws(()=>C.scoreJob({...job,hours:0},bench),/Hours must be above 0/);
 a.throws(()=>C.scoreJob({...job,hours:undefined},bench),/Hours/);
 a.throws(()=>C.scoreJob({...job,hours:'4'},bench),/Hours/);
 a.throws(()=>C.calculatePay({...entry,approvedHours:0},2),/Approved hours must be above 0/);
});
test('40 h × 20,000 × 1.2 × 1.0 with 300,000 paid: WVU 960,000, 1,320,000 points at 2×, wage review',()=>{
 const r=C.calculatePay(entry,2);a.equal(r.grossPay,800000);a.equal(r.workValue,960000);a.equal(r.equityPoints,1320000);a.equal(r.needsWageReview,true);
 const paid=C.calculatePay({...entry,cashPaid:960000},2);a.equal(paid.equityPoints,0);a.equal(paid.needsWageReview,false);
});
test('pay rules: piece rate, quality above 1, risk below 1, unknown pay mode',()=>{
 a.equal(C.calculatePay({...entry,payMode:'piece',approvedUnits:50,agreedRate:5000},1).grossPay,250000);
 a.throws(()=>C.calculatePay({...entry,quality:1.1},2),/Quality cannot exceed 1/);
 a.throws(()=>C.calculatePay(entry,0.5),/Risk multiplier/);
 a.throws(()=>C.calculatePay({...entry,payMode:'daily'},2),/hourly or piece/);
});
test('equity share is points over everyone\'s points',()=>{
 const s=C.equityShares({A:1320000,B:440000});close(s.A,0.75);close(s.B,0.25);a.deepEqual(C.equityShares({A:0}),{A:0});
});
test('task meter: progress cap, earned value, net so far and pace match the app',()=>{
 const t={target:10,done:5,value:1000000,cost:300000,start:'2026-12-01',due:'2026-12-31',status:'Doing'};
 const r=C.taskProgress(t,'2026-12-16');close(r.progress,0.5);close(r.elapsed,0.5);a.equal(r.pace,'On track');a.equal(r.earnedValue,500000);a.equal(r.netSoFar,200000);a.equal(r.net,700000);
 const over=C.taskProgress({...t,done:20},'2026-12-16');a.equal(over.progress,1.5);a.equal(over.earnedValue,1000000);a.equal(over.pace,'Ahead');
 a.equal(C.taskProgress({...t,done:1},'2026-12-16').pace,'Behind');a.equal(C.taskProgress(t,'2027-01-02').overdue,true);
 a.equal(C.taskProgress(t,'2026-11-20').pace,'Not due to start');a.equal(C.taskProgress({...t,start:'',due:''},'2026-12-16').pace,'No dates');
 a.throws(()=>C.taskProgress(t,'16/12/2026'),/YYYY-MM-DD/);
});
test('handoff: α = gain − cost − loss, P = α per hour',()=>{
 a.deepEqual(C.handoff({gain:500000,cost:200000,loss:50000,hours:5}),{alpha:250000,perHour:50000});
 a.throws(()=>C.handoff({gain:1,cost:1,hours:0}),/Hours/);
});
test('hotel plan through Guide engine v0.3: cost 147, rule 149, bound 147, proven',async()=>{
 const E=await import('../guide-engine/guideEngine.mjs'),{hotel}=await import('../guide-engine/samples.mjs');
 const s=C.planSummary(E.plan(hotel));a.equal(s.cost,147);a.equal(s.ruleCost,149);a.equal(s.atLeast,147);a.equal(s.proven,true);a.equal(s.finish,14);
 close(s.savingVsRule,2/149);a.equal(s.maxImprovement,0);
});
test('plan summary rejects impossible results',()=>{
 const ok={cost:147,ruleCost:149,atLeast:140,proven:false,finish:14};
 a.throws(()=>C.planSummary({...ok,atLeast:150}),/bound is above/);
 a.throws(()=>C.planSummary({...ok,proven:true}),/proven/);
 a.throws(()=>C.planSummary({...ok,cost:150}),/worse than the priority rule/);
 a.throws(()=>C.planSummary({errors:['loop']}),/No plan: loop/);
});
test('pricing: skill factor, learning curve, principal, WVU in skill-1 hours, cost stack',()=>{
 const f=C.skillFactor(20,1);close(f.c,1.17);close(f.sup,0.1);a.deepEqual(C.skillFactor(0,0),{c:1,sup:0});
 close(C.learningExponent(80),Math.log2(0.8));a.equal(C.learningExponent(30),-1);a.equal(C.learningExponent(undefined),0);
 a.equal(C.learningHours(1,0,10),10);close(C.learningHours(2,-1,3),2*(1+1/2+1/3));a.equal(C.learningHours(1,0,2.5),2.5);a.equal(C.learningHours(5,0,-3),0);
 const P=C.principal(10,3000,1.17,0.9);close(P,31590);close(C.workValueUnits(P,3000,0.9),11.7);a.equal(C.workValueUnits(P,0,1),0);
 const s=C.priceStack(100000,0.1,{soc:10,oh:15,ct:10,fxs:20,fee:2,vol:8,mg:20});
 close(s.soc,10000);close(s.supC,10000);close(s.oh,15000);close(s.cost,135000);close(s.fxb,2700);close(s.ctg,13500);close(s.budget,151200);close(s.mg,30240);close(s.price,181440);
 a.equal(C.priceStack(5000,0).price,5000);
});
