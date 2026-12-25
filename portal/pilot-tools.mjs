import {payrollPreview,staffing,staffingSamples,projectPreview,cyclePriority} from './pilot-core.mjs';
import {projects} from './pilot-samples.mjs';
const h=(tag,text,attrs={})=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e};
const ugx=n=>'UGX '+Math.round(n).toLocaleString('en-UG');
const fmt=n=>Number.isFinite(n)?n.toFixed(1):'Unavailable';
function mount(root){
 const kind=root.dataset.pilotTool,form=h('form',null,{class:'pilot-form'}),out=h('div',null,{class:'pilot-result','aria-live':'polite',role:'status'});root.replaceChildren(form,out);
 const fields=new Map(),group=h('div',null,{class:'pilot-fields'});form.append(group);
 function field(k,label,v,{type='number',min='0',step='any'}={}){const l=h('label',label),i=h('input',null,{type,required:'',name:k,autocomplete:'off'});i.value=v;if(type==='number'){i.min=min;i.step=step;}l.append(i);group.append(l);fields.set(k,i);return i}
 function pick(k,label,opts){const l=h('label',label),s=h('select',null,{name:k});for(const [v,t] of opts)s.append(h('option',t,{value:v}));l.append(s);group.append(l);fields.set(k,s);return s}
 function v(k){const i=fields.get(k);if(i.type==='number'){if(!i.value.trim()||!Number.isFinite(i.valueAsNumber))throw Error('Complete all numeric fields.');return i.valueAsNumber;}return i.value}
 const metrics=rows=>{const dl=h('dl',null,{class:'pilot-metrics'});for(const [k,t] of rows){const b=h('div');b.append(h('dt',k),h('dd',t));dl.append(b);}return dl};
 function table(headers,rows){const sc=h('div',null,{class:'pilot-scroll'}),t=h('table'),thead=h('thead'),tr=h('tr');headers.forEach(x=>tr.append(h('th',x,{scope:'col'})));thead.append(tr);t.append(thead);const body=h('tbody');rows.forEach(r=>{const tr=h('tr');r.forEach(c=>tr.append(h('td',String(c))));body.append(tr)});t.append(body);sc.append(t);return sc}
 let run;
 if(kind==='payroll'){
 const defaults={revenue:200000,operationsCost:120000,hours:4,expectedQuantity:25,claimedQuantity:20,provenQuantity:18,gainRatio:.6,throughput:6,approvedHours:4,approvedUnits:18,agreedRate:20000,marketRate:25000,difficulty:1.2,quality:1,cashPaid:60000,riskMultiplier:2};
 pick('payMode','Agreed rate basis',[['hourly','Hourly'],['piece','Piece']]);
 const labels={revenue:'Job revenue (UGX)',operationsCost:'Job operating cost (UGX)',hours:'Recorded job hours',expectedQuantity:'Expected units',claimedQuantity:'Claimed units',provenQuantity:'Proven units',gainRatio:'Benchmark gain ratio',throughput:'Benchmark units/hour',approvedHours:'Reviewed hours (sample)',approvedUnits:'Reviewed units (sample)',agreedRate:'Agreed rate (UGX/hour or unit)',marketRate:'Market rate (UGX/hour)',difficulty:'Difficulty multiplier',quality:'Quality factor (0–1)',cashPaid:'Recorded comparison amount (UGX)',riskMultiplier:'Hypothetical points multiplier'};
 for(const [k,n] of Object.entries(defaults))field(k,labels[k],n);
 run=()=>{const select=keys=>Object.fromEntries(keys.map(k=>[k,v(k)]));const r=payrollPreview(globalThis.WorksurfaceCalc,select(['revenue','operationsCost','hours','expectedQuantity','claimedQuantity','provenQuantity']),select(['gainRatio','throughput']),select(['payMode','approvedHours','approvedUnits','agreedRate','marketRate','difficulty','quality','cashPaid']),v('riskMultiplier'));
 out.replaceChildren(metrics([['Job score (never worker score)',r.job.label],['Job gain',ugx(r.job.netGain)],['Evidence gap',fmt(100*r.job.evidenceGap)+'%'],['Estimate gap',fmt(100*r.job.estimateGap)+'%'],['Draft gross pay',ugx(r.grossPayUGX)],['Modeled work value',ugx(r.workValueUGX)],['Gross / comparison gap',ugx(r.cashComparisonUGX)],['Indicative points',r.indicativePoints==null?'Withheld':String(r.indicativePoints)]]),h('p',r.reason),h('p','Gross-pay comparison is not a net wage, tax or legal determination. No pay authorization, export, or equity allocation.'))};
 }else if(kind==='staffing'){
 const s=pick('sector','Pilot sample',[['hotel','Hotel Buffalo — synthetic rooms'],['engineering','Multikonsults — synthetic drawings']]);const keys={open:'Opening backlog',target:'Target backlog',inflow:'Initial net backlog change / time',cycle:'Cycle duration',people:'People on duty',damping:'Damping',arrivals:'Arrivals per time unit',stdHours:'Standard hours per unit',shift:'Hours per person per time unit'};
 for(const [k,label] of Object.entries(keys))field(k,label,staffingSamples.hotel[k],{min:k==='inflow'?'-100000':'0'});
 s.addEventListener('change',()=>{for(const k of Object.keys(keys))fields.get(k).value=staffingSamples[s.value][k];out.replaceChildren(h('p','Sample changed. Recalculate.'));});
 run=()=>{const p={...staffingSamples[v('sector')],...Object.fromEntries(Object.keys(keys).map(k=>[k,v(k)]))},r=staffing(p);if(!r.valid){out.replaceChildren(h('p',r.reason,{role:'alert'}));return}out.replaceChildren(h('p','Time basis: '+p.unit+' · '+p.item+' · sample model, peak approximated on 1,600 intervals.'),metrics([['Estimated units in cycle',fmt(r.items)],['Forecast standard hours (not earned WVU)',fmt(r.standardHours)],['Available hours',fmt(r.availableHours)],['Peak people',String(r.peakPeople)],['Peak at '+p.unit,fmt(r.peakAt)],['Staffing gap',String(r.shortage)],['Average utilization',fmt(r.utilization*100)+'%']]),h('p',r.shortage?'Review coverage or slower recovery; do not automatically change staffing.':'Sample peak fits the headcount; verify skills, breaks and real capacity.'))};
 }else if(kind==='project'){
 const s=pick('sector','Project sample',[['hotel','Refresh 10 guest rooms'],['engineering','Electrical design package']]);field('people','Available people (shared pool)',5,{min:'1',step:'1'});
 run=()=>{const r=projectPreview(projects[v('sector')],v('people'));out.replaceChildren(metrics([['Forecast standard hours',fmt(r.standardHours)],['Dependency-only finish',fmt(r.finishHours)+' h'],['Concurrent peak',String(r.peakPeople)],['Capacity conflict',r.capacityConflict?'Review overlap':'None in modeled pool']]),h('p','Draft critical path, not a committed schedule. Skills, work calendars, indivisible jobs and resource leveling need separate checks.'),table(['Task','Start h','End h','Slack h'],r.rows.map(x=>[x.name,fmt(x.start),fmt(x.end),fmt(x.slack)])))};
 }else if(kind==='cycle'){
 field('today','Scenario review date','2026-12-25',{type:'date'});field('capacity','Shared team hours/day',8,{min:'.1'});
 const items=[{id:'rooms',name:'Room turnaround',hours:12,impact:5,due:'2026-12-28',blocked:false},{id:'stock',name:'Stock check',hours:4,impact:3,due:'2026-12-30',blocked:false},{id:'close',name:'Draft monthly close',hours:10,impact:4,due:'2026-12-31',blocked:false},{id:'invoice',name:'Invoice reviewed work',hours:3,impact:4,due:'2026-12-29',blocked:true}];
 run=()=>{const r=cyclePriority(items,v('today'),v('capacity'));out.replaceChildren(h('p',r.holidayBasis),table(['Ready task','Slack (days)','Priority tier','Fits 5-day queue'],r.ready.map(x=>[x.name,fmt(x.slack),x.tier,x.fitsFiveDays?'Yes':'No'])),h('p','Blocked (not ranked): '+r.blocked.map(x=>x.name).join(', ')),h('p','Draft ordering only. No generated tax obligation, due date or task acceptance.'))};
 }else return;
 const submit=h('button','Calculate sample',{type:'submit',class:'btn primary'});form.append(submit);form.addEventListener('submit',e=>{e.preventDefault();try{run()}catch(err){out.replaceChildren(h('p',err.message,{role:'alert'}))}});
 form.addEventListener('input',()=>{out.replaceChildren(h('p','Inputs changed. Recalculate to review.'));});
 try{run()}catch(err){out.replaceChildren(h('p',err.message,{role:'alert'}))}
}
for(const el of document.querySelectorAll('[data-pilot-tool]'))mount(el);
