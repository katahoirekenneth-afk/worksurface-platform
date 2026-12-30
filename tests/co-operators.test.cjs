'use strict';
// Co-series operators SDD (30/12/2026): worked examples, exact limits, invalid input, and the registered names.
const test=require('node:test'),a=require('node:assert/strict'),C=require('../calc-core.js'),F=require('../framework-contract.js');
const S=(k,m,al)=>C.operatorStatement(k,m,al);
const deg=(k,m,al,want)=>a.equal(S(k,m,al).theta.toFixed(1),want);

test('coπ: studied at 25 min and 90% with 9% allowance gives H = 24.5 min; 28 min this week is Slower than standard at 48.8°',()=>{
 const H=C.standardMinutes(25,90,9);a.equal(H.toFixed(1),'24.5');
 a.equal(S('co_pi_cycle',28,H).statement,'Slower than standard');deg('co_pi_cycle',28,H,'48.8');
 a.equal(S('co_pi_cycle',24,H).statement,'On standard');
});
test('coλ: 9 handoffs a day against 12 is Flow too slow at 36.9°',()=>{a.equal(S('co_lambda_flow',9,12).statement,'Flow too slow');deg('co_lambda_flow',9,12,'36.9');a.equal(S('co_lambda_flow',12,12).statement,'Flowing')});
test('coσ: s = 2.2 min within 18–34 min gives x = 0.825, Steady at 39.5°',()=>{a.equal(S('co_sigma_spread',6*2.2,34-18).statement,'Steady');deg('co_sigma_spread',6*2.2,16,'39.5')});
test('coτ: 30 hours open against 24 allowed is Waiting too long at 51.3°',()=>{a.equal(S('co_tau_wait',30,24).statement,'Waiting too long');deg('co_tau_wait',30,24,'51.3')});
test('coρ: 48 rooms at 24.5 min need 19.6 h; 3 staff × 7.5 h is Not worth it (41.1°), 4 staff is Healthy (33.2°)',()=>{
 const need=48*24.5/60;a.equal(need.toFixed(1),'19.6');
 a.equal(S('co_rho_load',need,3*7.5).statement,'Not worth it');deg('co_rho_load',need,22.5,'41.1');
 a.equal(S('co_rho_load',need,4*7.5).statement,'Healthy');deg('co_rho_load',need,30,'33.2');
 a.equal((Math.tan(40*Math.PI/180)*100).toFixed(0),'84');   // 40° is 84% of capacity
});
test('coϒ: UGX 4,800,000 output for 3,600,000 cost is Paying back at 53.1°; below cost is Not paying back',()=>{
 a.equal(S('co_upsilon_return',4800000,3600000).statement,'Paying back');deg('co_upsilon_return',4800000,3600000,'53.1');
 a.equal(S('co_upsilon_return',3000000,3600000).statement,'Not paying back');
});
test('lifting: a 50 kg bag against the 23 kg constant is Unsafe at 65.3°',()=>{a.equal(S('lifting_check',50,23).statement,'Unsafe');deg('lifting_check',50,23,'65.3');a.equal(S('lifting_check',23,23).statement,'Within limit')});
test('exact limits: 45° passes for max and min operators; coρ passes at exactly 40°',()=>{
 for(const k of ['co_pi_cycle','co_sigma_spread','co_tau_wait','lifting_check'])a.equal(S(k,10,10).statement,C.OPERATORS[k].ok);
 for(const k of ['co_lambda_flow','co_upsilon_return'])a.equal(S(k,10,10).statement,C.OPERATORS[k].ok);
 a.equal(S('co_rho_load',Math.tan(40*Math.PI/180),1).statement,'Healthy');
 a.equal(S('co_rho_load',Math.tan(40.01*Math.PI/180),1).statement,'Not worth it');
});
test('angle stays below 90° for huge ratios; zero measured is 0°',()=>{a.ok(S('co_tau_wait',1e12,1).theta<90);a.equal(S('co_tau_wait',0,24).theta,0)});
test('Not enough data: zero capacity, missing, negative, text and infinite values',()=>{
 for(const [m,al] of [[19.6,0],[undefined,1],[1,undefined],[-1,1],['28',24.5],[28,'24.5'],[NaN,1],[Infinity,1],[1,-5]]){
  const r=S('co_rho_load',m,al);a.equal(r.statement,'Not enough data');a.equal(r.theta,null);
 }
});
test('unknown operator is an error, including inherited object names',()=>{a.throws(()=>S('co_mu',1,1),/Unknown operator/);a.throws(()=>S('toString',1,1),/Unknown operator/)});
test('every statement that needs action has a reason and a next step',()=>{
 for(const op of Object.values(C.OPERATORS)){a.ok(C.OPERATOR_TEXT[op.not],op.not);a.equal(C.OPERATOR_TEXT[op.not].length,2)}
 a.ok(C.OPERATOR_TEXT['Not enough data']);
});
test('standard time refuses missing or invalid study values',()=>{a.throws(()=>C.standardMinutes(0,90,9),/Observed/);a.throws(()=>C.standardMinutes(25,'90',9),/Rating/);a.throws(()=>C.standardMinutes(25,90,-1),/Allowance/)});
test('the seven operator keys are registered, and bare λ is still refused',()=>{
 a.deepEqual(Object.keys(C.OPERATORS).filter(k=>!F.NOTATION[k]),[]);
 a.equal(F.validateNotation({symbols:Object.keys(C.OPERATORS)}).pass,true);
 a.equal(F.validateNotation({symbols:['λ']}).pass,false);
});

