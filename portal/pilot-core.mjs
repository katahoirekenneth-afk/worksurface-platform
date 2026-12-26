// REI pilot proposals: synthetic-only, no personnel decisions, no wallet or payroll provider.
// All calculations are draft previews. Existing WorksurfaceCalc owns the payroll formulas.
export const VERSION='REI-PILOT-0.1';
const num=(v,name,min=0,max=1e9)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw Error(name+' is outside the supported range');return v};
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,60}$/.test(x);
export function payrollPreview(calc,job,benchmark,entry,riskMultiplier){
 if(!calc||typeof calc.scoreJob!=='function'||typeof calc.calculatePay!=='function')throw Error('Shared calculation engine unavailable');
 for(const [k,v] of Object.entries({...job,...benchmark,...entry,riskMultiplier}))if(k!=='payMode')num(v,k,0,1e9);
 if(entry.agreedRate<=0||entry.marketRate<=0||entry.difficulty<=0||entry.difficulty>10||riskMultiplier<1||riskMultiplier>10)throw Error('Use positive rates, difficulty and multiplier within the demo bounds');
 if(entry.payMode==='piece'&&entry.approvedUnits>job.provenQuantity)throw Error('Approved units cannot exceed proven units in this sample');
 if(entry.approvedHours>job.hours)throw Error('Approved hours cannot exceed the recorded job hours in this sample');
 return {...payrollShadow(calc,entry,riskMultiplier),job:calc.scoreJob(job,benchmark)};
}
// Shared display boundary: never transmit raw points when compensation is in dispute.
export function payrollShadow(calc,entry,riskMultiplier){
 for(const [k,v] of Object.entries({...entry,riskMultiplier}))if(k!=='payMode')num(v,k,0,1e9);
 if(entry.agreedRate<=0||entry.marketRate<=0||entry.difficulty<=0||entry.difficulty>10||riskMultiplier<1||riskMultiplier>10)throw Error('Use positive rates, difficulty and multiplier within the demo bounds');
 const pay=calc.calculatePay(entry,riskMultiplier);
 if(!Number.isSafeInteger(pay.grossPay)||!Number.isSafeInteger(pay.workValue)||!Number.isSafeInteger(pay.equityPoints))throw Error('Calculation exceeds safe whole-UGX demo range');
 return {version:VERSION,provenance:'SYNTHETIC',status:'SHADOW_ONLY',grossPayUGX:pay.grossPay,workValueUGX:pay.workValue,
 cashComparisonUGX:Math.max(0,pay.grossPay-entry.cashPaid),needsWageReview:pay.needsWageReview,
 indicativePoints:pay.needsWageReview?null:pay.equityPoints,neverPayment:true,
 reason:pay.needsWageReview?'HOLD — reconcile agreed gross compensation against payroll records before considering any separate equity proposal.':'DRAFT — hypothetical points only, no shares or entitlement.'};
}

