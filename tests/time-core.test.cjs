'use strict';
// Clock and work calendar in calc-core.js: Kampala time, Uganda holidays, working hours, countdowns and estimates.
const test=require('node:test'),a=require('node:assert/strict'),C=require('../calc-core.js');
const at=s=>Date.parse(s+'+03:00'),cal=C.workCalendar({});

test('Kampala days and times do not depend on the computer\'s own time zone',()=>{
 a.equal(C.kampalaDay(Date.parse('2026-12-30T21:30:00Z')),'2026-12-31');      // 00:30 next day in Kampala
 a.equal(C.kampalaMs('2026-12-30',480),Date.parse('2026-12-30T05:00:00Z'));
 a.equal(C.dayDiff('2026-12-30','2027-01-04'),5);a.equal(C.weekday('2026-12-30'),3);
});
test('Uganda holidays: fixed dates, Good Friday and Easter Monday; extra holidays such as Eid are added by the organization',()=>{
 a.equal(C.easterSunday(2026),'2026-04-05');a.equal(C.easterSunday(2027),'2027-03-28');a.equal(C.easterSunday(2025),'2025-04-20');
 const h=C.ugandaHolidays(2027);a.equal(h.get('2027-03-26'),'Good Friday');a.equal(h.get('2027-03-29'),'Easter Monday');
 a.equal(h.get('2027-06-03'),'Martyrs\' Day');a.equal(h.get('2027-10-09'),'Independence Day');a.equal(h.size,12);
 a.equal(C.isWorkday('2027-01-01',cal),false);a.equal(C.isWorkday('2027-01-02',cal),false,'Saturday');a.equal(C.isWorkday('2027-01-04',cal),true);
 const eid=C.workCalendar({extra:[{day:'2027-03-10',name:'Eid al-Fitr'}]});a.equal(C.holidayName('2027-03-10',eid),'Eid al-Fitr');a.equal(C.isWorkday('2027-03-10',eid),false);
 a.equal(C.isWorkday('2027-01-01',C.workCalendar({ugandaHolidays:false})),true);
});
test('work calendar: 8 working hours a day by default; Saturday can be added; bad settings are refused',()=>{
 a.equal(C.dailyWorkHours(cal),8);a.equal(C.isWorkday('2027-01-09',C.workCalendar({days:[1,2,3,4,5,6]})),true);
 a.equal(C.dailyWorkHours(C.workCalendar({breakMin:0,start:420,end:900})),8);
 a.throws(()=>C.workCalendar({start:900,end:480}),/start before the end/);a.throws(()=>C.workCalendar({breakAt:1100}),/break inside/);
});
test('work clock: working, break, after hours, rest day and holiday',()=>{
 const w=C.workState(at('2026-12-30T10:00:00'),cal);a.equal(w.state,'working');a.equal(w.leftToday,6);
 a.equal(C.workState(at('2026-12-30T13:30:00'),cal).state,'break');a.equal(C.workState(at('2026-12-30T07:00:00'),cal).state,'before hours');
 const ev=C.workState(at('2026-12-30T18:00:00'),cal);a.equal(ev.state,'after hours');a.equal(C.kampalaDay(ev.nextStart),'2026-12-31');
 a.equal(C.workState(at('2027-01-02T10:00:00'),cal).state,'rest day');
 const h=C.workState(at('2027-01-01T10:00:00'),cal);a.equal(h.state,'holiday');a.equal(h.holiday,'New Year\'s Day');a.equal(new Date(h.nextStart).toISOString(),'2027-01-04T05:00:00.000Z');
});
test('working hours between two moments skip nights, breaks, weekends and holidays',()=>{
 a.equal(C.workingHoursBetween(at('2026-12-30T10:00:00'),at('2027-01-04T17:00:00'),cal),22);
 a.equal(C.workingHoursBetween(at('2026-12-30T12:00:00'),at('2026-12-30T15:00:00'),cal),2);
 a.equal(C.workingHoursBetween(at('2026-12-30T15:00:00'),at('2026-12-30T12:00:00'),cal),0);
});
test('deadline countdown: calendar days, work days and working hours left; overdue counts the hours past',()=>{
 const d=C.deadlineCountdown('2027-01-04',at('2026-12-30T10:00:00'),cal);
 a.deepEqual([d.calendarDays,d.workdays,d.workingHours,d.overdue],[5,3,22,false]);
 const o=C.deadlineCountdown('2026-12-29',at('2026-12-30T10:00:00'),cal);a.deepEqual([o.overdue,o.workdays,o.workingHours],[true,0,-2]);
 a.equal(C.deadlineCountdown('2026-12-30',at('2026-12-30T18:00:00'),cal).overdue,true);
 a.equal(C.deadlineCountdown('not a date',0,cal).valid,false);a.equal(C.deadlineCountdown('2026-02-30',0,cal).valid,false);
});
test('time since start: calendar days, work days and working hours',()=>{
 const e=C.elapsedSince('2026-12-21',at('2026-12-30T10:00:00'),cal);a.deepEqual([e.calendarDays,e.workdays,e.workingHours],[9,6,50]);
 const f=C.elapsedSince('2027-01-04',at('2026-12-30T10:00:00'),cal);a.deepEqual([f.started,f.calendarDays],[false,5]);
});
test('finish estimate: work left shared by people on the work calendar, with hours to spare or late',()=>{
 const now=at('2026-12-30T10:00:00');
 const e=C.finishEstimate({now,dueDay:'2027-01-04',remainingHours:20,people:1,cal});
 a.equal(new Date(e.finish).toISOString(),'2027-01-04T12:00:00.000Z');a.deepEqual([e.finishDay,e.slackHours,e.onTime],['2027-01-04',2,true]);
 const two=C.finishEstimate({now,dueDay:'2027-01-04',remainingHours:20,people:2,cal});a.equal(two.finishDay,'2026-12-31');a.equal(two.slackHours,12);
 const late=C.finishEstimate({now,dueDay:'2026-12-31',remainingHours:30,cal});a.equal(late.onTime,false);a.equal(late.slackHours,-16);
 const fut=C.finishEstimate({now,startDay:'2027-01-05',remainingHours:4,cal});a.equal(new Date(fut.finish).toISOString(),'2027-01-05T09:00:00.000Z');
 a.equal(C.finishEstimate({now,remainingHours:-1,cal}).valid,false);
});

