'use strict';
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sectors=['Frame','Observe','Locate','Discover','Measure','Analyze','Solve','Prepare'];
const desc=['Define organization, objective and ownership.','Capture process and evidence references.','Locate work items, stages and responsibilities.','Identify blockers, gaps and uncertainty.','Compare output counts with the independent plan.','Review stage flows and tensor evidence.','Request grounded, non-binding action proposals.','Preserve a human review decision and audit trail.'];
const modules=['Setup','Process','Tasks','Scope','Measure','Network','Assistant','Review'];
const fieldState={scope:'task'};
const stages=['Mission/Conception','Cash flow','Communication','Systems','Legal','Product','Outcome/Perception'];
let ws=null,csrf='',focus=null,phase=0,details=null,analysis=null,answer=null,authMode='login',busy=false,epoch=0,authEpoch=0;
const editable=()=>ws&&ws.user.role!=='viewer';
const task=()=>ws?.tasks.find(t=>t.id===focus)||null;
const date=()=>new Date(Date.now()+3*3600000).toISOString().slice(0,10);
const fmt=v=>typeof v==='number'&&Number.isFinite(v)?v.toLocaleString('en-UG',{maximumFractionDigits:3}):'Unavailable';
const dd=s=>s?String(s).slice(0,10).split('-').reverse().join('/'):'—';
const options=(rows,value)=>rows.map(([k,v])=>'<option value="'+esc(k)+'"'+(String(k)===String(value)?' selected':'')+'>'+esc(v)+'</option>').join('');
const field=(name,label,type='text',value='',attrs='')=>'<label>'+esc(label)+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'></label>';
const select=(name,label,rows,value)=>'<label>'+esc(label)+'<select name="'+name+'">'+options(rows,value)+'</select></label>';
const area=(name,label,value='',required=false)=>'<label class="span2">'+esc(label)+'<textarea name="'+name+'" rows="3" maxlength="1000" '+(required?'required':'')+'>'+esc(value)+'</textarea></label>';
const btn=(text)=>'<button class="primary" type="submit">'+esc(text)+'</button>';
const form=(key,inside,label)=>'<form data-form="'+key+'" class="form-grid">'+inside+'<div class="span2">'+btn(label)+'</div></form>';
const items=rows=>'<div class="items">'+(rows.length?rows.join(''):'<p class="note">Nothing recorded yet.</p>')+'</div>';
const item=(title,body,extra='')=>'<div class="item"><strong>'+esc(title)+'</strong><small>'+esc(body)+'</small>'+extra+'</div>';
const metric=(v,l)=>'<div class="metric"><b>'+esc(v)+'</b><span>'+esc(l)+'</span></div>';
const section=(title,extra='')=>'<div class="sector-heading"><h2>'+esc(title)+'</h2>'+extra+'</div><p class="subheading">'+esc(desc[phase])+'</p>';
const blocked=t=>t&&(t.status==='Blocked'||t.missing.length>0);
function notify(s,ok=false){$('message').textContent=s;$('message').classList.toggle('ok',ok)}
function announce(s,ok=false){$('authMessage').textContent=s;$('authMessage').classList.toggle('ok',ok)}
async function api(path,method='GET',data){
  const opt={method,credentials:'same-origin',headers:{Accept:'application/json'}};
  if(method!=='GET'){opt.headers['Content-Type']='application/json';if(csrf)opt.headers['X-CSRF-Token']=csrf;opt.body=JSON.stringify(data||{})}
  const response=await fetch('/api/v2'+path,opt);
  let payload;try{payload=await response.json()}catch{throw new Error('The v2 database server is not available on this origin. Run the Node server using the repository instructions.')}
  if(!response.ok){const e=new Error(payload.error||'Request failed');e.status=response.status;throw e}
  return payload;
}
function authFields(){
  document.querySelectorAll('[data-auth]').forEach(b=>b.classList.toggle('active',b.dataset.auth===authMode));
  const titles={login:'Sign in to your workspace',setup:'Create the initial workspace',accept:'Activate your invitation'};
  $('authTitle').textContent=titles[authMode];$('authSubmit').textContent=authMode==='login'?'Sign in':authMode==='setup'?'Create workspace':'Activate account';
  const pw=field('password','Password','password','','required minlength="12" maxlength="128" autocomplete="'+(authMode==='login'?'current-password':'new-password')+'"');
  $('authFields').innerHTML=authMode==='accept'?field('token','Invitation token','password','','required autocomplete="off"')+pw:
    field('slug','Workspace code','text','','required maxlength="48" autocomplete="organization"')+
    (authMode==='setup'?field('orgName','Organization name','text','','required maxlength="150"')+field('name','Your name','text','','required maxlength="100"'):'')+
    field('email','Email','email','','required autocomplete="username"')+pw+
    (authMode==='setup'?field('setupToken','Server setup token','password','','required autocomplete="off"')+'<p class="note">One-time initialization requires the server operator’s setup token.</p>':'');
}
function showAuth(){authEpoch++;ws=null;csrf='';focus=null;details=null;analysis=null;answer=null;phase=0;for(const id of ['detail','queue','summary','orgName','orgMeta','identity','focusTitle','focusBasis','progressText','basis','checkpoint','message','enterpriseWorkField','moduleContext'])$(id).textContent='';$('enterpriseWorkField').hidden=true;fieldState.scope='task';fieldState.id='';$('workspace').hidden=true;$('account').hidden=true;$('auth').hidden=false;authFields()}
async function refresh({preferred=focus}={}){
  const seq=++epoch,session=authEpoch;
  const next=await api('/workspace');if(seq!==epoch||session!==authEpoch)return;
  ws=next;csrf=ws.user.csrf;
  focus=ws.tasks.some(t=>t.id===preferred)?preferred:(ws.tasks[0]?.id||null);
  if(focus){const d=await api('/tasks/'+focus);if(seq!==epoch||session!==authEpoch)return;details=d;const idx=ws.tasks.findIndex(t=>t.id===focus);if(idx>=0)ws.tasks[idx]=d.task;}
  else details=null;
  analysis=null;answer=null;$('auth').hidden=true;$('workspace').hidden=false;$('account').hidden=false;render();
}
async function focusTask(id){
  if(!ws?.tasks.some(t=>t.id===id))return;
  const seq=++epoch,session=authEpoch;focus=id;fieldState.scope='task';fieldState.id=id;details=null;analysis=null;answer=null;render();
  try{const d=await api('/tasks/'+id);if(seq!==epoch||session!==authEpoch)return;details=d;const idx=ws.tasks.findIndex(t=>t.id===id);if(idx>=0)ws.tasks[idx]=d.task;render()}catch(e){if(seq===epoch)notify(e.message)}
}
function sector(i,{scroll=true}={}){phase=(i+8)%8;render();if(scroll&&window.innerWidth<=700)$('detailPanel').scrollIntoView({block:'start',behavior:'instant'})}
function render(){
  if(!ws)return;const t=task(),member=ws.members.find(m=>m.id===t?.owner_id),project=ws.projects.find(p=>p.id===t?.project_id);
  $('identity').textContent=ws.user.name+' · '+ws.user.role;$('orgName').textContent=ws.org.name;$('orgMeta').textContent=ws.org.slug+' · Africa/Kampala · UGX · pilot';
  $('summary').innerHTML=metric(ws.projects.length,'Projects')+metric(ws.tasks.filter(x=>x.status!=='Done').length,'Open tasks')+metric(ws.tasks.filter(x=>x.status==='Blocked').length,'Blocked');
  const old=$('projectFilter').value;$('projectFilter').innerHTML=options([['','All projects'],...ws.projects.map(p=>[p.id,p.name])],old);
  renderQueue();
  document.querySelectorAll('.sector').forEach(b=>{const on=Number(b.dataset.sector)===phase;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));if(on)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
  $('hubStatus').textContent=!ws.audit.valid?'Audit mismatch':blocked(t)?'Hold / restructure':t?'Recorded state':'Alpha start';
  $('hubStatus').className='pill '+(!ws.audit.valid||blocked(t)?'warn':'');
  $('focusTitle').textContent=t?t.name:ws.org.name;$('focusBasis').textContent=t?'Step '+t.step+' / 105 · '+sectors[phase]:'Select or create task';$('progressText').textContent=t?fmt(t.done)+' / '+fmt(t.target)+' '+t.unit:'';
  const mark=!ws.audit.valid?'Step 12 · Audit contradiction':blocked(t)?'Step 12 · Hold / restructure':t&&t.done>=t.target?'Step 36 · Compare gain':'Step 4 · Observe and identify';
  $('checkpoint').innerHTML='<strong>'+esc(mark)+'</strong><p>'+esc(!ws.audit.valid?'Stop and inspect the audit chain.':blocked(t)?'Resolve blockers before review.':t?'Current action: '+desc[phase]:'Create a team/project and define the first task.')+'</p>';
  $('basis').textContent=(t?'Project: '+(project?.name||'—')+' · Owner: '+(member?.name||'Unassigned')+' · ':'')+'Evidence: '+(details?.evidence.length??'—')+' references (unverified) · '+(ws.audit.valid?'Audit chain locally consistent':'Audit chain invalid')+' · '+ws.audit.count+' entries';
  $('nextView').textContent=sectors[(phase+1)%8]+(phase===7?' · return to Alpha':'');$('next').textContent=phase===7?'Next Alpha':'Next sector';
  $('moduleTitle').textContent=modules[phase]+' · '+sectors[phase];$('moduleContext').textContent=t?t.name+' · step '+t.step+' / 105':ws.org.name;
  document.querySelectorAll('.mode-rail [data-sector]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.sector)===phase)));
  renderDetail();
}
function fieldRows(){
 const projects=new Map(ws.projects.map(p=>[p.id,p])),teams=new Map(ws.teams.map(t=>[t.id,t])),departments=new Map((ws.departments||[]).map(d=>[d.id,d])),links=new Map((ws.departmentTeams||[]).map(d=>[d.team_id,d.department_id])),refs=new Map((ws.evidenceCounts||[]).map(r=>[r.task_id,r.count])),records=new Map();
 for(const r of ws.fieldMeasurements||[]){if(!records.has(r.task_id))records.set(r.task_id,[]);records.get(r.task_id).push(r)}
 return ws.tasks.map(t=>{const p=projects.get(t.project_id),team=teams.get(p?.team_id),dept=departments.get(links.get(team?.id));return {...t,projectId:p?.id,projectName:p?.name,projectObjective:p?.objective,teamId:team?.id,teamName:team?.name,departmentId:dept?.id,departmentName:dept?.name,objectiveId:t.goal?.trim(),objectiveName:t.goal?.trim(),evidenceCount:refs.get(t.id)||0,measurements:records.get(t.id)||[]}})
}
function renderField(){
 const h=$('enterpriseWorkField');h.hidden=phase!==4;
 if(h.hidden)return;
 WorksurfaceField.render(h,fieldRows(),fieldState,{focusId:focus,departmentNote:'Departments include only teams explicitly mapped in Setup; unassigned work is not attributed.'});
}
function renderQueue(){
  const pid=$('projectFilter').value,rows=ws.tasks.filter(t=>!pid||t.project_id===pid);
  $('queue').innerHTML=rows.length?rows.map(t=>'<button data-task="'+esc(t.id)+'" class="'+(t.id===focus?'selected':'')+'">'+esc(t.name)+'<small>'+esc(t.status)+' · '+esc(stages[t.stage])+' · step '+t.step+'</small></button>').join(''):'<p class="note">No work items in this project.</p>';
}
function renderDetail(){
  const t=task(),d=details&&details.task.id===focus?details:null,ed=editable()&&ws.audit.valid;
  let h=section(sectors[phase],'<span class="pill">'+(ed?'Editable':'Read only')+'</span>');
  if(phase===0){
    h+='<h3>Teams</h3>'+items(ws.teams.map(x=>item(x.name,x.purpose||'No purpose recorded')));
    if(ed)h+=form('team',field('name','Team name','text','','required maxlength="100"')+field('purpose','Team purpose','text','','maxlength="500"'),'Add team');
    h+='<div class="divider"></div><h3>Departments</h3>'+items((ws.departments||[]).map(x=>item(x.name,(ws.departmentTeams||[]).filter(r=>r.department_id===x.id).map(r=>ws.teams.find(t=>t.id===r.team_id)?.name).filter(Boolean).join(', ')||'No assigned teams')));
    if(ed)h+=form('department',field('name','Department name','text','','required maxlength="100"'),'Add department');
    if(ed&&ws.teams.length&&(ws.departments||[]).length)h+=form('departmentTeam',select('teamId','Team',ws.teams.map(t=>[t.id,t.name]),'')+select('departmentId','Department',[['','Unassigned'],...ws.departments.map(d=>[d.id,d.name])],''),'Assign team to department');
    h+='<div class="divider"></div><h3>Projects</h3>'+items(ws.projects.map(x=>item(x.name,x.objective)));
    if(ed)h+=form('project',field('name','Project name','text','','required maxlength="120"')+select('teamId','Team',[['','No team'],...ws.teams.map(x=>[x.id,x.name])],'')+area('objective','Intended outcome','',true),'Create project');
    h+='<div class="divider"></div><h3>Team members</h3>'+items(ws.members.map(x=>item(x.name,x.role+(x.active?' · active':' · disabled'),ws.user.role==='owner'&&ed&&x.role!=='owner'?'<button class="quiet" data-member="'+esc(x.id)+'" data-enable="'+(!x.active)+'">'+(x.active?'Disable access':'Restore access')+'</button>':'')));
    if(ws.user.role==='owner'&&ed)h+=form('invite',field('name','Member name','text','','required maxlength="100"')+field('email','Email','email','','required')+select('role','Role',[['editor','Editor'],['viewer','Viewer']],'viewer'),'Create invitation')+'<div id="inviteResult"></div>';
  }else if(phase===2){
    h+='<p class="note">Choose or create tasks in the work queue. A task owner is a human assignment, not a worker score.</p>';
    if(ed&&ws.projects.length)h+=form('createTask',select('projectId','Project',ws.projects.map(p=>[p.id,p.name]),t?.project_id)+field('name','Task name','text','','required maxlength="160"')+select('ownerId','Responsible member',[['','Unassigned'],...ws.members.filter(m=>m.active).map(m=>[m.id,m.name])],'')+select('kind','Task type',[['routine','β routine'],['new','New work']],'routine')+field('unit','Output unit','text','units','required maxlength="80"')+field('target','Target quantity','number','1','required min=".000001" step="any" max="1000000000"')+field('due','Due date','date',date(),'required')+area('goal','Expected outcome','',true),'Create task');
    else if(!ws.projects.length)h+='<p>Create a project in Frame first.</p><button data-sector="0" class="primary">Open Frame</button>';
    if(t)h+='<div class="divider"></div>'+item(t.name,t.goal+' · due '+dd(t.due))+'<p class="note">Selected stage: '+esc(stages[t.stage])+' · ladder step '+t.step+' (not certification).</p>';
  }else if(!t){h+='<p>No focus task. Create or select one to continue.</p><button data-sector="2" class="primary">Locate tasks</button>'}
  else if(!d){h+='<p class="muted">Loading selected work record…</p>'}
  else if(phase===1){
    h+='<p class="note">Observation day: Kampala. Reported records are unverified; simulation records never enter reported gauges. Coverage means complete daily accounting; no later append to that covered task/day/source.</p>';
    if(ed)h+=form('event',select('kind','Process event',['work','rework','handoff','delay','output','coverage'].map(x=>[x,x]),'work')+select('source','Provenance',[['reported','Reported (unverified)'],['simulation','Simulation']],'reported')+field('day','Kampala day','date',date(),'required')+select('from','Origin stage',stages.map((x,i)=>[i,x]),t.stage)+select('to','Destination (hand-off only)',stages.map((x,i)=>[i,x]),Math.min(6,t.stage+1))+field('minutes','Minutes (blank = unknown)','number','','min="0" max="1440" step="any"')+field('quantity','Outcome count (output only)','number','','min="0" max="1000000" step="1"')+field('reference','Source reference','text','','maxlength="500"')+area('note','Note')+'<label class="check span2"><input type="checkbox" name="complete">Confirm complete day (coverage marker only)</label>','Append observation');
    h+='<h3>Recorded observations</h3>'+items(d.observations.slice(-12).reverse().map(e=>item(e.kind+' · '+e.source,dd(e.day)+' · '+stages[e.from]+(e.from!==e.to?' → '+stages[e.to]:'')+(e.quantity!==null?' · '+e.quantity+' '+e.unit:'')+' · '+(e.reference||'No source reference'))));
    h+='<div class="divider"></div><h3>Evidence reference</h3>';
    if(ed)h+=form('evidence',field('title','Title','text','','required maxlength="160"')+field('reference','Document / log ID','text','','required maxlength="500"')+area('note','Summary (optional)'),'Record reference');
    h+=items(d.evidence.map(e=>item(e.title,e.reference+' · '+dd(e.created_at))));
  }else if(phase===3||phase===4){
    h+='<div class="stats">'+metric(fmt(t.done)+' / '+fmt(t.target),'Recorded '+t.unit)+metric(t.step,'Ladder coordinate')+'</div>';
    if(phase===3)h+=items(t.missing.map(m=>item('Missing item',m)))+'<p class="note">A blocker is a condition on work, not a judgment of a worker.</p>';
    if(ed)h+=form('updateTask',select('status','Status',['Not started','In progress','Blocked','Done'].map(x=>[x,x]),t.status)+select('stage','Stage',stages.map((x,i)=>[i,x]),t.stage)+field('done','Completed quantity','number',t.done,'required min="0" max="1000000000" step="any"')+select('ownerId','Responsible member',[['','Unassigned'],...ws.members.filter(m=>m.active).map(m=>[m.id,m.name])],t.owner_id||'')+area('missing','Missing items (one per line)',t.missing.join('\n'))+area('reason','Reason for update (required)','',true),'Save task update');
    if(phase===4&&ed)h+='<div class="divider"></div><h3>Record work-field comparison</h3><p class="note">Declare an independent plan and measurement, in the same unit; lower or higher must be better. Reported comparisons attach to the current task revision and audit history. They are not verified. Output comes only from the work record.</p>'+form('fieldMeasurement',
      select('axis','Dimension',WorksurfaceField.AXES.filter(x=>x[0]!=='output').map(x=>[x[0],x[1]]),'quality')+
      field('day','Kampala observation day','date',date(),'required max="'+date()+'"')+
      field('metric','Measurement definition','text','','required maxlength="160"')+field('unit','Unit','text','','required maxlength="80"')+
      field('plan','Planned value','number','','required min=".000001" max="1000000000" step="any"')+field('actual','Observed value','number','','required min="0" max="1000000000" step="any"')+
      select('direction','Favorable direction',[['higher','Higher is better'],['lower','Lower is better']],'higher')+field('reference','Evidence reference','text','','required maxlength="500"'),'Record comparison');
    h+='<p class="note">Progress and event observations remain separate. Done requires final stage, enough recorded output and no missing items. WVU certification stays disabled.</p>';
  }else if(phase===5){
    h+='<p class="note">Server computes the existing Dynamics engine using published pilot defaults z₀=0.5, β=0.05, N=105. Enter independent K for the covered days; unknown values remain unavailable.</p>';
    h+=form('analytics',select('source','Source',[['reported','Reported'],['simulation','Simulation']],analysis?.source||'reported')+field('K','Planned K (optional)','number',analysis?.K??'','min=".000001" max="1000000000" step="any"')+field('from','From (optional)','date',analysis?.from||'')+field('to','Through (optional)','date',analysis?.to||'')+'<label class="check span2"><input type="checkbox" name="equalExposure" '+(analysis?.equalExposure?'checked':'')+'>Comparable daily exposure</label>','Compute analytics');
    if(analysis)h+=analyticsHtml(analysis);
  }else if(phase===6){
    h+='<p class="note">Read-only assistant. Local rules run without an API key. External mode sends your question and the selected task name, goal, missing items, progress and aggregate observation context to OpenAI; no member emails or evidence contents.</p>';
    h+=form('assistant',select('mode','Provider',[['local','Local deterministic rules'],...(ws.externalAssistant&&ws.user.role==='owner'?[['openai','OpenAI · configured']]:[])],'local')+area('question','Question','What is the next valid action for this task?',true)+'<label class="check span2"><input type="checkbox" name="consent">I authorize sending this question and selected task context to OpenAI if external mode is selected.</label>','Ask assistant');
    if(answer)h+='<h3>'+esc(answer.provider)+' · '+esc(answer.classification)+'</h3><div class="answer">'+esc(answer.answer)+'</div><p class="note">No action executed. Verify any inference before adoption.</p>';
    h+='<p class="note">External assistant is '+(ws.externalAssistant?(ws.user.role==='owner'?'configured; requests require consent.':'configured; external requests require the workspace owner.'):'not configured on this server.')+'</p>';
  }else if(phase===7){
    h+='<p class="note">Hold / restructure, or mark the work ready for independent review. No official seal, financial decision or certificate is issued here.</p>';
    if(ed)h+=form('decision',select('decision','Review decision',[['hold','Hold'],['restructure','Restructure'],['ready-for-review','Ready for review']],'hold')+area('reason','Human decision reason','',true),'Preserve decision');
    h+='<h3>Prior decisions</h3>'+items(d.decisions.map(x=>item(x.decision,x.reason+' · task rev '+x.task_version+' · '+dd(x.created_at))))+'<div class="divider"></div><h3>Audit trail</h3><p class="note">Hash consistency is not identity or correctness proof. No external anchor.</p><button id="auditButton" class="quiet">Inspect recorded hashes</button><div id="auditResults"></div><button data-sector="0" class="quiet">Return to Alpha</button>';
  }
  $('detail').innerHTML=h;renderField();
}
function analyticsHtml(a){
  const g=a.gauges,n=a.network;
  const state=x=>x===null?'Unavailable':x?'Yes':'No';
  const disp=x=>x.available?fmt(x.dispersion)+' (χ² '+fmt(x.chi2)+', df '+x.df+')':x.reason;
  const mat=(m,label)=>'<div class="scroll"><table aria-label="'+label+'"><thead><tr><th>From / to</th>'+stages.map((_,i)=>'<th>'+(i+1)+'</th>').join('')+'</tr></thead><tbody>'+m.map((r,i)=>'<tr><th>'+(i+1)+'</th>'+r.map(v=>'<td data-flow="'+(typeof v==='number'&&v>0)+'">'+esc(v===null?'—':fmt(v))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  let h='<p class="note">Source: '+esc(a.source)+' · window '+esc(a.from||'all')+' to '+esc(a.to||'all')+' · K '+esc(fmt(a.K))+' · comparable exposure '+(a.equalExposure?'confirmed':'not confirmed')+'</p><div class="stats">'+metric(g.days,'Covered days')+metric(g.incomplete,'Incomplete days')+metric(fmt(g.P)+' / '+fmt(g.EP),'Process P / expected')+metric(fmt(g.O)+' / '+fmt(g.EO),'Outcome O / expected')+metric(fmt(g.zP),'zP')+metric(fmt(g.zO),'zO')+metric(fmt(g.conversion),'O/P')+metric(fmt(g.expected),'Expected O/P')+'</div><p class="note">Process dispersion: '+esc(disp(g.DP))+' · Outcome dispersion: '+esc(disp(g.DO))+' · Conversion below expected? '+state(g.queries.conversionBelowExpected)+' · ZP within limit? '+state(g.queries.processWithinLimit)+' · ZO within limit? '+state(g.queries.outcomeWithinLimit)+'</p><h3>Stage-flow network</h3>'+mat(n.F,'Observed handoffs')+'<p class="note">Proposed backward share: '+fmt(n.rhoBack)+' · '+n.transfers+' hand-offs</p><h3>Tensor slices (proposed L/G/B)</h3>';
  h+=select('slice','Event type',n.channels.map(x=>[x,x]),'handoff')+select('tensor','Tensor',[['L','L · occurrences'],['G','G · observed hours'],['B','B · delay/rework hours']],'L')+'<div id="tensorMatrix">'+mat(n.L.map(row=>row.map(cell=>cell[n.channels.indexOf('handoff')])),'Tensor slice')+'</div><p class="note">'+n.timed+' of '+n.total+' event durations recorded. These are candidate guide mappings, not canonical validated tensors.</p>';
  return h;
}
function redrawTensor(){
  if(!analysis)return;const e=$('detail').querySelector('[name="slice"]'),f=$('detail').querySelector('[name="tensor"]');if(!e||!f)return;
  const n=analysis.network,k=n.channels.indexOf(e.value),kind=f.value,values=n[kind].map(row=>row.map(cell=>cell[k]));
  $('tensorMatrix').innerHTML='<div class="scroll"><table aria-label="Tensor slice"><thead><tr><th>From / to</th>'+stages.map((_,i)=>'<th>'+(i+1)+'</th>').join('')+'</tr></thead><tbody>'+values.map((r,i)=>'<tr><th>'+(i+1)+'</th>'+r.map((v,j)=>{const known=n.measured[i][j][k],total=n.L[i][j][k];return '<td data-flow="'+(v>0)+'">'+esc(kind==='L'?fmt(v):known?fmt(v):'—')+(kind==='L'?'':'<small class="note"> '+known+'/'+total+' timed</small>')+'</td>'}).join('')+'</tr>').join('')+'</tbody></table></div>';
}
function obj(f){return Object.fromEntries(new FormData(f))}
async function handleForm(f){
  if(busy)return;const v=obj(f),key=f.dataset.form,t=task(),seq=authEpoch;
  busy=true;const submit=f.querySelector('[type=submit]');submit.disabled=true;notify('Working…');
  try{
    let result,preferred=focus;
    switch(key){
      case 'team':result=await api('/teams','POST',v);break;
      case 'department':result=await api('/departments','POST',v);break;
      case 'departmentTeam':result=await api('/department-teams','POST',v);break;
      case 'fieldMeasurement':result=await api('/tasks/'+t.id+'/field','POST',{...v,version:t.version,plan:Number(v.plan),actual:Number(v.actual)});break;
      case 'project':result=await api('/projects','POST',v);break;
      case 'invite':
        result=await api('/invite','POST',v);
        if(seq!==authEpoch)return;
        $('inviteResult').innerHTML='<div class="item"><strong>One-time invitation · expires in 24 hours</strong><p class="note">Share privately with the intended member. They use Accept invite and choose a password.</p><code class="mono" id="inviteToken">'+esc(result.token)+'</code><button id="copyInvite" class="quiet">Copy token</button></div>';
        f.reset();notify('Invitation created.',true);return;
      case 'createTask': result=await api('/tasks','POST',{...v,target:Number(v.target)});preferred=result.id;break;
      case 'updateTask': result=await api('/tasks/'+t.id,'PATCH',{...v,version:t.version,stage:Number(v.stage),done:Number(v.done),missing:v.missing.split('\n').map(x=>x.trim()).filter(Boolean)});break;
      case 'event': result=await api('/tasks/'+t.id+'/events','POST',{...v,from:Number(v.from),to:Number(v.to),minutes:v.minutes===''?null:Number(v.minutes),quantity:v.quantity===''?null:Number(v.quantity),complete:v.complete==='on'});break;
      case 'evidence':result=await api('/tasks/'+t.id+'/evidence','POST',v);break;
      case 'decision':result=await api('/tasks/'+t.id+'/decisions','POST',{...v,version:t.version});break;
      case 'analytics':
        result=await api('/tasks/'+t.id+'/analytics','POST',{...v,K:v.K===''?null:Number(v.K),equalExposure:v.equalExposure==='on'});
        if(seq!==authEpoch||focus!==t.id)return;analysis=result;renderDetail();notify('Analytics computed. Values are descriptive, not certification.',true);return;
      case 'assistant':
        result=await api('/assistant','POST',{...v,taskId:t.id,consent:v.consent==='on'});
        if(seq!==authEpoch||focus!==t.id)return;answer=result;renderDetail();notify('Proposal returned; no task state changed.',true);return;
      default:throw Error('Unknown action');
    }
    if(seq!==authEpoch)return;
    await refresh({preferred});notify('Recorded to the workspace.',true);
  }catch(e){if(seq===authEpoch)notify(e.message)}finally{busy=false;submit.disabled=false}
}
document.addEventListener('submit',async e=>{
  if(e.target.id==='authForm'){
    e.preventDefault();if(busy)return;busy=true;$('authSubmit').disabled=true;announce('Working…');
    try{
      const v=obj(e.target),mode=authMode;
      if(mode==='login'){const r=await api('/login','POST',v);csrf=r.csrf;await refresh();announce('')}
      else{const r=await api(mode==='setup'?'/setup':'/accept','POST',v);authMode='login';authFields();$('authFields').querySelector('[name="slug"]').value=r.slug;announce('Workspace access ready. Sign in with your credentials.',true)}
    }catch(err){announce(err.message)}finally{busy=false;$('authSubmit').disabled=false}
  }else if(e.target.dataset.form){e.preventDefault();handleForm(e.target)}
});
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.auth){if(!busy){authMode=b.dataset.auth;authFields();announce('')}return}
  if(!ws)return;
  if(b.dataset.sector!==undefined){sector(Number(b.dataset.sector));return}
  if(b.dataset.task){focusTask(b.dataset.task);return}
  if(b.dataset.member){if(busy)return;busy=true;b.disabled=true;try{await api('/members/'+b.dataset.member+'/status','POST',{active:b.dataset.enable==='true'});await refresh();notify('Member access changed. Existing disabled sessions revoked.',true)}catch(err){notify(err.message)}finally{busy=false;b.disabled=false}return}
  if(b.id==='hubReturn'){$('octohead').scrollIntoView({block:'center',behavior:'auto'});document.querySelector('.sector.active')?.focus({preventScroll:true});return}
  if(b.id==='next'){sector(phase+1);return}
  if(b.id==='previous'){sector(phase-1);return}
  if(b.id==='refresh'){try{await refresh();notify('Workspace refreshed.',true)}catch(err){if(err.status===401)showAuth();else notify(err.message)}return}
  if(b.id==='logout'){try{await api('/logout','POST',{});showAuth();announce('Signed out.',true)}catch(err){notify(err.message)}return}
  if(b.id==='copyInvite'){try{await navigator.clipboard.writeText($('inviteToken').textContent);notify('Invitation copied.',true)}catch{notify('Copy the token manually.')}return}
  if(b.id==='auditButton'){try{const r=await api('/audit');if(!$('auditResults'))return;$('auditResults').innerHTML='<p class="note">'+(r.check.valid?'Chain consistent':'Chain mismatch')+' · '+r.check.count+' entries</p>'+items(r.records.slice(0,15).map(x=>item('#'+x.seq+' · '+x.action,dd(x.ts),'<code class="mono">'+esc(x.hash)+'</code>')))}catch(err){notify(err.message)}}
});
$('projectFilter').addEventListener('change',renderQueue);
$('detail').addEventListener('change',e=>{if(['slice','tensor'].includes(e.target.name))redrawTensor()});
(async()=>{authFields();try{const r=await api('/health');$('connection').textContent='Workspace service online · '+r.version;try{await refresh()}catch(e){if(e.status!==401)announce(e.message)}}catch(e){$('connection').textContent=e.message;$('authSubmit').disabled=true}})();
