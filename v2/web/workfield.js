/* Work field v1: descriptive, evidence-aware task diagnostics; never authorizes work. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WorksurfaceField=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const VERSION='REI-WF-1.1';
const AXES=[
 ['objective','Objective','Evidence of alignment with an explicitly defined outcome'],
 ['scope','Scope','Recorded requirements and unresolved items'],
 ['output','Output','Reported quantity against task target'],
 ['process','Process','Process efficiency against a declared plan'],
 ['quality','Quality','Acceptance or quality measurement against a declared requirement'],
 ['time','Time','Progress against a declared time plan'],
 ['capacity','Capacity','Available capacity against committed effort'],
 ['resources','Resources','Resources consumed or available against a stated plan'],
 ['coordination','Coordination','Dependency/handoff performance against a stated plan'],
 ['evidence','Evidence','Backing-reference coverage, not verification'],
 ['risk','Risk','Recorded blockers or a separately declared risk measure']
];
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const clamp=x=>Math.min(100,Math.max(0,x));
const nonempty=x=>typeof x==='string'&&!!x.trim();
const ratio=(actual,plan,direction='higher')=>{
 if(!finite(actual)||actual<0||!finite(plan)||plan<=0||!['higher','lower'].includes(direction))return null;
 return clamp(direction==='higher'?actual/plan*100:actual===0?100:plan/actual*100);
};
const day=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;const d=Date.parse(s+'T00:00:00Z');return Number.isFinite(d)&&new Date(d).toISOString().slice(0,10)===s?d:null};
const kampalaDay=()=>new Date(Date.now()+3*3600000).toISOString().slice(0,10);
const val=(score,basis,raw='')=>score===null?null:{score,basis,raw};
function validMeasurement(m){
 return !!m&&AXES.some(a=>a[0]===m.axis&&m.axis!=='output')&&ratio(m.actual,m.plan,m.direction)!==null&&nonempty(m.unit)&&nonempty(m.metric)&&nonempty(m.reference)&&day(m.day)!==null;
}
function vector(t,today=kampalaDay()){
 const r=Object.fromEntries(AXES.map(([k])=>[k,null]));
 r.output=val(ratio(t.done,t.target),'Recorded output / declared target',finite(t.done)&&finite(t.target)?t.done+' / '+t.target+' '+(t.unit||'units'):'');
 // Objective wording alone does not establish alignment; a referenced comparison is required.
 if(Array.isArray(t.missing))r.scope=val(t.missing.length?0:100,'Recorded missing-item list only',t.missing.length+' unresolved; not proof of scope acceptance');
 if(Array.isArray(t.missing)&&['Not started','In progress','Blocked','Done'].includes(t.status))r.risk=val(t.status==='Blocked'||t.missing.length?0:100,'Recorded blocker-clearance indicator only','Not an operational safety or risk assessment');
 if(finite(t.evidenceCount)&&t.evidenceCount>=0)r.evidence=val(t.evidenceCount>0?100:0,'At least one backing reference recorded',t.evidenceCount+' references; unverified');
 let start=day(t.start),due=day(t.due),now=day(today);
 if(start!==null&&due!==null&&now!==null&&due>start&&now>start&&r.output){
   const elapsed=Math.min(1,(now-start)/(due-start));
   // Use uncapped progress for the schedule comparison, not for the output display.
   r.time=val(ratio(t.done/t.target,elapsed),'Recorded output vs linear dated plan',Math.round(elapsed*1000)/10+'% of time elapsed; planning proxy');
 }
 // Audited manual comparisons override only diagnostic axes. Output remains the work record.
 for(const m of t.measurements||[]){
   if(!validMeasurement(m)||m.version!==t.version||m.day>today)continue;
   r[m.axis]=val(ratio(m.actual,m.plan,m.direction),'Reported comparison · '+m.metric,m.actual+' / '+m.plan+' '+m.unit+' · '+(m.direction==='lower'?'lower':'higher')+' is better · '+m.day+' · ref '+m.reference);
 }
 return r;
}
function fields(tasks,scope,id){
 const key=String(id??'');
 if(scope==='org')return tasks.slice();
 if(!['task','project','team','department','objective'].includes(scope)||!key)return [];
 return tasks.filter(t=>String((scope==='task'?t.id:t[scope+'Id'])??'')===key);
}
function aggregate(tasks,today=kampalaDay()){
 const vectors=tasks.map(t=>vector(t,today));
 return AXES.map(([key,label,definition])=>{
   const known=vectors.map(v=>v[key]).filter(Boolean),n=known.length;
   return {key,label,definition,known:n,total:tasks.length,score:n?known.reduce((s,x)=>s+x.score,0)/n:null,expected:n?100:null,
     basis:n===1&&tasks.length===1?known[0].basis:n?'Equal-task mean of '+n+' normalized task measures; inspect individual tasks':'No supported comparison recorded',
     raw:n===1&&tasks.length===1?known[0].raw:''};
 });
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=x=>x===null?'Unavailable':x.toFixed(1)+'%';
function chart(rows){
 const n=AXES.length,cx=180,cy=165,R=111,p=(i,f)=>[cx+R*f*Math.sin(2*Math.PI*i/n),cy-R*f*Math.cos(2*Math.PI*i/n)].map(x=>x.toFixed(2)).join(',');
 const axes=rows.map((a,i)=>{const [x,y]=p(i,1.25).split(',');return '<line x1="'+cx+'" y1="'+cy+'" x2="'+p(i,1).split(',')[0]+'" y2="'+p(i,1).split(',')[1]+'" class="wf-grid"/><text x="'+x+'" y="'+(Number(y)+3)+'" text-anchor="middle" class="wf-label">'+esc(a.label)+'</text>'}).join('');
 const rings=[.25,.5,.75,1].map(f=>'<polygon points="'+rows.map((_,i)=>p(i,f)).join(' ')+'" class="wf-grid" fill="none"/>').join('');
 const path=(k,cls)=>rows.every(r=>r[k]!==null)?'<polygon points="'+rows.map((r,i)=>p(i,r[k]/100)).join(' ')+'" class="'+cls+' closed"/>':rows.map((r,i)=>{const j=(i+1)%n;return r[k]!==null&&rows[j][k]!==null?'<polyline points="'+p(i,r[k]/100)+' '+p(j,rows[j][k]/100)+'" class="'+cls+'" fill="none"/>':''}).join('');
 const dots=rows.map((r,i)=>r.score===null?'':('<circle cx="'+p(i,r.score/100).split(',')[0]+'" cy="'+p(i,r.score/100).split(',')[1]+'" r="3" class="wf-dot"><title>'+esc(r.label+': '+fmt(r.score))+'</title></circle>')).join('');
 return '<svg class="wf-chart" viewBox="0 0 360 330" role="img" aria-label="Eleven-dimensional work field, missing dimensions left unplotted">'+rings+axes+path('expected','wf-plan')+path('score','wf-observed')+dots+'</svg>';
}
function choices(tasks,scope){
 if(scope==='org')return [['','Entire organization']];
 if(scope==='task')return tasks.map(t=>[String(t.id),t.name]);
 const map=new Map();for(const t of tasks){const id=t[scope+'Id'];if(id!==undefined&&id!==null&&String(id)!=='')map.set(String(id),t[scope+'Name']||String(id))}
 return [...map];
}
function options(ts,selected){return ts.map(([v,l])=>'<option value="'+esc(v)+'"'+(String(v)===String(selected)?' selected':'')+'>'+esc(l)+'</option>').join('')}
function render(host,tasks,state={}, {focusId=null,showSource=false,departmentNote='',asOf=kampalaDay()}={}){
 if(!host)return;
 if(!['task','project','team','department','org','objective'].includes(state.scope))state.scope='task';
 if(!['reported','sample'].includes(state.source))state.source=showSource&&!tasks.some(t=>!t.sample)&&tasks.some(t=>t.sample)?'sample':'reported';
 const eligible=tasks.filter(t=>showSource?(state.source==='sample'?t.sample===true:t.sample!==true):t.sample!==true), cs=choices(eligible,state.scope);
 if(!cs.some(([k])=>k===String(state.id??'')))state.id=state.scope==='task'&&cs.some(([k])=>k===String(focusId))?String(focusId):cs[0]?.[0]??'';
 const selection=fields(eligible,state.scope,state.id),rows=aggregate(selection,asOf);
 host.innerHTML='<div class="wf-head"><div><h2>11 dimensions · Work field</h2><p class="wf-note">'+VERSION+' · USER FRAMEWORK — PROVISIONAL · diagnostic only · '+esc(asOf.split('-').reverse().join('/'))+'</p></div><span class="wf-chip">'+selection.length+' task'+(selection.length===1?'':'s')+'</span></div>'+
 '<div class="wf-inputs">'+(showSource?'<label>Data basis<select data-wf="source">'+options([['reported','Workspace records (unverified)'],['sample','Illustrative sample tasks']],state.source)+'</select></label>':'')+
 '<label>Work field<select data-wf="scope">'+options([['task','Task'],['project','Project'],['team','Team'],['department','Department'],['org','Organization'],['objective','Shared objective']],state.scope)+'</select></label><label>Selected field<select data-wf="id"'+(cs.length?'':' disabled')+'>'+options(cs.length?cs:[['','No recorded field']],state.id)+'</select></label></div>'+
 (showSource&&state.source==='sample'?'<p class="wf-warning">Illustrative sample records only. Not an organization measurement.</p>':'')+
 (state.scope==='department'&&departmentNote?'<p class="wf-note">'+esc(departmentNote)+'</p>':'')+
 (state.scope==='objective'?'<p class="wf-note">Exact recorded objective grouping; no inferred semantic relationships.</p>':'')+
 '<div class="wf-body"><div>'+chart(rows)+'<div class="wf-legend"><span class="wf-observed-key">Observed attainment</span><span class="wf-plan-key">Declared target (100%)</span></div><p class="wf-note">Missing axes remain unplotted. Normalized target attainment is capped for display. No composite employee score or authorization.</p></div><div class="wf-readout">'+rows.map(r=>'<div class="wf-row"><div><strong>'+esc(r.label)+'</strong><small>'+esc(r.basis)+'</small>'+(r.raw?'<small>'+esc(r.raw)+'</small>':'')+'</div><div class="wf-value"><strong>'+fmt(r.score)+'</strong><small>'+r.known+'/'+r.total+' tasks</small></div></div>').join('')+'</div></div>'+
 '<p class="wf-note">Group values use equal task weights over known normalized measures, never sums of incompatible units. Coverage is shown per axis; omitted tasks are not zeros. All observations are descriptive, not verification.</p>';
 host.onchange=e=>{const k=e.target.dataset.wf;if(!k)return;state[k]=e.target.value;if(k!=='id')state.id='';render(host,tasks,state,{focusId,showSource,departmentNote,asOf})};
}
return {VERSION,AXES,ratio,validMeasurement,vector,fields,aggregate,choices,render,kampalaDay};
});
