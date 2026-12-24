// Shared same-tab synthetic state. The event chain, not a cached metric, is authoritative.
// Neither a URL nor a saved summary is accepted as operational evidence.
import {demoLedger} from './scenarios.mjs';
import {GATES,learningManifest,summarizeImport} from './core.mjs';
export const KEY='rei-portal-synthetic-session-v1',LEGACY_KEY='rei-portal-legacy-snapshot-v1';
const LIMIT=1500,MAX_BYTES=2*1024*1024;
export async function readSession(storage){
 const raw=storage.getItem(KEY);if(!raw)return null;
 if(raw.length>MAX_BYTES)throw Error('Synthetic session too large; export then restart');
 const s=JSON.parse(raw);if(s.version!==1||!['hotel','engineering'].includes(s.sector)||!Array.isArray(s.events)||s.events.length>LIMIT)throw Error('Unsupported synthetic session');
 const ledger=await demoLedger(s.sector,s.events);
 if(!ledger.scenario.workflow.tasks.some(t=>t.id===s.taskId))throw Error('Unknown session task');
 return {ledger,sector:s.sector,taskId:s.taskId};
}
export function writeSession(storage,ledger,sector,taskId){
 if(ledger.origin!=='SYNTHETIC'||ledger.orgId!=='demo-'+sector||!ledger.scenario.workflow.tasks.some(t=>t.id===taskId))throw Error('Invalid synthetic context');
 const raw=JSON.stringify({version:1,sector,taskId,events:ledger.events});if(ledger.events.length>LIMIT||raw.length>MAX_BYTES)throw Error('Session limit; export evidence before restarting');
 storage.setItem(KEY,raw);
}
export function clearSession(storage){storage.removeItem(KEY)}
export function nextAction(ledger,taskId){
 const s=ledger.state,r=s.runs['run-1'],w=ledger.scenario.workflow,t=w.tasks.find(t=>t.id===taskId),x=r?.tasks[taskId];
 if(!r)return {label:'Approve rule and workflow',anchor:'standards',checkpoint:'12 — review prerequisites'};
 if(!x)return {label:'Select a task',anchor:'accomplishment',checkpoint:'4 — identify'};
 const rules=t.gates[Math.min(3,x.gate)].rules;
 if(rules.some(k=>!s.rules[k]?.approved||s.rules[k]?.retired))return {label:'Hold: review unavailable rule',anchor:'standards',checkpoint:'12 — restructure'};
 if(x.status==='complete')return {label:'Preserve reviewed result or select next task',anchor:'audit-trail',checkpoint:'36 — review simulated result'};
 if(t.after.some(k=>r.tasks[k].status!=='complete'))return {label:'Complete required predecessor tasks',anchor:'accomplishment',checkpoint:'12 — blocked'};
 if(x.status==='ready'){if(w.tasks.some(o=>o.id!==t.id&&r.tasks[o.id].status==='running'&&o.gates[r.tasks[o.id].gate].dept===t.gates[x.gate].dept))return {label:'Wait: department lane is occupied',anchor:'accomplishment',checkpoint:'12 — capacity blocked'};return {label:'Start '+GATES[x.gate]+' gate',anchor:'accomplishment',checkpoint:'16 — simulated readiness'}};
 if(x.status==='running')return {label:'Submit gate evidence',anchor:'accomplishment',checkpoint:'16 — execution'};
 return {label:'Independent evidence review',anchor:'accomplishment',checkpoint:'16 — review'};
}
export function projectSession(ledger,taskId){
 const s=ledger.state,w=ledger.scenario.workflow,r=s.runs['run-1'],t=w.tasks.find(t=>t.id===taskId);if(!t)throw Error('Unknown task');
 const x=r?.tasks[taskId],all=r?Object.values(r.tasks):[],accepted=x?.evidence.filter(e=>e.status==='accepted')??[],rejected=x?.evidence.filter(e=>e.status==='rejected')??[],outcome=accepted.find(e=>e.gate===3),timed=accepted.filter(e=>e.measure.elapsedMinutes!==null);
 const plannedMinutes=t.gates.reduce((n,g)=>n+g.blocks,0)*w.blockMinutes;
 const acceptedPlanMinutes=accepted.reduce((n,e)=>n+t.gates[e.gate].blocks*w.blockMinutes,0);
 const reviewedMinutes=timed.length?timed.reduce((n,e)=>n+e.measure.elapsedMinutes,0):null;
 const comparablePlanMinutes=timed.length?timed.reduce((n,e)=>n+t.gates[e.gate].blocks*w.blockMinutes,0):null;
 const m=learningManifest(s),imports=Object.values(s.imports).filter(v=>v.status==='reviewed'),plans=Object.values(s.plans),plan=plans.at(-1);
 // A later event may invalidate plan assumptions. Do not present it as the current plan.
 const planFresh=!!plan&&ledger.events.at(-1)?.type==='recordPlan'&&ledger.events.at(-1)?.payload.id===plan.id;
 return {provenance:'SYNTHETIC · LAB ONLY',orgId:s.orgId,workflowId:w.id,workflowTitle:w.title,taskId,taskTitle:t.title,sourceHead:s.head,seq:s.seq,ruleIds:[...new Set(t.gates.flatMap(g=>g.rules))],rules:t.gates.flatMap(g=>g.rules).every(k=>s.rules[k]?.approved&&!s.rules[k]?.retired),gate:x?.gate??0,gateName:x?.gate===4?'All accepted':GATES[x?.gate??0],status:x?.status??'draft',complete:all.filter(y=>y.status==='complete').length,total:w.tasks.length,acceptedGates:all.reduce((n,y)=>n+y.gate,0),totalGates:w.tasks.length*4,rejected:rejected.length,plannedMinutes,acceptedPlanMinutes,reviewedMinutes,comparablePlanMinutes,varianceMinutes:reviewedMinutes===null?null:reviewedMinutes-comparablePlanMinutes,timedGates:timed.length,acceptedAttempts:accepted.length,acceptedOutput:outcome?.measure.accepted??null,attemptedOutput:outcome?.measure.attempted??null,unit:t.unit,evidence:accepted.map(e=>({id:e.id,sha256:e.sha256,gate:GATES[e.gate]})),learningCount:m.observations.length,calibrationCount:m.calibrations.length,reviewedImports:imports.length,metrics:imports.flatMap(i=>summarizeImport(i).filter(v=>v.taskId===taskId).map(v=>({...v,importId:i.id}))),plan:plan?{cost:plan.score.cost,finish:plan.score.finish,modelId:plan.modelId,sourceHead:plan.snapshotHash,fresh:planFresh}:null,next:nextAction(ledger,taskId)};
}
const finite=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
const AXES=['objective','scope','output','process','quality','time','capacity','resources','coordination','evidence','risk'];
function sanitizeDiagnostics(d){
 if(!d)return null;const axes=AXES.map(id=>({id,score:typeof d.axes?.[id]?.score==='number'&&d.axes[id].score>=0&&d.axes[id].score<=100?d.axes[id].score:null}));
 const net=d.network;let dynamics=null;
 if(net&&Array.isArray(net.channels)&&net.channels.length>0&&net.channels.length<=12&&net.channels.every(x=>typeof x==='string'&&x.length<=30)){
  const valid=t=>Array.isArray(t)&&t.length===7&&t.every(r=>Array.isArray(r)&&r.length===7&&r.every(c=>Array.isArray(c)&&c.length===net.channels.length&&c.every(v=>Number.isFinite(v)&&v>=0)));
  if(['L','G','B','measured'].every(k=>valid(net[k])))dynamics={source:d.source==='simulation'?'simulation':'reported',unit:String(d.dynamicsUnit??'').slice(0,100),window:'all recorded dates for selected task / unit',total:finite(net.total),timed:finite(net.timed),transfers:finite(net.transfers),rhoBack:finite(net.rhoBack),channels:[...net.channels],L:net.L,G:net.G,B:net.B,measured:net.measured};
 }
 return {fieldVersion:String(d.fieldVersion??'').slice(0,40),axes,dynamicsVersion:String(d.dynamicsVersion??'').slice(0,40),dynamics,plannedWVU:finite(d.plannedWVU),estimatedWVU:finite(d.estimatedWVU),plannedHours:finite(d.plannedHours)};
}
export function writeLegacy(storage,snapshot){
 // Explicit opt-in, only from local legacy task. No evidence, credentials, owner or user info.
 if(typeof snapshot.taskId!=='string'||!snapshot.taskId||typeof snapshot.title!=='string'||snapshot.title.length>500)throw Error('Invalid task snapshot');
 const safe={version:1,origin:'LOCAL_DRAFT',recordedAt:new Date().toISOString(),taskId:snapshot.taskId.slice(0,100),title:snapshot.title,unit:String(snapshot.unit??'').slice(0,100),status:String(snapshot.status??'').slice(0,100),step:finite(snapshot.step),done:finite(snapshot.done),target:finite(snapshot.target),gainEstimate:finite(snapshot.gainEstimate),cost:finite(snapshot.cost),netEstimate:finite(snapshot.netEstimate),sample:snapshot.sample===true,diagnostics:sanitizeDiagnostics(snapshot.diagnostics)};
 storage.setItem(LEGACY_KEY,JSON.stringify(safe));return safe;
}
export function readLegacy(storage){const raw=storage.getItem(LEGACY_KEY);if(!raw)return null;const v=JSON.parse(raw);if(v.version!==1||v.origin!=='LOCAL_DRAFT'||typeof v.taskId!=='string'||typeof v.title!=='string')throw Error('Invalid legacy snapshot');return v}
