// REI evidence integration v0.1. Deterministic domain projection; external authenticated actor context required.
export const VERSION='rei-evidence-v0.1';
export const GATES=['Input','Process','Output','Exchange'];
export const ORIGINS=['SYNTHETIC','OBSERVED'];
const ID=/^[A-Za-z0-9_.:-]{1,100}$/;
const HEX=/^[0-9a-f]{64}$/;
export const assert=(ok,msg)=>{if(!ok)throw new Error(msg)};
const id=(x,n='identifier')=>{assert(typeof x==='string'&&ID.test(x),'Invalid '+n);return x};
const text=(x,n)=>{assert(typeof x==='string'&&x.trim().length>0&&x.length<=500,'Invalid '+n);return x.trim()};
const integer=(x,min,max,n)=>{assert(Number.isInteger(x)&&x>=min&&x<=max,'Invalid '+n);return x};
const num=(x,min,max,n)=>{assert(typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max,'Invalid '+n);return x};
const list=(x,n)=>{assert(Array.isArray(x)&&x.length<=100,'Invalid '+n);return x};
const unique=(x,n)=>{assert(new Set(x).size===x.length,'Duplicate '+n);return x};
const own=(o,k)=>Object.hasOwn(o,k);
const map=()=>Object.create(null);
const clone=x=>JSON.parse(JSON.stringify(x));
export function canonical(x){
 if(x===null||typeof x==='string'||typeof x==='boolean')return JSON.stringify(x);
 if(typeof x==='number'){assert(Number.isFinite(x),'Nonfinite JSON');return JSON.stringify(x)}
 if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';
 assert(typeof x==='object'&&x!==null,'Unsupported JSON');
 return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
}
export async function digest(value){
 const bytes=new TextEncoder().encode(typeof value==='string'?value:canonical(value));
 const h=await globalThis.crypto.subtle.digest('SHA-256',bytes);
 return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
function requireRole(a,...roles){assert(a&&roles.includes(a.role),'Actor role not authorized');id(a.id,'actor')}
function dateTime(x){assert(typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x)&&new Date(x).toISOString()===x,'Invalid UTC timestamp');return x}
function date(x){assert(typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&new Date(x+'T00:00:00.000Z').toISOString().slice(0,10)===x,'Invalid local date');return x}
function fields(p,req,opt=[]){assert(p&&typeof p==='object'&&!Array.isArray(p),'Payload must be object');for(const k of req)assert(own(p,k),'Missing '+k);for(const k of Object.keys(p))assert(req.includes(k)||opt.includes(k),'Unknown field '+k)}
export function empty(orgId,origin){id(orgId,'organization');assert(ORIGINS.includes(origin),'Invalid origin');return {orgId,origin,version:VERSION,rules:map(),workflows:map(),runs:map(),imports:map(),plans:map(),models:map(),seq:0,head:'0'.repeat(64)}}
function get(m,k,n){id(k,n);assert(own(m,k),'Unknown '+n+': '+k);return m[k]}
function activeRules(state,ids){for(const k of ids){const r=get(state.rules,k,'rule version');assert(r.approved&&!r.retired,'Unapproved or retired rule: '+k)}}
function validateWorkflow(s,p){
 fields(p,['id','title','sector','blockMinutes','tasks']);id(p.id);text(p.title,'workflow title');assert(['hotel','engineering'].includes(p.sector),'Unknown sector');integer(p.blockMinutes,1,1440,'block minutes');
 const tasks=list(p.tasks,'tasks');assert(tasks.length>=1&&tasks.length<=10,'Guide supports 1–10 tasks');const tmap=new Map;
 for(const t of tasks){fields(t,['id','title','duty','priority','unit','owner','receiver','after','gates']);id(t.id);assert(!tmap.has(t.id),'Duplicate task');tmap.set(t.id,t);text(t.title,'task title');assert(typeof t.duty==='string'&&/^\d\d-\d{4}\.\d\d#\d+$/.test(t.duty),'Invalid O*NET duty code');text(t.unit,'unit');integer(t.priority,1,3,'priority');id(t.owner);id(t.receiver);assert(t.owner!==t.receiver,'Independent receiver required');unique(list(t.after,'dependencies'),'dependency');assert(t.gates.length===4,'Four gates required');
  for(const g of t.gates){fields(g,['dept','blocks','evidenceKind','rules']);text(g.dept,'department');integer(g.blocks,1,12,'blocks');id(g.evidenceKind,'evidence type');unique(list(g.rules,'rules'),'rule');assert(g.rules.length>0,'Explicit rule reference required');for(const r of g.rules)get(s.rules,r,'rule version')}
  assert(t.gates[2].dept!==t.gates[3].dept,'Output and exchange departments must differ');
 }
 assert(new Set(tasks.flatMap(t=>t.gates.map(g=>g.dept))).size<=6,'Guide supports at most 6 departments');
 const visiting=new Set(),seen=new Set();function dfs(t){assert(tmap.has(t),'Unknown dependency: '+t);assert(!visiting.has(t),'Dependency cycle');if(seen.has(t))return;visiting.add(t);for(const d of tmap.get(t).after)dfs(d);visiting.delete(t);seen.add(t)}
 for(const t of tasks)dfs(t.id);
}
function runTask(s,p){const r=get(s.runs,p.runId,'run');const w=get(s.workflows,r.workflowId,'workflow');const t=w.tasks.find(t=>t.id===p.taskId);assert(t,'Unknown task in run');const state=get(r.tasks,t.id,'task state');assert(state.gate<4,'Task already accepted');return {r,w,t,state,g:t.gates[state.gate]}}
function prerequisites(r,t){assert(t.after.every(dep=>r.tasks[dep].gate===4),'Prerequisite not accepted')}
function verifyRuleChecks(s,g,checks){unique(list(checks,'rule checks'),'rule check');assert(canonical([...checks].sort())===canonical([...g.rules].sort()),'All applicable gate rules require reviewer decision');activeRules(s,g.rules)}
function validateEvidence(p,g,t,s){fields(p,['id','kind','sha256','sourceRef','measure','ruleChecks']);id(p.id,'evidence id');assert(p.kind===g.evidenceKind,'Wrong evidence type');assert(typeof p.sha256==='string'&&HEX.test(p.sha256),'Evidence SHA-256 required');id(p.sourceRef,'evidence reference');fields(p.measure,['unit','attempted','accepted','elapsedMinutes']);assert(p.measure.unit===t.unit,'Unit mismatch');integer(p.measure.attempted,0,1e7,'attempted units');if(p.measure.accepted!==null)integer(p.measure.accepted,0,p.measure.attempted,'accepted units');if(p.measure.elapsedMinutes!==null)num(p.measure.elapsedMinutes,0,1e7,'elapsed minutes');verifyRuleChecks(s,g,p.ruleChecks)}
// Events represent decisions, not actual independent inspection of a document. Bytes are checked by the capture boundary.
function apply(s,e){
 assert(e.orgId===s.orgId&&e.origin===s.origin,'Tenant or origin mismatch');const a=e.actor,p=e.payload;id(e.commandId,'command id');dateTime(e.at);
 switch(e.type){
 case 'registerRule':{
  requireRole(a,'admin');fields(p,['id','reference','edition','authority','sourceUrl','scope']);id(p.id);assert(!own(s.rules,p.id),'Rule version exists');text(p.reference,'reference');text(p.edition,'edition');assert(['internal','standard','contract','law'].includes(p.authority),'Unknown authority');const u=new URL(p.sourceUrl);assert(u.protocol==='https:'&&!u.username&&!u.password,'HTTPS reference required');text(p.scope,'scope');s.rules[p.id]={...clone(p),createdBy:a.id,approved:false,retired:false};break;
 }
 case 'approveRule':{
  requireRole(a,'reviewer');fields(p,['id','reviewRef','reviewHash']);assert(HEX.test(p.reviewHash),'Review evidence hash required');const r=get(s.rules,p.id,'rule');assert(!r.approved&&!r.retired&&r.createdBy!==a.id,'Rule requires independent review');id(p.reviewRef,'review evidence');r.approved=true;r.reviewedBy=a.id;r.reviewRef=p.reviewRef;r.reviewHash=p.reviewHash;break;
 }
 case 'retireRule':{
  requireRole(a,'reviewer');fields(p,['id','reason']);const r=get(s.rules,p.id,'rule');assert(r.approved&&!r.retired,'Rule unavailable');text(p.reason,'reason');r.retired=true;break;
 }
 case 'registerWorkflow':{
  requireRole(a,'admin');validateWorkflow(s,p);assert(!own(s.workflows,p.id),'Workflow version exists');s.workflows[p.id]={...clone(p),createdBy:a.id,approved:false};break;
 }
 case 'approveWorkflow':{
  requireRole(a,'reviewer');fields(p,['id','reviewRef','reviewHash']);assert(HEX.test(p.reviewHash),'Review evidence hash required');const w=get(s.workflows,p.id,'workflow');assert(!w.approved&&w.createdBy!==a.id,'Independent workflow approval required');activeRules(s,w.tasks.flatMap(t=>t.gates.flatMap(g=>g.rules)));id(p.reviewRef,'review evidence');w.approved=true;w.reviewedBy=a.id;w.reviewRef=p.reviewRef;w.reviewHash=p.reviewHash;break;
 }
 case 'openRun':{
  requireRole(a,'operator','admin');fields(p,['id','workflowId','site','localDate']);id(p.id);id(p.site);date(p.localDate);assert(!own(s.runs,p.id),'Run exists');assert(!Object.values(s.runs).some(r=>Object.values(r.tasks).some(t=>t.status!=='complete')),'One active run per organization in pilot');const w=get(s.workflows,p.workflowId,'workflow');assert(w.approved,'Workflow not approved');activeRules(s,w.tasks.flatMap(t=>t.gates.flatMap(g=>g.rules)));const tasks=map();for(const t of w.tasks)tasks[t.id]={gate:0,status:'ready',attempt:0,evidence:[],accepted:[]};s.runs[p.id]={...clone(p),openedBy:a.id,tasks};break;
 }
 case 'startGate':{
  requireRole(a,'operator');fields(p,['runId','taskId']);const {r,w,t,state,g}=runTask(s,p);assert(a.id===t.owner,'Not assigned owner');assert(state.status==='ready','Gate not ready');prerequisites(r,t);activeRules(s,g.rules);
  for(const other of w.tasks){const x=r.tasks[other.id];if(x.status==='running')assert(other.gates[x.gate].dept!==g.dept,'Department lane already occupied')}
  state.status='running';state.attempt++;state.startedAt=e.at;break;
 }
 case 'submitGate':{
  requireRole(a,'operator');fields(p,['runId','taskId','evidence']);const {r,t,state,g}=runTask(s,p);assert(a.id===t.owner&&state.status==='running','Only assigned running owner may submit');prerequisites(r,t);validateEvidence(p.evidence,g,t,s);assert(e.at>=state.startedAt,'Timestamp precedes start');assert(!Object.values(s.runs).some(run=>Object.values(run.tasks).some(x=>x.evidence.some(v=>v.id===p.evidence.id))),'Duplicate evidence id');state.evidence.push({...clone(p.evidence),gate:state.gate,attempt:state.attempt,submittedBy:a.id,submittedAt:e.at,startedAt:state.startedAt,status:'submitted'});state.status='submitted';break;
 }
 case 'reviewGate':{
  requireRole(a,'reviewer');fields(p,['runId','taskId','evidenceId','decision','reason','ruleChecks']);const {r,t,state,g}=runTask(s,p);assert(a.id===t.receiver&&a.id!==t.owner&&state.status==='submitted','Only assigned independent receiver may review');prerequisites(r,t);const v=state.evidence.at(-1);assert(v.id===p.evidenceId&&v.status==='submitted'&&v.submittedBy!==a.id,'Evidence must be current and independently reviewed');assert(e.at>=v.submittedAt,'Review precedes submission');assert(['accept','reject'].includes(p.decision),'Invalid decision');text(p.reason,'review reason');if(p.decision==='accept')verifyRuleChecks(s,g,p.ruleChecks);else assert(Array.isArray(p.ruleChecks)&&p.ruleChecks.length===0,'Reject with no verified checks');Object.assign(v,{status:p.decision==='accept'?'accepted':'rejected',reviewedBy:a.id,reviewedAt:e.at,reason:p.reason});if(p.decision==='accept'){state.accepted.push({evidenceId:v.id,gate:state.gate});state.gate++;state.status=state.gate===4?'complete':'ready'}else state.status='ready';break;
 }
 case 'stageImport':{
  requireRole(a,'operator','admin');fields(p,['id','dataHash','sourceRef','sourceHash','rows','coverage','workflowId']);id(p.sourceRef,'source artifact');assert(HEX.test(p.sourceHash),'Invalid source artifact hash');id(p.id);assert(!own(s.imports,p.id),'Import exists');assert(HEX.test(p.dataHash),'Invalid import hash');const w=get(s.workflows,p.workflowId,'workflow');assert(w.approved,'Workflow not approved');validateImport(p.rows,p.coverage,w);for(const x of Object.values(s.imports)){if(x.status==='rejected')continue;assert(x.dataHash!==p.dataHash,'Duplicate import digest');const existing=new Set(x.rows.map(r=>r.id));assert(!p.rows.some(r=>existing.has(r.id)),'Observation already imported');const keys=new Set(x.coverage.map(c=>canonical([c.date,c.site,c.taskId,c.gate])));assert(!p.coverage.some(c=>keys.has(canonical([c.date,c.site,c.taskId,c.gate]))),'Overlapping observation coverage')}s.imports[p.id]={...clone(p),submittedBy:a.id,status:'pending'};break;
 }
 case 'reviewImport':{
  requireRole(a,'reviewer');fields(p,['id','dataHash','decision','reason']);const x=get(s.imports,p.id,'import');assert(x.status==='pending'&&x.submittedBy!==a.id&&p.dataHash===x.dataHash,'Import review must be independent and hash-bound');assert(['approve','reject'].includes(p.decision),'Invalid import decision');text(p.reason,'reason');const w=get(s.workflows,x.workflowId,'workflow');activeRules(s,w.tasks.flatMap(t=>t.gates.flatMap(g=>g.rules)));x.status=p.decision==='approve'?'reviewed':'rejected';x.reviewedBy=a.id;x.reason=p.reason;break;
 }
 case 'registerModel':{
  requireRole(a,'admin');fields(p,['id','sha256','artifactRef','method']);id(p.id);assert(!own(s.models,p.id)&&HEX.test(p.sha256),'Model exists or hash invalid');id(p.artifactRef);text(p.method,'method');s.models[p.id]={...clone(p),registeredBy:a.id,status:'REGISTERED_NOT_VALIDATED'};break;
 }
 case 'recordPlan':{
  requireRole(a,'operator','admin');fields(p,['id','runId','snapshotHash','modelId','modelHash','result']);id(p.id);assert(!own(s.plans,p.id),'Plan exists');assert(p.snapshotHash===s.head,'Stale plan snapshot');const model=get(s.models,p.modelId,'model');assert(model.sha256===p.modelHash,'Model artifact mismatch');const board=compileBoard(s,p.runId);const score=validatePlan(board,p.result);s.plans[p.id]={...clone(p),score,status:'advisory',recordedBy:a.id};break;
 }
 default:throw new Error('Unknown command '+e.type);
 }
 s.seq=e.seq;s.head=e.hash;return s;
}
export async function replay(orgId,origin,events){
 const s=empty(orgId,origin);const commands=new Set();let lastAt='';
 for(const e of events){assert(e.at>=lastAt,'Event time regression');lastAt=e.at;assert(e.seq===s.seq+1&&e.previousHash===s.head,'Broken sequence or hash chain');assert(!commands.has(e.commandId),'Duplicate command id');commands.add(e.commandId);const {hash,...body}=e;assert(hash===await digest(body),'Event hash mismatch');if(e.type==='stageImport')assert(e.payload.dataHash===await digest({rows:e.payload.rows,coverage:e.payload.coverage}),'Import digest mismatch');apply(s,e)}
 return s;
}
export async function append({orgId,origin,events,actor,command,at=new Date().toISOString()}){
 const s=await replay(orgId,origin,events);fields(command,['id','type','payload','expectedHead']);id(command.id);id(actor.id);assert(['admin','operator','reviewer','learner'].includes(actor.role),'Unknown actor role');const existing=events.find(e=>e.commandId===command.id);
 if(existing){assert(existing.actor.id===actor.id&&existing.type===command.type&&canonical(existing.payload)===canonical(command.payload),'Idempotency conflict');return {event:existing,state:s,duplicate:true}}
 assert(command.expectedHead===s.head,'Stale ledger head');if(events.length)assert(at>=events.at(-1).at,'Event time regression');dateTime(at);
 const body={orgId,origin,seq:s.seq+1,previousHash:s.head,at,actor:{id:actor.id,role:actor.role},commandId:command.id,type:command.type,payload:clone(command.payload)};
 if(body.type==='stageImport')assert(body.payload.dataHash===await digest({rows:body.payload.rows,coverage:body.payload.coverage}),'Import digest mismatch');const event={...body,hash:await digest(body)};apply(s,event);return {event,state:s,duplicate:false};
}
export function compileBoard(s,runId){
 const r=get(s.runs,runId,'run'),w=get(s.workflows,r.workflowId,'workflow');assert(w.approved,'Unapproved workflow');activeRules(s,w.tasks.flatMap(t=>t.gates.flatMap(g=>g.rules)));
 return w.tasks.map(t=>{const x=r.tasks[t.id];assert(['ready','complete'].includes(x.status),'Plan only at measured gate boundaries; running/submitted work requires reviewed remaining time');return {id:t.id,title:t.title,priority:t.priority,after:[...t.after],step:x.gate,remaining:0,gates:t.gates.map(g=>({dept:g.dept,blocks:g.blocks}))}})
}
export function validatePlan(board,result){
 fields(result,['rows','cost','finish'],['atLeast','proven','gap','ruleCost','by','next']);assert(Array.isArray(result.rows),'Plan rows required');const expected=new Map(board.flatMap(t=>t.gates.map((g,i)=>[t.id+':'+GATES[i],{t,g,i}]).slice(t.step)));const done=new Map(board.filter(t=>t.step===4).map(t=>[t.id,0]));const dept=new Map(),rowMap=new Map();
 for(const r of result.rows){const k=r.taskId+':'+r.gate;assert(expected.has(k)&&!rowMap.has(k),'Unknown, duplicate or completed plan gate');const {g}=expected.get(k);assert(r.dept===g.dept&&Number.isInteger(r.start)&&r.start>=0&&r.end===r.start+g.blocks,'Invalid gate timing or department');rowMap.set(k,r);(dept.get(r.dept)||dept.set(r.dept,[]).get(r.dept)).push(r)}
 assert(rowMap.size===expected.size,'Plan omitted unfinished gate');for(const t of board){let last=0;if(t.step===4)continue;for(let i=t.step;i<4;i++){const r=rowMap.get(t.id+':'+GATES[i]);assert(r.start>=last,'Task gate order invalid');last=r.end}done.set(t.id,last)}
 for(const t of board){if(t.step===4)continue;const first=rowMap.get(t.id+':'+GATES[t.step]);for(const dep of t.after){assert(done.has(dep)&&first.start>=done.get(dep),'Plan violates prerequisite')}}
 for(const rows of dept.values()){rows.sort((a,b)=>a.start-b.start);for(let i=1;i<rows.length;i++)assert(rows[i].start>=rows[i-1].end,'Department lane overlap')}
 const cost=board.reduce((n,t)=>n+t.priority*done.get(t.id),0),finish=Math.max(0,...done.values());assert(result.cost===cost&&result.finish===finish,'Plan objective or finish mismatch');if(result.atLeast!==undefined)assert(Number.isFinite(result.atLeast)&&result.atLeast>=0&&result.atLeast<=cost,'Invalid reported bound');return {cost,finish,validFeasible:true,optimality:'UNVERIFIED_EXTERNAL_CLAIM',reportedLowerBound:result.atLeast??null}
}
// Strict intake: explicit gate/day/site coverage; unknown outcome and duration remain null.
export function validateImport(rows,coverage,w){
 assert(Array.isArray(rows)&&rows.length<=5000&&Array.isArray(coverage)&&coverage.length<=5000&&coverage.length>0,'Import limits or missing coverage');const byTask=new Map(w.tasks.map(t=>[t.id,t]));const covers=new Map(),ids=new Set();
 for(const c of coverage){fields(c,['date','site','taskId','gate','status','minutes']);date(c.date);id(c.site);assert(byTask.has(c.taskId)&&GATES.includes(c.gate),'Unknown coverage task/gate');assert(['observed','missing','closed'].includes(c.status),'Invalid coverage status');integer(c.minutes,0,1440,'exposure');assert(c.status==='closed'?c.minutes===0:c.minutes>0,'Exposure mismatch');const k=canonical([c.date,c.site,c.taskId,c.gate]);assert(!covers.has(k),'Duplicate coverage');covers.set(k,c)}
 for(const r of rows){fields(r,['id','date','site','taskId','gate','unit','attempted','accepted','timedUnits','elapsedMinutes']);id(r.id);assert(!ids.has(r.id),'Duplicate observation');ids.add(r.id);date(r.date);id(r.site);const t=byTask.get(r.taskId),c=covers.get(canonical([r.date,r.site,r.taskId,r.gate]));assert(t&&c?.status==='observed','Observation lacks declared observed coverage');assert(r.unit===t.unit,'Observation unit mismatch');integer(r.attempted,0,1e7,'attempted');if(r.accepted!==null)integer(r.accepted,0,r.attempted,'accepted');assert((r.timedUnits===null)===(r.elapsedMinutes===null),'Unknown timing pair');if(r.timedUnits!==null){integer(r.timedUnits,1,r.attempted,'timed units');num(r.elapsedMinutes,0,1e7,'elapsed minutes')}}
}
export function summarizeImport(x){
 assert(x.status==='reviewed','Import not independently reviewed');const m=new Map();
 const key=r=>canonical([r.site,r.taskId,r.gate]);for(const c of x.coverage){const k=key(c);if(!m.has(k))m.set(k,{site:c.site,taskId:c.taskId,gate:c.gate,observedHours:0,missingDays:0,closedDays:0,attempts:0,knownAttempts:0,accepted:0,timedUnits:0,elapsedMinutes:0});const v=m.get(k);if(c.status==='observed')v.observedHours+=c.minutes/60;else if(c.status==='missing')v.missingDays++;else v.closedDays++}
 for(const r of x.rows){const v=m.get(key(r));v.attempts+=r.attempted;if(r.accepted!==null){v.knownAttempts+=r.attempted;v.accepted+=r.accepted}if(r.timedUnits!==null){v.timedUnits+=r.timedUnits;v.elapsedMinutes+=r.elapsedMinutes}}
 return [...m.values()].map(v=>({...v,rate:v.observedHours?v.attempts/v.observedHours:null,acceptanceRate:v.knownAttempts?v.accepted/v.knownAttempts:null,minutesPerTimedUnit:v.timedUnits?v.elapsedMinutes/v.timedUnits:null}));
}
export function learningManifest(s){
 const observations=[],calibrations=[];for(const r of Object.values(s.runs)){const w=s.workflows[r.workflowId];if(!w.approved||w.tasks.some(t=>t.gates.some(g=>g.rules.some(k=>!s.rules[k].approved||s.rules[k].retired))))continue;for(const t of w.tasks){const x=r.tasks[t.id];if(x.status!=='complete')continue;for(const e of x.evidence){if(!['accepted','rejected'].includes(e.status))continue;observations.push({runId:r.id,workflowId:w.id,site:r.site,localDate:r.localDate,taskId:t.id,duty:t.duty,gate:GATES[e.gate],attempt:e.attempt,decision:e.status,measure:clone(e.measure),evidenceId:e.id,evidenceHash:e.sha256,rules:[...e.ruleChecks],reviewedAt:e.reviewedAt,groupKey:canonical([s.orgId,w.id,r.site]),targetKind:'reviewed_gate_outcome_not_exact_cost'})}}}
 for(const x of Object.values(s.imports)){const w=s.workflows[x.workflowId];if(x.status==='reviewed'&&w.tasks.every(t=>t.gates.every(g=>g.rules.every(k=>s.rules[k].approved&&!s.rules[k].retired))))calibrations.push({importId:x.id,workflowId:x.workflowId,hash:x.dataHash,sourceRef:x.sourceRef,sourceHash:x.sourceHash,metrics:summarizeImport(x),targetKind:'reviewed_aggregate_observation_not_gate_acceptance'})}
 return {version:VERSION,orgId:s.orgId,sourceHead:s.head,origin:s.origin,eligibility:s.origin==='SYNTHETIC'?'LAB_ONLY':'REVIEWED_CANDIDATE_REQUIRES_DATASET_APPROVAL',exactQLabels:0,observations,calibrations,notes:'Group by organization/workflow/site and held-out time; human dataset approval required; hash is tamper evidence, not truth.'};
}