// Lifting check: revised NIOSH equation. Expected values are from the formulas, checked against the CCOHS tables.
const ideal={h:25,v:75,d:25,a:0,f:0.2,duration:'1',coupling:'good'};
test('lifting: SDD example, 50 kg with every multiplier at 1, RWL 23 kg, Unsafe at 65.3°',()=>{
 const r=C.liftingCheck(50,ideal);a.equal(r.rwl,23);a.equal(r.statement,'Unsafe');a.equal(r.theta.toFixed(1),'65.3');
 a.equal(C.liftingCheck(20,ideal).statement,'Within limit');a.equal(C.liftingCheck(23,ideal).statement,'Within limit');
});
test('lifting multipliers match the published tables',()=>{
 const m=x=>C.liftingLimit({...ideal,...x}).multipliers;
 a.equal(m({h:40}).hm.toFixed(3),'0.625');a.equal(m({h:60}).hm.toFixed(2),'0.42');a.equal(m({h:64}).hm,0);
 a.equal(m({v:0}).vm.toFixed(3),'0.775');a.equal(m({v:175}).vm.toFixed(2),'0.70');a.equal(m({v:176}).vm,0);
 a.equal(m({d:40}).dm.toFixed(2),'0.93');a.equal(m({d:100}).dm.toFixed(3),'0.865');a.equal(m({d:176}).dm,0);
 a.equal(m({a:90}).am.toFixed(3),'0.712');a.equal(m({a:136}).am,0);
 a.equal(m({f:6,duration:'8',v:70}).fm,0.27);a.equal(m({f:10,duration:'8',v:70}).fm,0);a.equal(m({f:10,duration:'8',v:80}).fm,0.13);
 a.equal(m({f:3.5}).fm,0.84,'between rows uses the next higher frequency');a.equal(m({f:0.05}).fm,1);a.equal(m({f:16}).fm,0);
 a.equal(m({coupling:'fair',v:70}).cm,0.95);a.equal(m({coupling:'fair',v:80}).cm,1);a.equal(m({coupling:'poor'}).cm,0.9);
});
test('lifting: CCOHS worked example, 6 s between lifts for over an hour, RWL about 2 kg',()=>{
 const r=C.liftingLimit({h:25,v:75,d:25,a:90,f:10,duration:'8',coupling:'good'});a.equal(r.rwl.toFixed(2),'2.13');
 a.equal(C.liftingCheck(10,{h:25,v:75,d:25,a:90,f:10,duration:'8',coupling:'good'}).statement,'Unsafe');
});
test('lifting: out of range gives RWL 0 and any load is Unsafe; missing values are named',()=>{
 const r=C.liftingCheck(5,{...ideal,h:70});a.equal(r.rwl,0);a.equal(r.statement,'Unsafe');
 const n=C.liftingCheck(undefined,{...ideal,coupling:'sticky',duration:'12'});a.equal(n.statement,'Not enough data');a.deepEqual(n.missing,['load','duration','coupling']);
 a.equal(C.liftingCheck(10,{...ideal,h:-1}).statement,'Not enough data');a.equal(C.liftingCheck(10,{...ideal,a:'0'}).statement,'Not enough data');
});

