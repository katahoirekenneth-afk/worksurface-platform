'use strict';
// Weekly record for the Operations state (calc-core.js axisWeek, hoursLeft, weekOf) and the notation keys.
const test=require('node:test'),a=require('node:assert/strict'),C=require('../calc-core.js'),F=require('../framework-contract.js'),X=require('../axis-core.js');
const T=(status,hours,o={})=>({status,hours,missing:0,arrived:'',...o});
test('hours left keeps unknown as unknown',()=>{a.equal(C.hoursLeft(10,4),6);a.equal(C.hoursLeft(3,9),0);a.equal(C.hoursLeft(null),null);a.equal(C.hoursLeft(NaN,1),null)});
test('weeks close on Sunday midnight, Kampala time',()=>{a.equal(C.weekOf(Date.parse('2027-01-03T20:59:00Z')),'2026-12-28');a.equal(C.weekOf(Date.parse('2027-01-03T21:00:00Z')),'2027-01-04')});
test('each open task counts once; capacity from the work calendar',()=>{
 const r=C.axisWeek([T('In progress',10,{arrived:'2027-01-05',estimate:12}),T('Blocked',4),T('Not started',6,{missing:2}),T('Not started',8),T('Done',0,{arrived:'2027-01-06',estimate:3}),T('In progress',50,{sample:true})],{week:'2027-01-04',people:2});
 a.deepEqual([r.arrived,r.queued,r.active,r.held,r.capacity,r.queueAllowed,r.tasks,r.complete],[15,8,10,10,80,80,5,true]);
 a.equal(X.report({type:'team'},r,r.week).status,'Read')});
test('a task with no hours, or no headcount, makes the week incomplete, never zero',()=>{
 const r=C.axisWeek([T('In progress',null,{name:'Drawings'}),T('Not started',5)],{week:'2027-01-04',people:1});a.equal(r.complete,false);a.deepEqual(r.unknown,['Drawings']);a.match(r.reason,/1 task has no hours/);
 a.equal(C.axisWeek([T('Not started',5)],{week:'2027-01-04',people:0}).complete,false);
 a.throws(()=>C.axisWeek([],{week:'2027-01-05',people:1}),/Monday/)});
test('the four axis keys are registered and bare symbols stay refused',()=>{for(const k of['axis_input','axis_buffer','axis_load','axis_limit'])a.ok(F.NOTATION[k],k);a.deepEqual(F.validateNotation({symbols:['axis_load','j']}).conflicts,['j: bare symbol is prohibited; use a namespaced registry key']);a.equal(F.OUTPUT_POLICY.operationsState.classification,'USER FRAMEWORK — PROVISIONAL')});