test('auto-schedule: one item at a time per owner, earliest due first, on working hours only',()=>{
 const now=at('2026-12-30T10:00:00');
 const S=C.scheduleWork([{id:'b',owner:'Lead',hours:4,dueDay:'2027-01-08'},{id:'a',owner:'Lead',hours:8,dueDay:'2026-12-31'},{id:'c',owner:'Clerk',hours:6,people:2,dueDay:'2026-12-30'}],{now,cal});
 const it=Object.fromEntries(S.items.map(x=>[x.id,x]));
 a.equal(new Date(it.a.finish).toISOString(),'2026-12-31T07:00:00.000Z','6 h today, 2 h tomorrow → Thu 10:00 Kampala');a.equal(it.a.late,false);
 a.equal(new Date(it.b.start).toISOString(),'2026-12-31T07:00:00.000Z','b waits for a');a.equal(it.b.finishDay,'2026-12-31');
 a.equal(new Date(it.c.finish).toISOString(),'2026-12-30T10:00:00.000Z','6 h shared by 2 people = 3 h: 10:00–13:00 Kampala');
 a.equal(it.c.late,false);
 const day1=S.blocks.filter(k=>k.day==='2026-12-30'&&k.owner==='Lead');a.equal(day1.reduce((s,k)=>s+k.hours,0),6);
 a.equal(S.blocks.filter(k=>k.id==='c').reduce((s,k)=>s+k.workHours,0),6,'work hours count both people');
 a.deepEqual([S.owners.Lead.items,S.owners.Lead.late],[2,0]);
 const late=C.scheduleWork([{id:'x',owner:'A',hours:20,dueDay:'2026-12-31'}],{now,cal}).items[0];a.equal(late.late,true);a.equal(late.slackHours,-6);
 const fut=C.scheduleWork([{id:'y',owner:'A',hours:2,startDay:'2027-01-05'}],{now,cal}).items[0];a.equal(new Date(fut.start).toISOString(),'2027-01-05T05:00:00.000Z');
});
test('periods: day, Monday-to-Sunday week, month',()=>{
 a.deepEqual(C.periodRange('2026-12-30','week'),{from:'2026-12-28',to:'2027-01-03'});
 a.deepEqual(C.periodRange('2027-02-10','month'),{from:'2027-02-01',to:'2027-02-28'});
 a.deepEqual(C.periodRange('2026-12-30','day'),{from:'2026-12-30',to:'2026-12-30'});
 a.throws(()=>C.periodRange('2026-12-30','year'),/day, week or month/);
});
test('period status: scheduled, timed and reported work, and deadlines met, missed or ahead, by group',()=>{
 const now=at('2026-12-30T10:00:00');
 const blocks=C.scheduleWork([{id:1,owner:'Lead',hours:10,dueDay:'2027-01-04'}],{now,cal}).blocks;
 const P=C.periodStatus({...C.periodRange('2026-12-30','week'),now,cal,blocks,tasks:[
  {id:1,group:'Stores',dueDay:'2027-01-04',sess:[{d:'2026-12-29',min:90},{d:'2026-12-20',min:60}],log:[{d:'2026-12-27',v:100},{d:'2026-12-29',v:160},{d:'2026-12-30',v:170}]},
  {id:2,group:'Stores',dueDay:'2026-12-29',done:false},
  {id:3,group:'Finance',dueDay:'2026-12-31',done:true,finishedAt:at('2026-12-30T09:00:00')},
  {id:4,group:'Finance',dueDay:'2026-12-28',done:true,finishedAt:at('2026-12-29T09:00:00')}]});
 const S=P.groups.find(g=>g.group==='Stores'),F=P.groups.find(g=>g.group==='Finance');
 a.equal(S.timedHours,1.5);a.equal(S.reported,70);a.equal(S.overdueOpen,1);a.equal(S.dueInPeriod,1);
 a.equal(S.scheduledHours,10,'Wed 6 h + Thu 4 h');
 a.deepEqual([F.deliveredOnTime,F.deliveredLate,F.deliveredUnknown],[1,1,0]);
 const U=C.periodStatus({from:'2026-12-28',to:'2027-01-03',now,cal,tasks:[{id:9,group:'X',dueDay:'2026-12-29',done:true}]}).groups[0];a.deepEqual([U.deliveredOnTime,U.deliveredUnknown],[0,1],'no finish time: not counted as on time');a.equal(P.total.dueInPeriod,3,'task 1 is due next week');
 a.equal(P.workingHoursEach,32,'Mon to Thu: Fri 1 Jan is a holiday');a.equal(P.workingHoursLeftEach,14);a.equal(P.current,true);
});
test('status checks: the recorded status must agree with the numbers and dates',()=>{
 const now=at('2026-12-30T10:00:00'),k=r=>r.checks.map(c=>c.key);
 a.deepEqual(k(C.verifyStatus({status:'Done',done:5,target:10,now,cal})),['done_short']);
 a.deepEqual(k(C.verifyStatus({status:'In progress',done:10,target:10,now,cal})),['count_complete']);
 a.deepEqual(k(C.verifyStatus({status:'Not started',startDay:'2026-12-29',now,cal})),['late_start']);
 a.deepEqual(k(C.verifyStatus({status:'Not started',startDay:'2026-12-31',now,cal})),[]);
 a.deepEqual(k(C.verifyStatus({status:'In progress',lastReport:at('2026-12-28T09:00:00'),now,cal})),['no_report']);
 a.deepEqual(k(C.verifyStatus({status:'In progress',lastReport:at('2026-12-29T09:00:00'),now,cal})),[],'14 h ≤ 16 h');
 a.deepEqual(k(C.verifyStatus({status:'Blocked',missing:[],dueDay:'2026-12-29',now,cal})),['blocked_no_reason','overdue']);
 a.equal(C.verifyStatus({status:'Done',done:10,target:10,dueDay:'2026-12-01',now,cal}).ok,true);
});
test('delivery review: on time, or late in working hours',()=>{
 const r=C.deliveryReview({dueDay:'2026-12-29',finishedAt:at('2026-12-30T10:00:00'),cal});a.deepEqual([r.onTime,r.lateHours],[false,2]);
 const o=C.deliveryReview({dueDay:'2026-12-31',finishedAt:at('2026-12-30T15:00:00'),cal});a.deepEqual([o.onTime,o.earlyHours],[true,10]);
 a.equal(C.deliveryReview({dueDay:'',finishedAt:1,cal}).known,false);
});
