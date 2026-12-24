'use strict';
// Guide engine v0.3 acceptance tests (Worksurface Guide SDD v0.3, section 11).
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),os=require('node:os');
const {pathToFileURL}=require('node:url');
const dir=path.join(__dirname,'..','guide-engine'),manifest=require('../guide-engine/manifest.json');
const engine=()=>import('../guide-engine/guideEngine.mjs'),standards=()=>import('../guide-engine/standards.mjs'),samples=()=>import('../guide-engine/samples.mjs');
const clone=x=>JSON.parse(JSON.stringify(x));
const fullPermitForm={people:{Design:2,Structures:1,Services:1,Quality:1,'Project office':1,Client:1},units:{drawings:6,height:9},hoursPerDay:8};

test('every Guide file matches the SHA-256 recorded in the manifest',()=>{
 for(const [name,want] of Object.entries(manifest.files))a.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(dir,name))).digest('hex'),want,name);
 a.match(fs.readFileSync(path.join(dir,'guideEngine.mjs'),'utf8'),/MIT, \(c\) 2024 Forest Agostinelli/);
});
test('hotel sample: cost 147, priority rule 149, finish 14 blocks, proven best',async()=>{
 const E=await engine(),{hotel}=await samples(),p=E.plan(clone(hotel));
 a.equal(p.cost,147);a.equal(p.ruleCost,149);a.equal(p.finish,14);a.equal(p.proven,true);a.equal(p.atLeast,147);
 a.ok(p.atLeast<=p.cost);a.ok(p.next.length>0);
 const text=E.guideText(clone(hotel),{plan:p});a.match(text.at(-1),/proven best/);
});
test('the plan is legal: replaying it reaches every gate accepted at the stated cost',async()=>{
 const E=await engine(),{hotel}=await samples(),m=E.toBoard(clone(hotel)),X=E._test,z=X.bestPlan(m.board,m.state,{});
 let s=m.state,c=0;for(const step of z.path){a.ok(X.moves(m.board,s).includes(step));const r=X.move(m.board,s,step);c+=r.cost;s=r.s}
 a.equal(c,z.cost);a.ok(s.step.every(k=>k===4));
});
test('empty hotel form: 9 items missing and no plan',async()=>{
 const S=await standards(),b=S.build('hotel-shift',{});a.equal(b.missing.length,9);a.equal(b.tasks,null);
});
test('permit package: every task starts only after the tasks it waits for are accepted; atLeast never above cost',async()=>{
 const E=await engine(),S=await standards(),b=S.build('firm-permit',fullPermitForm);a.equal(b.missing.length,0);
 const p=E.plan(b.tasks,{maxScored:2000});a.ok(!p.errors,String(p.errors));a.ok(p.atLeast<=p.cost);
 const end=new Map(),start=new Map();for(const r of p.rows){if(r.gate==='Exchange')end.set(r.taskId,r.end);if(r.gate==='Input')start.set(r.taskId,r.start)}
 for(const t of b.tasks)for(const w of [].concat(t.after??[]))a.ok(start.get(t.id)>=end.get(w),`${t.id} starts before ${w} is accepted`);
 a.match(b.warnings.join(' '),/Over 6 metres/);
});
test('starting "Turn over floor 2 rooms" first is refused: it waits for the water heater',async()=>{
 const E=await engine(),{hotel}=await samples(),r=E.whatIf(clone(hotel),'t2');
 a.equal(r.allowed,false);a.match(r.reason,/Fix water heater, floor 2/);
});
test('a waiting loop is an error naming the loop',async()=>{
 const E=await engine(),{hotel}=await samples(),t=clone(hotel);t[0].after='t2';
 const r=E.plan(t);a.ok(r.errors);a.match(r.errors.join(' '),/waits for itself in a loop/);
});
test("the sender's department cannot accept its own work",async()=>{
 const E=await engine(),{hotel}=await samples(),t=clone(hotel);t[2].gates[3].dept=t[2].gates[2].dept;
 const r=E.plan(t);a.match(r.errors.join(' '),/cannot accept its own work/);
});
test('changing one weight character is detected',async()=>{
 const src=fs.readFileSync(path.join(dir,'guideEngine.mjs'),'utf8'),at=src.indexOf('const WEIGHTS = `')+20;
 const bad=src.slice(0,at)+(src[at]==='A'?'B':'A')+src.slice(at+1);
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'guide-')),f=path.join(tmp,'guideEngine.mjs');fs.writeFileSync(f,bad);
 a.notEqual(crypto.createHash('sha256').update(bad).digest('hex'),manifest.files['guideEngine.mjs']);
 const E=await import(pathToFileURL(f)),{hotel}=await samples(),m=E.toBoard(clone(hotel));
 a.throws(()=>E._test.estimate(m.board,m.state),/weights were damaged/);
 fs.rmSync(tmp,{recursive:true,force:true});
});
test('all tasks accepted: no plan and no error',async()=>{
 const E=await engine(),{hotel}=await samples(),t=clone(hotel).map(k=>({...k,step:4}));
 const p=E.plan(t);a.equal(p.errors,undefined);a.equal(p.rows.length,0);a.equal(p.cost,0);
 a.deepEqual(E.guideText(t),['Every task is accepted. Nothing is waiting.']);
});
test('more than 10 tasks or a missing department is refused',async()=>{
 const E=await engine(),{hotel}=await samples(),many=[...clone(hotel),...clone(hotel).map(t=>({...t,id:t.id+'b',after:null}))];
 a.match(E.plan(many).errors.join(' '),/between 1 and 10/);
 const t=clone(hotel);t[0].gates[1].dept='';a.match(E.plan(t).errors.join(' '),/no department/);
});
test('the Guide never changes the tasks it is given',async()=>{
 const E=await engine(),{hotel}=await samples(),t=clone(hotel),before=JSON.stringify(t);E.plan(t);E.whatIf(t,'t3');a.equal(JSON.stringify(t),before);
});