// coτ, coλ and the workload lift (build step 4, 30/12/2026).
test('coτ: the open task with the longest wait against its own allowance is reported; Done tasks are ignored',()=>{
 const now=Date.parse('2026-12-30T12:00:00+03:00'),h=3600000;
 const r=C.oldestWait([{id:1,name:'Repair request',open:true,since:now-30*h,allowedHours:24},{id:2,name:'Invoice',open:true,since:now-40*h,allowedHours:72},
   {id:3,name:'Closed',open:false,since:now-500*h,allowedHours:1},{id:4,name:'No allowance',open:true,since:now-500*h}],now);
 a.equal(r.statement,'Waiting too long');a.equal(r.task.name,'Repair request');a.equal(r.theta.toFixed(1),'51.3');
 a.equal(C.oldestWait([{id:2,name:'Invoice',open:true,since:now-40*h,allowedHours:72}],now).statement,'On time');
 a.equal(C.oldestWait([],now).statement,'Not enough data');
});
test('coλ: only covered days count; returns to an earlier stage are not accepted hand-offs',()=>{
 const ev=[];const ho=(day,from,to)=>ev.push({day,kind:'handoff',from,to});
 for(let i=0;i<9;i++)ho('2026-12-28',1,2);ev.push({day:'2026-12-28',kind:'coverage'});
 for(let i=0;i<9;i++)ho('2026-12-29',2,3);ho('2026-12-29',3,2);ev.push({day:'2026-12-29',kind:'coverage'});
 for(let i=0;i<30;i++)ho('2026-12-30',1,2);   // not yet closed: ignored
 const f=C.handoffFlow(ev);a.deepEqual([f.coveredDays,f.uncoveredDays,f.accepted,f.returned,f.perDay],[2,1,18,1,9]);
 const r=C.operatorStatement('co_lambda_flow',f.perDay,12);a.equal(r.statement,'Flow too slow');a.equal(r.theta.toFixed(1),'36.9');
 a.equal(C.handoffFlow([]).perDay,null);
});
test('workload lift: 2 desk hours by a senior and a beginner engineer use the same energy but differ in work units',()=>{
 const rate1=3000,rate4=9000;
 const senior=C.workloadLift({hours:2,rate:rate4,rate1,c:C.skillFactor(25,0).c,quality:1,energyClass:'low'});
 const novice=C.workloadLift({hours:2,rate:rate4,rate1,c:C.skillFactor(0,1).c,quality:0.9,energyClass:'low'});
 a.equal(senior.wvu.toFixed(2),'7.80');a.equal(novice.wvu.toFixed(2),'4.86');
 a.equal(senior.kJ,novice.kJ);a.equal(senior.kJ.toFixed(0),'1296');a.equal(senior.watts,180);
 a.ok(senior.kJPerWvu<novice.kJPerWvu);
 a.equal(C.workloadLift({hours:1,rate:1,rate1:1,energyClass:'moderate'}).kJ.toFixed(0),'1069');
 a.throws(()=>C.workloadLift({hours:2,rate:1,rate1:1,quality:1.2}),/at most 1/);a.throws(()=>C.workloadLift({hours:2,rate:1,rate1:1,energyClass:'sprint'}),/Unknown activity/);
});
