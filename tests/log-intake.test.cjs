'use strict';
const test=require('node:test'),a=require('node:assert/strict'),pack=require('../integration/onet-sector-pack.json');
const load=()=>import('../integration/logforms.mjs');
const header='Date,Activity,Qty,Minutes,Accepted units,Timed units,Cost UGX,Entry ID,Guest Name';
const opts={origin:'SYNTHETIC',sector:'hotel',map:{date:0,task:1,count:2,duration:3,accepted:4,timedUnits:5,cost:6,entryId:7},durationUnit:'min',dateFormat:'ISO'};
const id=pack.sectors.hotel.find(t=>t.soc==='37-2012.00').stepId;
const decision=(g,over={})=>({groupId:g.id,approved:true,stepId:id,unit:'rooms',observed:g.rowDays,closed:[],confirmed:true,...over});
test('supplied licensed occupational subset is 170 hotel, 152 engineering; exact canonical composite task IDs',async()=>{a.equal(pack.sectors.hotel.length,170);a.equal(pack.sectors.engineering.length,152);a.equal(new Set(pack.sectors.hotel.map(s=>s.stepId)).size,170);a.match(pack.sourceSHA256,/^[a-f0-9]{64}$/);a.match(pack.attribution,/CC BY 4.0/)});
test('strict CSV dates, quoting, shape, invalid quantity, privacy, ambiguous mapping and unknown outcomes',async()=>{
 const {parseCSV,detectMapping,normalize}=await load();
 const raw=header+'\n2026-12-01,"Clean, rooms",4,40,3,4,5000,a,Private Person\n2026-12-02,Clean rooms,-1,0,0,0,,b,Private Person\n2026-02-30,Clean rooms,1,,,,,c,Private Person\n2026-12-03,Clean rooms,3,,,,,d,Private Person\n2026-12-03,Check in Mr X,1,,,,,e,Private Person';
 const csv=parseCSV(raw);a.ok(detectMapping(csv.headers).excluded.includes(8));const n=normalize(csv,opts);a.equal(n.records.length,2);a.equal(n.records[1].accepted,null);a.equal(n.records[1].minutes,null);a.equal(n.problems.length,3);a.equal(n.records[0].task,'Clean, rooms');a.doesNotMatch(JSON.stringify(n),/Private Person|Mr X/);
 a.throws(()=>parseCSV('Date,Date\na,b'),/duplicate/);a.throws(()=>parseCSV('Date,Task\n2026-12-01,"unclosed'),/Unclosed/);
 a.throws(()=>normalize(csv,{...opts,map:{...opts.map,task:8}}),/excluded/);
 const status=parseCSV('Date,Activity,Qty,Status,Hours\n2026-12-01,Clean rooms,5,pending,1\n2026-12-02,Clean rooms,5,done,1');
 const opt={...opts,map:{date:0,task:1,count:2,outcome:3,duration:4},durationUnit:'h',statusMeansAll:false,durationCoversAll:true};
 const rows=normalize(status,opt).records;a.equal(rows[0].accepted,null);a.equal(rows[1].accepted,null);a.equal(rows[1].minutes,60);a.equal(normalize(status,{...opt,statusMeansAll:true}).records[1].accepted,5);
});
test('manual approval preserves missing vs closed vs observed zero, denominators and source hash',async()=>{
 const {prepareDraft,approveDraft,recalibrate}=await load();
 const raw=header+'\n2026-12-01,Clean rooms,10,100,8,10,3000,a,Private Person\n2026-12-03,Clean rooms,5,,,,,b,Private Person';
 const d=await prepareDraft(raw,{...opts,from:'2026-12-01',to:'2026-12-06'},pack);a.equal(d.groups.length,1);
 await a.rejects(approveDraft(d,[decision(d.groups[0],{confirmed:false})],pack),/Human-checked/);
 await a.rejects(approveDraft(d,[decision(d.groups[0],{observed:['2026-12-01']})],pack),/complete-day/);
 await a.rejects(approveDraft(d,[decision(d.groups[0],{stepId:'not-a-task'})],pack),/valid template/);
 const approved=await approveDraft(d,[decision(d.groups[0],{observed:['2026-12-01','2026-12-03','2026-12-04'],closed:['2026-12-06']})],pack);
 a.deepEqual(approved.coverage[0],['observed','missing','observed','observed','missing','closed']);a.equal(approved.T[0][1][0],null);a.equal(approved.T[0][3][0],0);a.equal(approved.T[0][2][2],0);a.equal(approved.T[0][2][4],0);a.doesNotMatch(JSON.stringify(approved),/Private Person|Clean rooms/);a.equal(approved.exactQLabels,0);
 const [c]=await recalibrate(approved);a.equal(c.observedDays,3);a.equal(c.attempts,15);a.equal(c.lambdaPerDay,16/3.2);a.equal(c.observedSuccessRate,.8);a.equal(c.successRate,9/12);a.equal(c.meanMinutesPerUnit,10);a.equal(c.timedUnits,10);a.equal(c.missingDays,2);a.equal(c.closedDays,1);a.equal(c.eligibility,'LAB_ONLY');a.ok(c.lambdaCredible95[0]>0&&c.lambdaCredible95[1]>c.lambdaPerDay);
 const edited=structuredClone(approved);edited.T[0][0][0]=99;await a.rejects(recalibrate(edited),/approval hash/);
 const modified=structuredClone(d);modified.groups[0].rows[0].count=99;await a.rejects(approveDraft(modified,[decision(modified.groups[0])],pack),/Draft changed/);
 await a.rejects(prepareDraft(raw,{...opts,origin:'OBSERVED'},pack),/synthetic/);
});
test('many-to-one aliases combine counts once and identical coverage only; rejected task never enters tensor',async()=>{
 const {prepareDraft,approveDraft,recalibrate}=await load();
 const raw=header+'\n2026-12-01,Clean rooms,10,100,8,10,,a,\n2026-12-01,Reset rooms,2,20,2,2,,b,\n2026-12-01,Reservations,6,30,6,6,,c,';
 const d=await prepareDraft(raw,opts,pack),ds=d.groups.map(g=>decision(g,g.alias==='Reservations'?{approved:false}:{}));const approved=await approveDraft(d,ds,pack);a.equal(approved.axes.task.length,1);a.equal(approved.T[0][0][0],12);a.equal((await recalibrate(approved))[0].observedDays,1);
 await a.rejects(approveDraft(d,ds.map((x,i)=>i===1?{...x,unit:'beds'}:x),pack),/identical unit/);
 const duplicate=await prepareDraft('Date,Activity,Qty\n2026-12-01,Clean rooms,4\n2026-12-01,Reset rooms,4',{...opts,map:{date:0,task:1,count:2}},pack);
 await a.rejects(approveDraft(duplicate,duplicate.groups.map(g=>decision(g)),pack),/duplicate across aliases/);
});
test('zero count Gamma prior and numerical credible interval, unavailable success, dispersion and duration',async()=>{
 const {prepareDraft,approveDraft,recalibrate}=await load();
 const d=await prepareDraft('Date,Activity,Qty\n2026-12-01,Clean rooms,0',{...opts,map:{date:0,task:1,count:2}},pack);
 const [r]=await recalibrate(await approveDraft(d,[decision(d.groups[0])],pack));a.equal(r.lambdaPerDay,1/1.2);a.ok(Math.abs(r.lambdaCredible95[0]-(-Math.log(.975)/1.2))<1e-9);a.ok(Math.abs(r.lambdaCredible95[1]-(-Math.log(.025)/1.2))<1e-9);a.equal(r.successRate,null);a.equal(r.meanMinutesPerUnit,null);a.equal(r.dispersion,null);
});
test('independent seeded 30-day three-task benchmark produces reviewed typed tensor and bounded estimates',async()=>{
 const {benchmark}=await import('../integration/log-intake-benchmark.mjs');const b=await benchmark();a.equal(b.inputRows,91);a.equal(b.skippedRows,1);a.equal(b.excludedHeaders,1);a.deepEqual(b.dimensions,[3,30,8]);for(const r of b.results){a.equal(r.observedDays,30);a.equal(r.missingDays,0);a.equal(r.eligibility,'LAB_ONLY');a.ok(r.lambdaPerDay>0&&r.lambdaCredible95[0]<r.lambdaPerDay&&r.lambdaCredible95[1]>r.lambdaPerDay);a.ok(r.successRate>0&&r.successRate<=1)}
});
