// Read-only cross-page projection. Public page navigation never writes operational state.
import {readSession,projectSession,readLegacy,LEGACY_KEY} from '../integration/session.mjs';
const here=new URL('../',import.meta.url),url=(p)=>new URL(p,here).href;
const fmt=(x,s='')=>x===null||x===undefined?'Unavailable':Number(x).toLocaleString('en-UG',{maximumFractionDigits:2})+s;
function add(parent,tag,value,cls){const n=document.createElement(tag);if(cls)n.className=cls;n.textContent=value;parent.append(n);return n}
function link(parent,path,label,cls='btn'){const a=add(parent,'a',label,cls);a.href=url(path);return a}
function stat(parent,label,value,basis){const n=add(parent,'div','','metric-cell');add(n,'small',label);add(n,'strong',value);if(basis)add(n,'small',basis);return n}
const context=document.querySelector('[data-mission-context]'),details=document.querySelector('[data-mission-details]');
async function show(){
 if(!context&&!details)return;
 if(context)context.replaceChildren();if(details)details.replaceChildren();
 const host=context||details;
 try{
  const loaded=await readSession(sessionStorage);
  if(!loaded){
   add(host,'p','No active synthetic mission. Start in the evidence lab to follow the same task across all guide pages.','muted');
   link(host,'integration/index.html','Start synthetic mission','btn primary');
  }else{
   const s=projectSession(loaded.ledger,loaded.taskId);
   add(host,'p',s.provenance+' · '+s.workflowTitle,'status caution');
   add(host,'h3','H · '+s.taskTitle);
   add(host,'p',s.orgId+' / '+s.workflowId+' / '+s.taskId+' · event '+s.seq,'muted');
   const min=add(host,'div','','mini-metrics');stat(min,'Task gate',s.gate+'/4 · '+s.gateName);stat(min,'Workflow completion',s.complete+'/'+s.total+' tasks');stat(min,'Rule status',s.rules?'Approved in simulation':'Review needed');
   add(host,'p',s.next.checkpoint+' · '+s.next.label,'muted');
   const nav=add(host,'div','','row-actions');link(nav,'integration/index.html#'+s.next.anchor,'Continue task','btn primary');link(nav,'guide/mission/index.html','Mission control');link(nav,'integration/index.html#audit-trail','Audit source');
   if(details){
    add(details,'h2','Replay-derived calculations & outputs');
    add(details,'p','Same synthetic event head: '+s.sourceHead,'hashline muted');
    const grid=add(details,'div','','metric-grid');
    stat(grid,'Accepted gates',s.acceptedGates+'/'+s.totalGates,'Across the workflow');
    stat(grid,'Rework',String(s.rejected),'Rejected attempts on selected task');
    stat(grid,'Planned time',fmt(s.plannedMinutes,' min'),'All planned gates; '+fmt(s.acceptedPlanMinutes,' min')+' on accepted gates');
    stat(grid,'Evidence-reported time',fmt(s.reviewedMinutes,' min'),s.timedGates+'/'+s.acceptedAttempts+' accepted gates with timing');
    stat(grid,'Comparable time variance',fmt(s.varianceMinutes,' min'),'Reported minus planned on timed accepted gates only');
    stat(grid,'Accepted output',fmt(s.acceptedOutput,' '+s.unit),'Exchange evidence only; never sum unlike units');
    stat(grid,'Learning manifest',s.learningCount+' gate observations',s.calibrationCount+' reviewed calibration batch(es) · LAB ONLY');
    stat(grid,'Last advisory plan',s.plan?fmt(s.plan.cost,' weighted blocks'):'Unavailable',s.plan?(s.plan.fresh?'Recorded at current boundary':'Historical; replan after later events'):'No plan recorded');
    stat(grid,'Work value / WVU','Unavailable','No reviewed monetary rate, gain/cost/loss or certification in this synthetic schema');
    add(details,'h3','Reviewed aggregate observations');
    if(!s.metrics.length)add(details,'p','No reviewed intake for this task. Missing is not zero.','muted');
    for(const v of s.metrics){const box=add(details,'div','','metric-cell');add(box,'strong',v.importId+' · '+v.gate);add(box,'p',fmt(v.observedHours,' h')+' observed · '+v.missingDays+' missing period(s) · '+v.closedDays+' closed');add(box,'small','Rate '+fmt(v.rate,'/h')+' · known attempts '+v.knownAttempts+' · acceptance '+fmt(v.acceptanceRate===null?null:v.acceptanceRate*100,'%')+' · '+fmt(v.minutesPerTimedUnit,' min/timed unit'))}
    add(details,'h3','Evidence lineage');
    add(details,'p','Rule versions: '+s.ruleIds.join(', '),'muted');
    if(!s.evidence.length)add(details,'p','No accepted gate evidence yet.','muted');
    for(const e of s.evidence)add(details,'p',e.gate+' · '+e.id+' · '+e.sha256,'hashline muted');
    const row=add(details,'div','','row-actions');link(row,'integration/index.html#intake','Intake and data generation');link(row,'integration/index.html#audit-trail','Review and export manifest');link(row,'guide/standards/index.html','SOP and rule authority');
   }
  }
 }catch(e){add(host,'p','Session unavailable: '+e.message+'. Start a new scenario from the lab after preserving any recoverable evidence.','muted');link(host,'integration/index.html','Open evidence lab')}
 if(details){const section=add(details,'section','','legacy-snapshot');add(section,'h3','Legacy working application · separate local draft');
 try{const v=readLegacy(sessionStorage);if(v){add(section,'p',(v.sample?'ILLUSTRATIVE SAMPLE':'LOCAL DRAFT — UNVERIFIED')+' · '+v.recordedAt,'status caution');add(section,'p',v.title+' · task '+v.taskId+' · '+v.status+' · ladder step '+(v.step??'unavailable'));const grid=add(section,'div','','metric-grid');stat(grid,'Progress',fmt(v.done)+' / '+fmt(v.target)+' '+v.unit,'Recorded at snapshot time; not reviewed');stat(grid,'Estimated value',fmt(v.gainEstimate,' UGX'),'Legacy entered value');stat(grid,'Entered cost',fmt(v.cost,' UGX'),'Not reconciled');stat(grid,'Value less cost',fmt(v.netEstimate,' UGX'),'Legacy estimate; no separate measured loss');if(v.diagnostics){const d=v.diagnostics;stat(grid,'Existing WVU model',fmt(d.estimatedWVU,' WVU'),fmt(d.plannedWVU,' WVU')+' planned · estimate, not certified');stat(grid,'Existing planned effort',fmt(d.plannedHours,' h'),'Legacy estimate');const field=add(section,'div','','metric-cell');add(field,'strong','11D output · '+d.fieldVersion+' · provisional diagnostic');for(const a of d.axes)add(field,'small',a.id+': '+fmt(a.score,'%'));const dyn=d.dynamics;if(dyn){const net=add(section,'div','','metric-cell');add(net,'strong','Process network and tensor · '+d.dynamicsVersion);add(net,'small',dyn.source+' · '+dyn.unit+' · '+dyn.window);add(net,'p',dyn.total+' events · '+dyn.timed+' timed · '+dyn.transfers+' transfers; rollback share '+fmt(dyn.rhoBack===null?null:dyn.rhoBack*100,'%'));add(net,'small','Full L / G / B and measured coverage retained in this snapshot. Zero recorded events is not proof of no activity.')}else add(section,'p','Dynamics / tensor unavailable for this snapshot.','muted');
 const exportBtn=add(section,'button','Export local diagnostic snapshot','btn');exportBtn.type='button';exportBtn.onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(v,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='worksurface-local-diagnostic-snapshot.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}}
 const b=add(section,'button','Clear local snapshot','btn');b.type='button';b.onclick=()=>{sessionStorage.removeItem(LEGACY_KEY);show()}}else add(section,'p','No opt-in local snapshot. Open the working application and use “Share local task summary” to inspect the selected record here.','muted')}catch(e){add(section,'p','Local snapshot unavailable.','muted')}
 link(section,'index.html?view=tasks','Open working application');}
}
show();window.addEventListener('pageshow',e=>{if(e.persisted)show()});
