'use strict';
const {DatabaseSync}=require('node:sqlite'),fs=require('node:fs'),path=require('node:path');
const S=require('./security.cjs'), R=require('../../regression-core.js'), D=require('../../dynamics-core.js'), I=require('../../integrity-core.js'), W=require('../web/workfield.js');
const {id,token,sha,fail,text,choice,number,email,slug,hashPassword,verifyPassword,canonical,now}=S;
const roles=['owner','editor','viewer'], statuses=['Not started','In progress','Blocked','Done'];
const STAGES=['Mission/Conception','Cash flow','Communication','Systems','Legal','Product','Outcome/Perception'];
const ledger={z0:.5,b:.05,N:105};
const userView=u=>({id:u.id,orgId:u.org_id,name:u.name,email:u.email,role:u.role});
const taskView=t=>({...t,missing:JSON.parse(t.missing),step:I.stepOf({...t,missing:JSON.parse(t.missing)})});
const optional=(v,name,max)=>text(v??'',name,max,0);
const safeDay=(v)=>{if(!D.validDay(v))throw fail(400,'Invalid date (YYYY-MM-DD)');return v};
function createStore(filename){
  const db=new DatabaseSync(filename);
  db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
  db.exec(fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8'));
  const one=(sql,...args)=>db.prepare(sql).get(...args),all=(sql,...args)=>db.prepare(sql).all(...args),run=(sql,...args)=>db.prepare(sql).run(...args);
  function tx(fn){db.exec('BEGIN IMMEDIATE');try{const v=fn();db.exec('COMMIT');return v}catch(e){db.exec('ROLLBACK');throw e}}
  function audit(org,actor,action,entity,payload){
    if(!verifyAudit(org).valid)throw fail(409,'Audit chain mismatch; write rolled back');
    const last=one('SELECT seq,hash FROM audit WHERE org_id=? ORDER BY seq DESC LIMIT 1',org);
    const row={org_id:org,seq:(last?.seq||0)+1,ts:now(),actor,action,entity,payload:canonical(payload),prev:last?.hash||'0'.repeat(64)};
    const hash=sha(canonical(row));
    run('INSERT INTO audit VALUES (?,?,?,?,?,?,?,?,?)',row.org_id,row.seq,row.ts,row.actor,row.action,row.entity,row.payload,row.prev,hash);
    return hash;
  }
  function verifyAudit(org){
    let prev='0'.repeat(64),seq=0;
    for(const r of all('SELECT * FROM audit WHERE org_id=? ORDER BY seq',org)){
      const {hash,...row}=r;
      if(row.seq!==++seq||row.prev!==prev||sha(canonical(row))!==hash)return {valid:false,count:seq,tip:null};
      prev=hash;
    }
    return {valid:true,count:seq,tip:seq?prev:null};
  }
  function provision(input,{firstOnly=false}={}){
    const code=slug(input.slug),name=text(input.orgName,'organization',150),who=text(input.name,'name',100),mail=email(input.email),hash=hashPassword(input.password);
    return tx(()=>{
      if(firstOnly&&one('SELECT 1 FROM orgs LIMIT 1'))throw fail(409,'Initial setup has already been completed');
      if(one('SELECT 1 FROM orgs WHERE slug=?',code))throw fail(409,'Workspace code already exists');
      const org=id(),uid=id(),ts=now();
      run('INSERT INTO orgs VALUES (?,?,?,?)',org,code,name,ts);
      run('INSERT INTO users (id,org_id,email,name,role,password_hash,created_at) VALUES (?,?,?,?,?,?,?)',uid,org,mail,who,'owner',hash,ts);
      audit(org,uid,'organization.created',org,{slug:code,name});
      return {id:org,slug:code,name};
    });
  }
  const dummyHash=hashPassword('dummy-not-user-password');
  function login(input){
    const code=slug(input.slug),mail=email(input.email);
    const u=one('SELECT u.* FROM users u JOIN orgs o ON o.id=u.org_id WHERE o.slug=? AND u.email=? AND u.active=1',code,mail);
    if(!verifyPassword(input.password,u?.password_hash||dummyHash)||!u)throw fail(401,'Invalid workspace or credentials');
    const key=token(),csrf=token(),expires=Date.now()+12*3600000;
    tx(()=>{run('DELETE FROM sessions WHERE expires<?',Date.now());run('INSERT INTO sessions VALUES (?,?,?,?)',sha(key),u.id,csrf,expires)});
    return {key,csrf,user:userView(u)};
  }
  function authenticate(key){
    if(typeof key!=='string'||!/^[a-f0-9]{64}$/.test(key))return null;
    const u=one('SELECT u.*,s.csrf FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires>? AND u.active=1',sha(key),Date.now());return u?{...userView(u),csrf:u.csrf}:null;
  }
  function logout(key){if(key)run('DELETE FROM sessions WHERE token_hash=?',sha(key))}
  function org(a){return one('SELECT id,slug,name,created_at FROM orgs WHERE id=?',a.orgId)}
  function editor(a){if(!['owner','editor'].includes(a.role))throw fail(403,'Editor access required')}
  function owner(a){if(a.role!=='owner')throw fail(403,'Owner access required')}
  function getTask(a,tid){const t=one('SELECT * FROM tasks WHERE org_id=? AND id=?',a.orgId,tid);if(!t)throw fail(404,'Task not found');return taskView(t)}
  function project(a,pid){const p=one('SELECT * FROM projects WHERE org_id=? AND id=?',a.orgId,pid);if(!p)throw fail(404,'Project not found');return p}
  function team(a,tid){if(tid===null)return null;if(!one('SELECT 1 FROM teams WHERE org_id=? AND id=?',a.orgId,tid))throw fail(404,'Team not found');return tid}
  function assigned(a,uid){if(uid===null||uid==='')return null;if(!one('SELECT 1 FROM users WHERE org_id=? AND id=? AND active=1',a.orgId,uid))throw fail(404,'Member not found');return uid}
  function overview(a){
    const teams=all('SELECT * FROM teams WHERE org_id=? ORDER BY name',a.orgId),projects=all('SELECT * FROM projects WHERE org_id=? ORDER BY created_at',a.orgId),tasks=all('SELECT * FROM tasks WHERE org_id=? ORDER BY created_at',a.orgId).map(taskView);
    // Viewers/editors need names and roles, not other users' email addresses.
    const members=all('SELECT id,name,role,active FROM users WHERE org_id=? ORDER BY name',a.orgId);
    const departments=all('SELECT * FROM departments WHERE org_id=? ORDER BY name',a.orgId),departmentTeams=all('SELECT team_id,department_id FROM department_teams WHERE org_id=?',a.orgId);
    const evidenceCounts=all('SELECT task_id,COUNT(*) AS count FROM evidence WHERE org_id=? GROUP BY task_id',a.orgId);
    // Only latest comparison per axis at current task revision; previous measurements remain replayable through audit.
    const fieldMeasurements=all(`SELECT id,task_id,axis,version,day,metric,plan,actual,unit,direction,reference,created_at FROM (
       SELECT f.*,ROW_NUMBER() OVER(PARTITION BY f.task_id,f.axis ORDER BY f.day DESC,f.rowid DESC) AS rn
       FROM field_measurements f JOIN tasks t ON t.org_id=f.org_id AND t.id=f.task_id AND t.version=f.version WHERE f.org_id=?
    ) WHERE rn=1`,a.orgId);
    return {org:org(a),user:a,teams,projects,tasks,members,departments,departmentTeams,evidenceCounts,fieldMeasurements,audit:verifyAudit(a.orgId),stages:STAGES,ledger};
  }
  function invite(a,input){
    owner(a);const mail=email(input.email),name=text(input.name,'name',100),role=choice(input.role,['editor','viewer'],'role'),key=token();
    return tx(()=>{
      if(one('SELECT 1 FROM users WHERE org_id=? AND email=?',a.orgId,mail))throw fail(409,'Member already exists');
      run('DELETE FROM invites WHERE org_id=? AND email=? AND used=0',a.orgId,mail);
      run('INSERT INTO invites (token_hash,org_id,email,name,role,expires) VALUES (?,?,?,?,?,?)',sha(key),a.orgId,mail,name,role,Date.now()+24*3600000);
      audit(a.orgId,a.id,'member.invited',a.orgId,{name,role});
      return {token:key,expiresHours:24};
    });
  }
  function accept(input){
    const key=text(input.token,'invitation',64),hash=hashPassword(input.password);
    return tx(()=>{
      const inv=one('SELECT * FROM invites WHERE token_hash=? AND used=0 AND expires>?',sha(key),Date.now());
      if(!inv)throw fail(400,'Invitation invalid, used or expired');
      if(one('SELECT 1 FROM users WHERE org_id=? AND email=?',inv.org_id,inv.email))throw fail(409,'Member already exists');
      const uid=id();run('INSERT INTO users (id,org_id,email,name,role,password_hash,created_at) VALUES (?,?,?,?,?,?,?)',uid,inv.org_id,inv.email,inv.name,inv.role,hash,now());
      run('UPDATE invites SET used=1 WHERE token_hash=?',sha(key));
      audit(inv.org_id,uid,'member.joined',uid,{role:inv.role,name:inv.name});
      return {slug:one('SELECT slug FROM orgs WHERE id=?',inv.org_id).slug};
    });
  }
  function memberStatus(a,uid,input){
    owner(a);if(typeof input.active!=='boolean')throw fail(400,'Invalid active state');
    return tx(()=>{
      const m=one('SELECT id,role,active FROM users WHERE org_id=? AND id=?',a.orgId,uid);
      if(!m)throw fail(404,'Member not found');
      if(m.role==='owner')throw fail(403,'Cannot disable the workspace owner');
      const active=input.active?1:0;if(m.active===active)return {id:uid,active:input.active};
      run('UPDATE users SET active=? WHERE org_id=? AND id=?',active,a.orgId,uid);
      if(!active)run('DELETE FROM sessions WHERE user_id=?',uid);
      audit(a.orgId,a.id,'member.access-changed',uid,{active:input.active,role:m.role});
      return {id:uid,active:input.active};
    });
  }
  function addTeam(a,input){editor(a);const name=text(input.name,'team name',100),purpose=optional(input.purpose,'purpose',500),tid=id();
    return tx(()=>{if(one('SELECT 1 FROM teams WHERE org_id=? AND name=?',a.orgId,name))throw fail(409,'Team already exists');run('INSERT INTO teams VALUES (?,?,?,?,?)',tid,a.orgId,name,purpose,now());audit(a.orgId,a.id,'team.created',tid,{name,purpose});return {id:tid}})}
  function addDepartment(a,input){
    editor(a);const name=text(input.name,'department name',100),did=id();
    return tx(()=>{if(one('SELECT 1 FROM departments WHERE org_id=? AND name=?',a.orgId,name))throw fail(409,'Department already exists');
      run('INSERT INTO departments VALUES (?,?,?,?)',did,a.orgId,name,now());audit(a.orgId,a.id,'department.created',did,{name});return {id:did}});
  }
  function assignDepartment(a,input){
    editor(a);const tid=text(input.teamId,'team ID',36),did=input.departmentId||null;
    return tx(()=>{team(a,tid);if(did&&!one('SELECT 1 FROM departments WHERE org_id=? AND id=?',a.orgId,did))throw fail(404,'Department not found');
      const previous=one('SELECT department_id FROM department_teams WHERE org_id=? AND team_id=?',a.orgId,tid)?.department_id||null;
      if(previous===did)return {teamId:tid,departmentId:did};
      if(did)run('INSERT INTO department_teams VALUES (?,?,?) ON CONFLICT(org_id,team_id) DO UPDATE SET department_id=excluded.department_id',a.orgId,tid,did);
      else run('DELETE FROM department_teams WHERE org_id=? AND team_id=?',a.orgId,tid);
      audit(a.orgId,a.id,'department.team-assigned',tid,{before:previous,after:did});return {teamId:tid,departmentId:did}});
  }
  function recordField(a,tid,input){
    editor(a);return tx(()=>{
      const t=getTask(a,tid),version=number(input.version,'task revision',1,1e9);
      if(t.version!==version)throw fail(409,'Task changed; reload before recording a field comparison');
      const axis=choice(input.axis,W.AXES.map(x=>x[0]).filter(x=>x!=='output'),'dimension');
      const m={id:id(),taskId:tid,axis,version,day:safeDay(input.day),metric:text(input.metric,'measurement definition',160),plan:number(input.plan,'planned value',.000001,1e9,false),actual:number(input.actual,'observed value',0,1e9,false),unit:text(input.unit,'unit',80),direction:choice(input.direction,['higher','lower'],'direction'),reference:text(input.reference,'evidence reference',500)};
      if(m.day>W.kampalaDay()||!W.validMeasurement(m))throw fail(400,'Invalid or future measurement');
      run('INSERT INTO field_measurements VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',m.id,a.orgId,tid,a.id,axis,version,m.day,m.metric,m.plan,m.actual,m.unit,m.direction,m.reference,now());
      audit(a.orgId,a.id,'workfield.measurement-recorded',tid,m);return m;
    });
  }
  // Operations state weekly record (USER FRAMEWORK — PROVISIONAL): owners only, append-only, organization-scoped, audited.
  function recordAxisWeek(a,input){
    owner(a);const r={type:choice(input.type,['task group','project','file folder','team'],'scope type'),scope:text(input.scope,'scope',120),week:safeDay(input.week)};
    for(const f of R.FIELDS)r[f]=number(input[f],f,0,1e7,false);
    const bad=R.check([r]);if(bad.length)throw fail(400,bad[0].replace(/^Row 1: /,''));
    if(r.week>W.kampalaDay())throw fail(400,'That week has not started');
    const corrects=input.correctsId?text(input.correctsId,'corrected record',64):null,reason=optional(input.reason,'reason',500);
    if(corrects&&!reason.trim())throw fail(400,'A correction needs a reason');
    if(corrects&&!one('SELECT id FROM axis_weeks WHERE org_id=? AND id=?',a.orgId,corrects))throw fail(404,'Record to correct not found');
    if(!corrects&&one('SELECT id FROM axis_weeks WHERE org_id=? AND scope_type=? AND scope=? AND week=?',a.orgId,r.type,r.scope,r.week))throw fail(409,'This scope and week already has a record. Send a correction with a reason');
    return tx(()=>{const rid=id(),complete=input.complete===false?0:1;
      run('INSERT INTO axis_weeks VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',rid,a.orgId,r.type,r.scope,r.week,r.arrived,r.queued,r.active,r.held,r.capacity,r.queueAllowed,complete,reason,corrects,optional(input.source,'source',200)||'v2 server',a.id,now());
      audit(a.orgId,a.id,corrects?'axis-week.corrected':'axis-week.recorded',rid,{...r,complete:!!complete,corrects,reason});return {id:rid,...r,complete:!!complete}})}
  // Latest record for each scope and week (a correction replaces what it corrects); everyone in the organization can read.
  function axisWeeks(a){const rows=all('SELECT * FROM axis_weeks WHERE org_id=? ORDER BY created_at',a.orgId),gone=new Set(rows.map(r=>r.corrects_id).filter(Boolean));
    return rows.filter(r=>!gone.has(r.id)).map(r=>({id:r.id,type:r.scope_type,scope:r.scope,week:r.week,arrived:r.arrived,queued:r.queued,active:r.active,held:r.held,capacity:r.capacity,queueAllowed:r.queue_allowed,complete:!!r.complete,reason:r.reason,correctsId:r.corrects_id}))}
  function addProject(a,input){editor(a);const name=text(input.name,'project',120),objective=text(input.objective,'objective',1000),tid=team(a,input.teamId||null),pid=id();
    return tx(()=>{run('INSERT INTO projects VALUES (?,?,?,?,?,?)',pid,a.orgId,name,objective,tid,now());audit(a.orgId,a.id,'project.created',pid,{name,objective,teamId:tid});return {id:pid}})}
  function addTask(a,input){
    editor(a);project(a,input.projectId);const tid=id(),ts=now();
    const payload={projectId:input.projectId,name:text(input.name,'task',160),goal:text(input.goal,'goal',1000),ownerId:assigned(a,input.ownerId||null),kind:choice(input.kind,['routine','new'],'kind'),unit:text(input.unit,'output unit',80),target:number(input.target,'target',.000001,1e9,false),due:safeDay(input.due)};
    return tx(()=>{run('INSERT INTO tasks VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',tid,a.orgId,payload.projectId,payload.name,payload.goal,payload.ownerId,payload.kind,payload.unit,'Not started',0,0,payload.target,'[]',payload.due,1,ts,ts);audit(a.orgId,a.id,'task.created',tid,payload);return getTask(a,tid)});
  }
  function patchTask(a,tid,input){
    editor(a);return tx(()=>{
      const old=getTask(a,tid),v=number(input.version,'version',1,1e9);
      if(old.version!==v)throw fail(409,'Task changed; reload before editing');
      const status=choice(input.status,statuses,'status'),stage=number(input.stage,'stage',0,6),done=number(input.done,'completed quantity',0,1e9,false);
      if(!Array.isArray(input.missing)||input.missing.length>20)throw fail(400,'Invalid missing items');
      const missing=input.missing.map(x=>text(x,'missing item',200)),uid=assigned(a,input.ownerId||null);
      if(status==='Done'&&(stage!==6||done<old.target||missing.length))throw fail(400,'Done requires final stage, target quantity and no missing items');
      if(done<old.done&&typeof input.reason!=='string')throw fail(400,'A regression needs a reason');
      const reason=text(input.reason??'','change reason',500,1);
      run('UPDATE tasks SET status=?,stage=?,done=?,missing=?,owner_id=?,version=version+1,updated_at=? WHERE org_id=? AND id=? AND version=?',status,stage,done,JSON.stringify(missing),uid,now(),a.orgId,tid,v);
      audit(a.orgId,a.id,'task.updated',tid,{before:{status:old.status,stage:old.stage,done:old.done,missing:old.missing,ownerId:old.owner_id,version:v},after:{status,stage,done,missing,ownerId:uid,version:v+1},reason});
      return getTask(a,tid);
    });
  }
  function observations(a,tid){getTask(a,tid);return all('SELECT payload FROM observations WHERE org_id=? AND task_id=? ORDER BY rowid',a.orgId,tid).map(r=>JSON.parse(r.payload))}
  function record(a,tid,input){
    editor(a);return tx(()=>{
      const t=getTask(a,tid),kind=choice(input.kind,D.KINDS,'kind'),from=number(input.from,'origin stage',0,6),source=choice(input.source,D.SOURCES,'source'),event={version:D.VERSION,id:id(),orgId:a.orgId,taskId:tid,taskName:t.name,unit:t.unit,day:safeDay(input.day),recordedAt:now(),kind,source,from,to:kind==='handoff'?number(input.to,'destination stage',0,6):from,minutes:input.minutes??null,quantity:kind==='output'?input.quantity:null,reference:optional(input.reference,'reference',500),note:optional(input.note,'note',1000)};
      if(kind==='coverage'&&input.complete!==true)throw fail(400,'Confirm complete daily observations');
      try{D.append(observations(a,tid),event)}catch(e){throw fail(400,e.message)}
      run('INSERT INTO observations VALUES (?,?,?,?,?,?)',event.id,a.orgId,tid,a.id,JSON.stringify(event),event.recordedAt);
      audit(a.orgId,a.id,'observation.appended',event.id,event);return event;
    });
  }
  function addEvidence(a,tid,input){
    editor(a);getTask(a,tid);const eid=id(),title=text(input.title,'title',160),ref=text(input.reference,'source reference',500),note=optional(input.note,'note',1000);
    return tx(()=>{run('INSERT INTO evidence VALUES (?,?,?,?,?,?,?,?)',eid,a.orgId,tid,a.id,title,ref,note,now());audit(a.orgId,a.id,'evidence.recorded',eid,{taskId:tid,title,reference:ref,note});return {id:eid}});
  }
  function details(a,tid){return {task:getTask(a,tid),observations:observations(a,tid),evidence:all('SELECT * FROM evidence WHERE org_id=? AND task_id=? ORDER BY created_at DESC',a.orgId,tid),decisions:all('SELECT * FROM decisions WHERE org_id=? AND task_id=? ORDER BY created_at DESC',a.orgId,tid)}}
  function analytics(a,tid,input={}){
    const t=getTask(a,tid),source=choice(input.source??'reported',D.SOURCES,'source'),K=input.K===null||input.K===undefined?null:number(input.K,'K',.000001,1e9,false);
    let events;try{events=D.scope(observations(a,tid),{orgId:a.orgId,taskId:tid,unit:t.unit,source,from:input.from||'',to:input.to||''})}catch(e){throw fail(400,e.message)}
    const zLimit=t.kind==='new'?2.5:2,dLimit=t.kind==='new'?2.5:1.5;
    return {source,ledger,K,from:input.from||'',to:input.to||'',equalExposure:input.equalExposure===true,zLimit,dLimit,gauges:D.gauges(events,{ledger,K,zLimit,dLimit,equalExposure:input.equalExposure===true}),network:D.network(events),provenance:'USER_FRAMEWORK ledger; STANDARD residuals; ASSISTANT PROPOSAL tensors'};
  }
  function decide(a,tid,input){
    editor(a);return tx(()=>{
      const t=getTask(a,tid),decision=choice(input.decision,['hold','restructure','ready-for-review'],'decision'),reason=text(input.reason,'decision reason',1000),version=number(input.version,'version',1,1e9);
      if(version!==t.version)throw fail(409,'Task changed; review current state');
      if(decision==='ready-for-review'&&(!I.closureReady(t)||!one('SELECT 1 FROM evidence WHERE org_id=? AND task_id=?',a.orgId,tid)))throw fail(400,'Review readiness needs closure criteria and referenced evidence (not verified)');
      const did=id();run('INSERT INTO decisions VALUES (?,?,?,?,?,?,?,?)',did,a.orgId,tid,a.id,decision,reason,version,now());
      audit(a.orgId,a.id,'review.recorded',did,{taskId:tid,decision,reason,version});return {id:did};
    });
  }
  function auditView(a){return {check:verifyAudit(a.orgId),records:all('SELECT seq,ts,actor,action,entity,prev,hash FROM audit WHERE org_id=? ORDER BY seq DESC LIMIT 100',a.orgId)}}
  return {db,provision,login,authenticate,logout,overview,invite,accept,memberStatus,addTeam,addDepartment,assignDepartment,recordField,recordAxisWeek,axisWeeks,addProject,addTask,patchTask,record,addEvidence,details,analytics,decide,auditView,
    assistantAudit:(a,tid,provider)=>tx(()=>audit(a.orgId,a.id,'assistant.request',tid,{provider})),close:()=>db.close()};
}
module.exports={createStore,STAGES,ledger};
