import {append,digest,compileBoard,GATES,validatePlan,replay,canonical} from './core.mjs';
export const ACTORS={admin:{id:'demo-admin',role:'admin'},operator:{id:'demo-operator',role:'operator'},reviewer:{id:'demo-reviewer',role:'reviewer'}};
const hotel=[
 ['linen','Issue linen','37-2012.00#9560','linen_set','Housekeeping',[]],
 ['fault','Inspect reported fault','49-9071.00#3024','job','Maintenance',[]],
 ['clean','Clean and reset room','37-2012.00#9561','room','Housekeeping',['linen','fault']],
 ['reservation','Confirm reservation','43-4081.00#2620','reservation','Front office',[]],
 ['hygiene','Record food hygiene check','35-2014.00#18723','check','Kitchen',[]],
 ['release','Review room release','43-4081.00#2622','room','Front office',['clean','reservation']]
];
const engineering=[
 ['brief','Review design inputs','11-9041.00#20171','review','Design',[]],
 ['structure','Review structural calculation','17-2051.00#147','calculation','Structures',['brief']],
 ['electrical','Develop electrical design','17-2071.00#1348','drawing','Services',['brief']],
 ['mechanical','Review mechanical design','17-2141.00#20733','review','Services',['brief']],
 ['drawing','Draft coordinated drawing','17-3022.00#1462','drawing','Design',['structure','electrical','mechanical']],
 ['review','Review design changes','11-9041.00#20171','review','Quality',['drawing']]
];
export function scenario(sector){
 if(!['hotel','engineering'].includes(sector))throw Error('Unknown sector');
 const rows=sector==='hotel'?hotel:engineering;
 return {rule:{id:sector+'-evidence-v1',reference:'REI DEMO: local evidence and independent review',edition:'v1',authority:'internal',sourceUrl:'https://www.onetcenter.org/database.html',scope:'Synthetic evidence demonstration; O*NET occupational reference only, not a regulatory standard.'},
 workflow:{id:sector+'-workflow-v1',title:sector==='hotel'?'Hotel Buffalo · room turnover (synthetic)':'Multikonsults · design review (synthetic)',sector,blockMinutes:30,tasks:rows.map(([id,title,duty,unit,dept,after],i)=>({id,title,duty,unit,after,priority:i===2?3:2,owner:ACTORS.operator.id,receiver:ACTORS.reviewer.id,gates:GATES.map((g,j)=>({dept:j===3?'Receiver':dept,blocks:j===1?2:1,evidenceKind:'demo-'+g.toLowerCase(),rules:[sector+'-evidence-v1']}))}))}}
}
export async function demoLedger(sector,snapshot=null){
 const orgId='demo-'+sector,origin='SYNTHETIC',events=snapshot?structuredClone(snapshot):[];let state=null;let counter=0;
 async function send(type,payload,who='admin'){const command={id:'cmd-'+(++counter),type,payload,expectedHead:events.at(-1)?.hash??'0'.repeat(64)};const x=await append({orgId,origin,events,actor:ACTORS[who],command});events.push(x.event);state=x.state;return state}
 const d=scenario(sector);
 if(snapshot){
  state=await replay(orgId,origin,events);
  if(events.length<2||canonical(events[0].payload)!==canonical(d.rule)||canonical(events[1].payload)!==canonical(d.workflow)||events[0].type!=='registerRule'||events[1].type!=='registerWorkflow')throw Error('Session does not match the synthetic scenario');
  counter=Math.max(0,...events.map(e=>/^cmd-\d+$/.test(e.commandId)?Number(e.commandId.slice(4)):0));if(!Number.isSafeInteger(counter))throw Error('Invalid command sequence');
 }else{await send('registerRule',d.rule);await send('registerWorkflow',d.workflow)}
 return {orgId,origin,events,send,get state(){return state},scenario:d}
}
export async function approveDemo(d){const hash=await digest('synthetic review');await d.send('approveRule',{id:d.scenario.rule.id,reviewRef:'synthetic-rule-review',reviewHash:hash},'reviewer');await d.send('approveWorkflow',{id:d.scenario.workflow.id,reviewRef:'synthetic-workflow-review',reviewHash:hash},'reviewer');await d.send('openRun',{id:'run-1',workflowId:d.scenario.workflow.id,site:'DEMO',localDate:'2026-12-24'},'operator')}
export async function syntheticEvidence(d,taskId){const run=d.state.runs['run-1'],s=run.tasks[taskId],t=d.scenario.workflow.tasks.find(t=>t.id===taskId),g=t.gates[s.gate],ref='syn-'+taskId+'-'+s.gate+'-'+s.attempt;return {id:ref,kind:g.evidenceKind,sha256:await digest(ref),sourceRef:ref,measure:{unit:t.unit,attempted:1,accepted:s.gate===3?1:null,elapsedMinutes:30*g.blocks},ruleChecks:g.rules}}
export async function generateImport(d,seed=73,days=3){
 if(!Number.isInteger(seed)||!Number.isInteger(days)||days<1||days>30)throw Error('Invalid generation parameters');let x=seed>>>0;const r=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296),rows=[],coverage=[];
 for(let i=0;i<days;i++)for(const t of d.scenario.workflow.tasks){const date=new Date(Date.UTC(2026,11,1+i)).toISOString().slice(0,10),status=r()<.2?'missing':'observed';coverage.push({date,site:'DEMO',taskId:t.id,gate:'Exchange',status,minutes:480});if(status==='missing')continue;const n=Math.floor(r()*5);if(n===0)continue;rows.push({id:'gen-'+seed+'-'+i+'-'+t.id,date,site:'DEMO',taskId:t.id,gate:'Exchange',unit:t.unit,attempted:n,accepted:Math.floor(r()*(n+1)),timedUnits:n,elapsedMinutes:n*30})}
 const dataHash=await digest({rows,coverage});return {origin:'SYNTHETIC',id:'import-'+seed,workflowId:d.scenario.workflow.id,rows,coverage,dataHash,sourceRef:'synthetic-generator-'+seed,sourceHash:dataHash}
}
// Deterministic reference plan (not a neural model): serial topological schedule.
export function baselinePlan(board){let time=0,cost=0;const rows=[],done=new Set(board.filter(t=>t.step===4).map(t=>t.id));while(done.size<board.length){const t=board.find(t=>!done.has(t.id)&&t.after.every(d=>done.has(d)));if(!t)throw Error('Unresolved dependency');for(let i=t.step;i<4;i++){const g=t.gates[i];rows.push({taskId:t.id,gate:GATES[i],dept:g.dept,start:time,end:time+g.blocks});time+=g.blocks}cost+=t.priority*time;done.add(t.id)}return {rows,cost,finish:time,by:'deterministic baseline'}}
// Inject actual trained Guide v0.3 plan(tasks) function. It may suggest only, never change a gate.
export async function attachGuide(d,planner,modelId,modelHash,artifactRef,method){
 await d.send('registerModel',{id:modelId,sha256:modelHash,artifactRef,method});
 const board=compileBoard(d.state,'run-1'),head=d.state.head,result=await planner(board);
 validatePlan(board,result);await d.send('recordPlan',{id:'plan-'+modelId,runId:'run-1',snapshotHash:head,modelId,modelHash,result},'operator');
 return d.state.plans['plan-'+modelId];
}
