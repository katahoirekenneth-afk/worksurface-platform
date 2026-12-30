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
