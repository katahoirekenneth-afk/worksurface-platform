import {demoLedger,approveDemo,syntheticEvidence,generateImport,baselinePlan,attachGuide} from './scenarios.mjs';
import {digest,GATES,learningManifest,replay,summarizeImport,compileBoard} from './core.mjs';
import {readSession,writeSession,nextAction} from './session.mjs';
const $=id=>document.getElementById(id);let d=null,batch=null,busy=false;const ids=['approve','plan','verify','export','start','submit','review','generate','upload','review-import','export-import'];
const label=(id,message)=>{$(id).textContent=message};
function item(parent,tag,value,klass){const e=document.createElement(tag);if(klass)e.className=klass;e.textContent=value;parent.append(e);return e}
function taskInfo(){const r=d?.state.runs['run-1'];const t=d?.scenario.workflow.tasks.find(t=>t.id===$('task').value);return {r,t,x:r&&t?r.tasks[t.id]:null}}
function message(text,error=false){label('notice',text);$('notice').classList.toggle('error',error);label('contradiction',error?'Blocked · inspect message':'No contradiction detected in last action')}
function render(){
 const s=d?.state,r=s?.runs['run-1'],w=d?.scenario.workflow,m=s?learningManifest(s):null,{t,x}=taskInfo(),pending=batch&&s?.imports[batch.id]?.status==='pending';
 ids.forEach(id=>$(id).disabled=busy||!s);$('load').disabled=busy;$('sector').disabled=busy;$('task').disabled=busy||!w;
 if(!s)return;
 $('approve').disabled=busy||!!r;$('plan').disabled=busy||!r||!!s.models.baseline||Object.values(r.tasks).some(t=>!['ready','complete'].includes(t.status));$('start').disabled=busy||!x||x.status!=='ready';$('submit').disabled=busy||x?.status!=='running';$('review').disabled=busy||x?.status!=='submitted';$('generate').disabled=busy||!r||!!pending;$('upload').disabled=busy||!r||!!pending;$('review-import').disabled=busy||!pending;$('export-import').disabled=busy||!batch;
 label('standard',d.scenario.rule.reference+' · '+(s.rules[d.scenario.rule.id].approved?'reviewed in simulation':'awaiting review')+' · '+w.title);
 label('complete-count',r?Object.values(r.tasks).filter(t=>t.status==='complete').length+'/'+w.tasks.length:'0/'+w.tasks.length);label('event-count',s.seq);label('learning-count',m.observations.length+m.calibrations.length);label('head',s.head);label('checkpoint',!r?'12 · prepare/restructure':m.observations.length?'36 · simulated outcome only':'16 · simulated transition');
 label('hub-focus',t?t.title:'Workflow review');const phase=!r?3:x?.status==='running'?4:x?.status==='submitted'?5:x?.status==='complete'?7:6;document.querySelectorAll('[data-phase]').forEach(el=>el.classList.toggle('active',Number(el.dataset.phase)===phase));
 label('next-action',nextAction(d,$('task').value).label);
 const tasks=$('tasks');tasks.replaceChildren();for(const k of w.tasks){const div=item(tasks,'article','','taskcard');item(div,'b',k.title);item(div,'small',k.duty+' · '+k.unit);item(div,'span',r?(r.tasks[k.id].gate===4?'Accepted':GATES[r.tasks[k.id].gate]+' · '+r.tasks[k.id].status):'Draft');item(div,'small',k.after.length?'After: '+k.after.join(', '):'No predecessor')}
 const gates=$('gate-strip');gates.replaceChildren();GATES.forEach((g,i)=>item(gates,'span',g+' '+(x&&i<x.gate?'✓':''),x&&i<x.gate?'done':x&&i===x.gate?'current':''));
 label('task-state',x?(x.status==='complete'?'All four gates independently accepted in simulation.':'Gate: '+GATES[x.gate]+' · '+x.status+' · attempts '+x.attempt):'Await reviewed workflow');
 const log=$('audit');log.replaceChildren();for(const e of [...d.events].reverse().slice(0,20))item(log,'div',e.seq+' · '+e.type+' · '+e.actor.role+' · '+e.hash.slice(0,12),'audit-item');
 label('batch-state',batch?batch.id+' · '+s.imports[batch.id]?.status+' · '+batch.rows.length+' rows / '+batch.coverage.length+' coverage records':'No staged observations');
 const metrics=$('metrics');metrics.replaceChildren();if(batch&&s.imports[batch.id]?.status==='reviewed')for(const v of summarizeImport(s.imports[batch.id])){const n=item(metrics,'article','','metric');item(n,'b',v.taskId+' · '+v.gate);item(n,'small','Observed '+v.observedHours+' h · missing '+v.missingDays);item(n,'span','Rate '+(v.rate===null?'unknown':v.rate.toFixed(2))+'/h');item(n,'small','Known attempts '+v.knownAttempts+' · timed units '+v.timedUnits)}
}
function persist(){if(d)writeSession(sessionStorage,d,d.scenario.workflow.sector,$('task').value)}
async function act(fn){if(busy)return;busy=true;render();try{await fn();persist();message('Action recorded. Simulation only; shared in this tab.')}catch(e){message(e.message,true)}finally{busy=false;render()}}
function selectTasks(taskId){const select=$('task');select.replaceChildren();for(const t of d.scenario.workflow.tasks){const e=item(select,'option',t.title);e.value=t.id}if(taskId)select.value=taskId}