export const staffingSamples={
 hotel:{open:18,target:12,inflow:2,cycle:8,people:6,damping:.15,response:'corrects',arrivals:5,stdHours:.75,shift:1,unit:'hour',item:'rooms'},
 engineering:{open:30,target:20,inflow:1,cycle:10,people:5,damping:1.4,response:'corrects',arrivals:3,stdHours:8,shift:8,unit:'day',item:'drawings'}
};
// Claude SDD §6–7: damped/reinforced backlog with declared time units.
// Hyperbolic branch uses characteristic exponentials, avoiding cosh×exp overflow.
export function staffing(p){
 for(const k of ['open','target','arrivals','stdHours','shift','cycle','people','damping'])num(p[k],k,['stdHours','shift','cycle','people'].includes(k)?0.0001:0,1e5);
 num(p.inflow,'initial backlog change',-1e5,1e5);if(!Number.isInteger(p.people)||!['hour','day'].includes(p.unit)||p.shift>(p.unit==='hour'?1:24)||!['corrects','reinforces'].includes(p.response)||p.damping>10)throw Error('Invalid workforce model or time basis');
 const x0=p.open-p.target,v0=p.inflow,w=2*Math.PI/p.cycle,a=p.damping*w,d=p.damping**2-(p.response==='corrects'?1:-1),b=v0+a*x0;
 const at=t=>{let x,v;if(Math.abs(d)<1e-9){x=Math.exp(-a*t)*(x0+b*t);v=Math.exp(-a*t)*b-a*x}
 else if(d<0){const k=w*Math.sqrt(-d),co=Math.cos(k*t),si=Math.sin(k*t),e=Math.exp(-a*t);x=e*(x0*co+b*si/k);v=e*(-x0*k*si+b*co)-a*x}
 else{const k=w*Math.sqrt(d),c=(x0+b/k)/2,f=(x0-b/k)/2,u=c*Math.exp((-a+k)*t),z=f*Math.exp((-a-k)*t);x=u+z;v=(-a+k)*u+(-a-k)*z}return {x,v,open:p.target+x,output:p.arrivals-v}};
 let peak=-Infinity,min=Infinity,minOpen=Infinity,peakAt=0;const samples=1600;for(let i=0;i<=samples;i++){const t=i*p.cycle/samples,r=at(t),n=r.output*p.stdHours/p.shift; if(n>peak){peak=n;peakAt=t}min=Math.min(min,r.output);minOpen=Math.min(minOpen,r.open)}
 const items=p.arrivals*p.cycle-(at(p.cycle).x-x0),hours=items*p.stdHours,available=p.people*p.shift*p.cycle;
 if(![peak,min,minOpen,items,hours,available].every(Number.isFinite)||min<-1e-7||minOpen<-1e-7||items<0) return {valid:false,reason:'Model requires negative output/backlog or exceeds numerical bounds. Revise assumptions.'};
 const peakPeople=Math.ceil(Math.max(0,peak)-1e-10);
 return {valid:true,provenance:'SYNTHETIC_MODEL',peakPeople,peakAt,shortage:Math.max(0,peakPeople-p.people),items,standardHours:hours,availableHours:available,averagePeople:hours/(p.shift*p.cycle),utilization:hours/available,unit:p.unit,approximatePeak:true};
}
// PERT effort and precedence-only critical path. Resource overlap is explicit, never hidden.
export function projectPreview(tasks,available){
 num(available,'team capacity',1,10000);if(!Number.isInteger(available)||!Array.isArray(tasks)||tasks.length<1||tasks.length>60)throw Error('Use 1–60 tasks and whole people');
 const map=new Map(),out=new Map(),mark=new Set(),order=[];
 for(const t of tasks){if(!id(t.id)||map.has(t.id)||typeof t.name!=='string'||!t.name.trim()||!Array.isArray(t.after))throw Error('Invalid or duplicate task identity');
 for(const k of ['low','likely','high','people'])num(t[k],k,k==='people'?1:0,100000);
 if(t.low>t.likely||t.likely>t.high||t.high===0||!Number.isInteger(t.people)||t.people>available)throw Error('Invalid effort order or team capacity');
 if(new Set(t.after).size!==t.after.length)throw Error('Duplicate dependency');map.set(t.id,t)}
 function visit(k){if(out.has(k))return;if(mark.has(k))throw Error('Dependency cycle');const t=map.get(k);if(!t)throw Error('Missing dependency '+k);mark.add(k);t.after.forEach(visit);const effort=(t.low+4*t.likely+t.high)/6,start=Math.max(0,...t.after.map(x=>out.get(x).end));out.set(k,{id:k,name:t.name,people:t.people,effort,start,end:start+effort/t.people});order.push(k);mark.delete(k)}
 map.forEach((_,k)=>visit(k));const rows=order.map(k=>out.get(k)),finish=Math.max(...rows.map(r=>r.end));let peak=0;
 for(const t of new Set(rows.map(r=>r.start))) peak=Math.max(peak,rows.filter(r=>r.start<=t&&r.end>t).reduce((s,r)=>s+r.people,0));
 for(const k of [...order].reverse()){const r=out.get(k),end=Math.min(finish,...tasks.filter(t=>t.after.includes(k)).map(t=>out.get(t.id).lateStart));r.lateStart=end-(r.end-r.start);r.slack=Math.max(0,r.lateStart-r.start);r.critical=r.slack<1e-7}
 return {provenance:'SYNTHETIC_MODEL',standardHours:rows.reduce((s,r)=>s+r.effort,0),finishHours:finish,peakPeople:peak,capacityConflict:peak>available,rows,proposalOnly:true};
}
// Task-only priority, no legal date inference, no employment actions. Workdays Mon–Fri; holidays not assumed.
function date(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))throw Error('Date must be YYYY-MM-DD');const t=Date.parse(v+'T00:00:00Z');if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==v)throw Error('Invalid date');return t}
function workdays(a,b){let n=0,sign=a>b?-1:1;const lo=Math.min(a,b),hi=Math.max(a,b);if((hi-lo)/86400000>366)throw Error('Planning horizon exceeds one year');for(let t=lo;t<hi;t+=86400000){const d=new Date(t).getUTCDay();if(d!==0&&d!==6)n++}return sign*n}
export function cyclePriority(items,today,capacity){
 const t=date(today);num(capacity,'team hours per day',.001,10000);if(!Array.isArray(items)||items.length>60)throw Error('At most 60 tasks');
 const seen=new Set(),rows=items.map(x=>{if(!id(x.id)||seen.has(x.id))throw Error('Invalid task ID');seen.add(x.id);num(x.hours,'effort',.001,10000);num(x.impact,'delay impact',1,5);const due=date(x.due),slack=workdays(t,due)-x.hours/capacity;
 return {...x,slack,tier:x.blocked?0:slack<0?1:slack<2?2:3,ratio:x.impact/x.hours}});
 const ready=rows.filter(x=>!x.blocked).sort((a,b)=>a.tier-b.tier||(a.tier<3?a.slack-b.slack:b.ratio-a.ratio)||a.id.localeCompare(b.id));let used=0;
 // Combined five-working-day capacity, not per-item capacity.
 return {provenance:'SYNTHETIC_MODEL',ready:ready.map(x=>{used+=x.hours;return {...x,fitsFiveDays:used<=5*capacity}}),blocked:rows.filter(x=>x.blocked),capacity,holidayBasis:'Mon–Fri only; verified actual calendar and statutory deadlines required',proposalOnly:true};
}