function download(name,value){const u=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),500)}
$('load').onclick=()=>act(async()=>{d=await demoLedger($('sector').value);batch=null;selectTasks();label('plan-result','Reference planner is deterministic; external Guide adapter tested separately.')});
$('task').onchange=()=>{try{persist()}catch(e){message(e.message,true)}render()};
$('approve').onclick=()=>act(()=>approveDemo(d));
$('plan').onclick=()=>act(async()=>{const p=await attachGuide(d,baselinePlan,'baseline',await digest('reference serial baseline v1'),'reference-code','Deterministic serial baseline, not neural');label('plan-result','Advisory feasible schedule · '+p.score.cost+' weighted blocks · '+p.score.finish+' blocks finish. No gate advanced.')});
$('verify').onclick=()=>act(async()=>{await replay(d.orgId,d.origin,d.events);label('plan-result','Ledger replay verified ('+d.events.length+' events). Tamper evidence only.')});
$('export').onclick=()=>act(async()=>download('rei-synthetic-learning-manifest.json',learningManifest(d.state)));
$('start').onclick=()=>act(()=>d.send('startGate',{runId:'run-1',taskId:$('task').value},'operator'));
$('submit').onclick=()=>act(async()=>d.send('submitGate',{runId:'run-1',taskId:$('task').value,evidence:await syntheticEvidence(d,$('task').value)},'operator'));
$('review').onclick=()=>act(async()=>{const {x}=taskInfo(),ev=x.evidence.at(-1),decision=$('decision').value;await d.send('reviewGate',{runId:'run-1',taskId:$('task').value,evidenceId:ev.id,decision,reason:'Synthetic independent '+decision,ruleChecks:decision==='accept'?ev.ruleChecks:[]},'reviewer')});
async function stage(p){if(p.origin!=='SYNTHETIC')throw Error('Public lab accepts synthetic data only');const {origin,...payload}=p;await d.send('stageImport',payload,'operator');batch=p}
$('generate').onclick=()=>act(async()=>{const seed=Number($('seed').value),days=Number($('days').value);if(!Number.isInteger(seed)||seed<0||seed>2147483647)throw Error('Invalid seed');await stage(await generateImport(d,seed,days))});
$('upload').onclick=()=>act(async()=>{const f=$('file').files[0];if(!f||f.size>1048576)throw Error('Choose a synthetic JSON file under 1 MB');await stage(JSON.parse(await f.text()))});
$('review-import').onclick=()=>act(()=>d.send('reviewImport',{id:batch.id,dataHash:batch.dataHash,decision:'approve',reason:'Synthetic batch reviewed'},'reviewer'));
$('export-import').onclick=()=>act(async()=>download('rei-synthetic-import.json',batch));

// Restore only after replaying the complete synthetic chain. No live records or credentials.
(async()=>{busy=true;render();try{const loaded=await readSession(sessionStorage);if(loaded){d=loaded.ledger;$('sector').value=loaded.sector;selectTasks(loaded.taskId);const latest=Object.values(d.state.imports).at(-1);if(latest){const {submittedBy,status,reviewedBy,reason,...payload}=latest;batch={origin:'SYNTHETIC',...payload}}const p=Object.values(d.state.plans).at(-1);if(p)label('plan-result','Restored advisory schedule · '+p.score.cost+' weighted blocks · '+p.score.finish+' blocks finish; historical snapshot.');message('Restored verified synthetic event chain for this tab.')}}catch(e){message('Cannot restore session: '+e.message+'. Start Alpha to replace it.',true)}finally{busy=false;render()}})();
