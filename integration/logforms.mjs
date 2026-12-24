// WS-12 historical intake: browser-local synthetic lab only. No raw file persistence or neural labels.
import {canonical,digest} from './core.mjs';
export const VERSION='rei-log-intake-v0.2';
const fail=(ok,msg)=>{if(!ok)throw Error(msg)},MAX_ROWS=5000,MAX_DAYS=366,MAX_GROUPS=40;
const mapNames={date:['date','day','log date'],task:['task','activity','job','service','operation','description'],count:['count','qty','quantity','units','jobs','guests','rooms','attempted'],accepted:['accepted','successes','accepted units','successful units'],duration:['duration','minutes','mins','hours','hrs','elapsed minutes','elapsed hours','duration minutes','duration hours','duration min','duration h'],timedUnits:['timed units','measured units'],outcome:['status','completed','done','outcome','result','success'],cost:['cost','cost ugx','actual cost','actual cost ugx'],entryId:['entry id','record id','log id','shift id']};
const norm=s=>String(s).trim().toLowerCase().replace(/[_-]+/g,' ').replace(/\s+/g,' ');
const pii=h=>!mapNames.count.includes(norm(h))&&/(?:^|\b)(?:name|guest|customer|client|phone|tel|telephone|email|e mail|nin|passport|address|national id|personal id|staff id|employee id|contact)(?:\b|$)/i.test(norm(h));
export function parseCSV(text){
 fail(typeof text==='string'&&text.length<=1048576,'CSV exceeds 1 MiB limit');text=text.replace(/^\uFEFF/,'');
 let record=[],cell='',state='start',line=1,start=1,rows=[];
 const endCell=()=>{record.push(cell.trim());cell='';state='start'},endRow=()=>{endCell();if(record.some(v=>v!==''))rows.push({line:start,cells:record});record=[];fail(rows.length<=MAX_ROWS+1,'CSV row limit exceeded')};
 for(let i=0;i<text.length;i++){const c=text[i];
  if(state==='quoted'){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else state='after'}else{cell+=c;if(c==='\n')line++}continue}
  if(c===',' ){endCell();continue}
  if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;endRow();line++;start=line;continue}
  if(state==='after'){fail(c===' '||c==='\t','Unexpected characters after quoted field at line '+line);continue}
  if(c==='"'){fail(state==='start'&&cell==='','Unexpected quote at line '+line);state='quoted';continue}
  state='plain';cell+=c;fail(cell.length<=30000,'CSV cell too long')
 }
 fail(state!=='quoted','Unclosed quoted CSV field');if(cell||record.length||state==='after')endRow();
 fail(rows.length>=2,'CSV must include headers and data');const headers=rows.shift().cells;
 fail(headers.length<=80&&headers.every(h=>h&&h.length<=150)&&new Set(headers.map(norm)).size===headers.length,'Empty, duplicate or excessive headers');
 const problems=[],body=[];for(const r of rows){if(r.cells.length!==headers.length)problems.push({line:r.line,reason:'Column count differs from header'});else body.push(r)}
 return {headers,body,problems};
}
export function detectMapping(headers){
 const map={},excluded=[],ambiguous=[];
 headers.forEach((h,i)=>{if(pii(h)){excluded.push(i);return}for(const [key,aliases] of Object.entries(mapNames))if(aliases.includes(norm(h))){if(map[key]!==undefined){ambiguous.push(key);map[key]=null}else map[key]=i}});
 return {map,excluded,ambiguous,durationUnit:map.duration!=null&&/hour|hrs|duration h$/.test(norm(headers[map.duration]))?'h':map.duration!=null&&/min/.test(norm(headers[map.duration]))?'min':null};
}
const strictDate=s=>{if(!/^\d{4}-\d\d-\d\d$/.test(s))return null;const d=new Date(s+'T00:00:00.000Z');return Number.isFinite(d.valueOf())&&d.toISOString().slice(0,10)===s?s:null};
function parseDate(s,format){return format==='DMY'&&/^\d\d\/\d\d\/\d{4}$/.test(s)?strictDate(s.split('/').reverse().join('-')):format==='ISO'?strictDate(s):null}
const numeric=(s,integer=false)=>{if(s==null||s==='')return null;fail(/^\d+(?:\.\d+)?$/.test(s),'Invalid nonnegative numeric cell');const v=Number(s);fail(Number.isFinite(v)&&v<=1e7&&(!integer||Number.isSafeInteger(v)),'Invalid or excessive numeric cell');return v};
const acceptedStatus=s=>/^(?:1|y|yes|true|done|completed|success|ok|accepted)$/i.test(s)?true:/^(?:0|n|no|false|failed|rejected|not done|not completed)$/i.test(s)?false:null;
const privacyHint=s=>/@|https?:\/\/|\b(?:mr|mrs|ms|dr|prof)\.?\s+[A-Z]|\b\d{7,}\b/i.test(s);
export function normalize(csv,options){
 const {map,dateFormat='ISO',durationUnit,statusMeansAll=false,oneRowOneUnit=false,durationCoversAll=false}=options;
 fail(map&&Object.keys(map).every(k=>Object.hasOwn(mapNames,k)),'Unknown mapping field');
 const chosen=Object.values(map).filter(i=>i!==null&&i!==undefined);fail(new Set(chosen).size===chosen.length,'A source column cannot map to multiple fields');
 chosen.forEach(i=>fail(Number.isSafeInteger(i)&&i>=0&&i<csv.headers.length&&!pii(csv.headers[i]),'Invalid or excluded column mapping'));
 fail(map.date!=null&&map.task!=null,'Date and task mapping required');fail(map.count!=null||oneRowOneUnit,'Declare quantity column or one unit per row');
 fail(map.duration==null||['min','h'].includes(durationUnit),'Explicit duration unit required');
 fail(['ISO','DMY'].includes(dateFormat),'Explicit date format required');
 const records=[],problems=[...csv.problems],warnings=[],seen=new Set(),entryIds=new Set();
 for(const r of csv.body){
  try{
   const get=k=>map[k]==null?'':r.cells[map[k]],date=parseDate(get('date'),dateFormat),task=get('task');
   fail(date&&task&&task.length<=200,'Invalid calendar date or task');fail(!privacyHint(task),'Possible personal identifier in task; redact and re-upload');
   const count=map.count==null?1:numeric(get('count'),true);fail(count!==null,'Missing quantity');
   let known=numeric(get('accepted'),true);fail(known===null||known<=count,'Accepted units exceed attempted units');
   const status=acceptedStatus(get('outcome'));if(map.outcome!=null&&get('outcome')&&status===null)warnings.push({line:r.line,reason:'Unrecognized or incomplete status; outcome unknown unless accepted quantity provided'});
   if(statusMeansAll&&status!==null){const all=status?count:0;fail(known===null||known===all,'Status and accepted count conflict');known=known??all}
   let minutes=numeric(get('duration')),timed=numeric(get('timedUnits'),true);if(minutes!==null&&durationUnit==='h')minutes*=60;
   if(minutes!==null&&timed===null&&durationCoversAll&&count>0)timed=count;
   if(minutes===null&&timed!==null)throw Error('Timed units without duration');
   if(minutes!==null&&timed===null){warnings.push({line:r.line,reason:'Duration without covered units; timing excluded'});minutes=null}
   fail(timed===null||timed>0&&timed<=count,'Timed units must be positive and at most attempted quantity');
   const cost=numeric(get('cost')); // UGX only, never infer revenue as cost.
   const entry=get('entryId');if(entry)fail(/^[A-Za-z0-9_.:-]{1,100}$/.test(entry)&&!privacyHint(entry),'Invalid entry identifier');
   const cleaned={date,task,count,accepted:known,timedUnits:timed,minutes,cost};
   const key=canonical([entry||null,cleaned]);fail(!seen.has(key)&&(!entry||!entryIds.has(entry)),'Duplicate entry requires correction or distinct entry ID');
   seen.add(key);if(entry)entryIds.add(entry);records.push({...cleaned,entryId:entry||null,line:r.line});
  }catch(e){problems.push({line:r.line,reason:e.message})}
 }
 fail(records.length>0,'No valid de-identified entries; correct mapping or file');
 return {records,problems,warnings,excludedCount:csv.headers.filter(pii).length};
}
const words=s=>norm(s).replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w.length>1&&!['the','and','of','to','in','for','or','a','with','as','on'].includes(w));
export function candidateMatches(alias,steps){
 const docs=steps.map(s=>({s,tokens:new Set(words(s.text))})),q=new Set(words(alias)),df=new Map();for(const d of docs)for(const w of d.tokens)df.set(w,(df.get(w)||0)+1);
 const weight=w=>1+Math.log((docs.length+1)/((df.get(w)||0)+1)),norm2=t=>[...t].reduce((n,w)=>n+weight(w)**2,0);
 return docs.map(d=>({stepId:d.s.stepId,score:!q.size||!d.tokens.size?0:[...q].reduce((n,w)=>n+(d.tokens.has(w)?weight(w)**2:0),0)/Math.sqrt(norm2(q)*norm2(d.tokens))})).sort((a,b)=>b.score-a.score||a.stepId.localeCompare(b.stepId)).slice(0,3);
}
function daysBetween(from,to){fail(strictDate(from)&&strictDate(to)&&from<=to,'Invalid period');const n=(Date.parse(to)-Date.parse(from))/86400000+1;fail(n<=MAX_DAYS,'Period must not exceed 366 days');return Array.from({length:n},(_,i)=>new Date(Date.parse(from)+i*86400000).toISOString().slice(0,10))}
function summarizeRows(rows){const attempted=rows.reduce((n,r)=>n+r.count,0),known=rows.filter(r=>r.accepted!==null),timed=rows.filter(r=>r.minutes!==null),knownAttempts=known.reduce((n,r)=>n+r.count,0),accepted=known.reduce((n,r)=>n+r.accepted,0),timedUnits=timed.reduce((n,r)=>n+r.timedUnits,0),minutes=timed.reduce((n,r)=>n+r.minutes,0),costs=rows.filter(r=>r.cost!==null);return {entries:rows.length,attempted,knownAttempts,accepted,timedUnits,minutes,costKnownEntries:costs.length,costUGX:costs.length?costs.reduce((n,r)=>n+r.cost,0):null}}
function packSteps(pack,sector){const steps=pack?.sectors?.[sector];fail(pack.version==='REI-ONET-31.1-sector-v1'&&Array.isArray(steps)&&steps.length>0&&new Set(steps.map(s=>s.stepId)).size===steps.length,'Invalid sector template pack');return steps}
export async function prepareDraft(text,options,pack){
 fail(options.origin==='SYNTHETIC','Public lab accepts synthetic test logs only');
 const csv=parseCSV(text),clean=normalize(csv,options),steps=packSteps(pack,options.sector),dates=clean.records.map(r=>r.date).sort(),from=options.from||dates[0],to=options.to||dates.at(-1);
 const days=daysBetween(from,to);fail(clean.records.every(r=>r.date>=from&&r.date<=to),'Period excludes valid rows; correct the period or file');
 const names=new Map();for(const r of clean.records){if(!names.has(r.task))names.set(r.task,[]);names.get(r.task).push(r)}fail(names.size<=MAX_GROUPS,'Too many distinct task names for one intake');
 const groups=[...names].map(([alias,rows],i)=>{const candidates=candidateMatches(alias,steps),best=candidates[0],second=candidates[1],summary=summarizeRows(rows),ratios=rows.filter(r=>r.minutes!==null&&r.timedUnits>0).map(r=>r.minutes/r.timedUnits).sort((a,b)=>a-b),mid=Math.floor(ratios.length/2);summary.medianMinutesPerTimedUnit=ratios.length?(ratios.length%2?ratios[mid]:(ratios[mid-1]+ratios[mid])/2):null;summary.observedSuccessRate=summary.knownAttempts?summary.accepted/summary.knownAttempts:null;return {id:'g'+(i+1),alias,rows,summary,rowDays:[...new Set(rows.map(r=>r.date))].sort(),candidates,weak:!best||best.score<0.5||best.score-(second?.score??0)<=0.05}});
 const payload={version:VERSION,origin:'SYNTHETIC',sector:options.sector,packVersion:pack.version,packHash:await digest(pack),period:{from,to,days:days.length},groups,problems:clean.problems,warnings:clean.warnings,excludedCount:clean.excludedCount,options:{dateFormat:options.dateFormat||'ISO',durationUnit:options.durationUnit??null,oneRowOneUnit:!!options.oneRowOneUnit,statusMeansAll:!!options.statusMeansAll,durationCoversAll:!!options.durationCoversAll}};
 return {...payload,draftHash:await digest(payload)};
}
function dateset(values,period){fail(Array.isArray(values)&&new Set(values).size===values.length,'Duplicate or invalid coverage dates');const s=[...values].sort();fail(s.every(d=>strictDate(d)&&d>=period.from&&d<=period.to),'Coverage outside reviewed period');return s}
export async function approveDraft(draft,decisions,pack){
 const {draftHash,...payload}=draft;fail(await digest(payload)===draftHash,'Draft changed after review; regenerate summary');fail(draft.origin==='SYNTHETIC'&&draft.version===VERSION&&await digest(pack)===draft.packHash,'Draft or template mismatch');
 const steps=packSteps(pack,draft.sector),allowed=new Set(steps.map(s=>s.stepId)),by=new Map(decisions.map(d=>[d.groupId,d]));
 fail(decisions.length===draft.groups.length&&by.size===decisions.length&&draft.groups.every(g=>by.has(g.id)),'Decide every task explicitly');
 const merged=new Map(),review=[];
 for(const g of draft.groups){const d=by.get(g.id);fail(typeof d.approved==='boolean','Approve or reject every task');if(!d.approved){review.push({groupId:g.id,approved:false});continue}
  fail(d.confirmed===true&&allowed.has(d.stepId),'Human-checked valid template match required');
  const unit=String(d.unit||'').trim();fail(/^[A-Za-z][A-Za-z0-9 /_-]{0,39}$/.test(unit),'Declare a task output unit');
  const observed=dateset(d.observed,draft.period),closed=dateset(d.closed||[],draft.period);fail(observed.length>0&&observed.every(x=>!closed.includes(x))&&g.rowDays.every(x=>observed.includes(x)),'Every approved entry needs explicit complete-day coverage, with no closed-day overlap');
  const k=d.stepId,prior=merged.get(k);if(prior)fail(prior.unit===unit&&canonical(prior.observed)===canonical(observed)&&canonical(prior.closed)===canonical(closed),'Aliases for the same task need identical unit and coverage; review separately');
  const x=prior||{stepId:k,unit,observed,closed,rows:[],seen:new Set()};for(const r of g.rows){const item={date:r.date,count:r.count,accepted:r.accepted,timedUnits:r.timedUnits,minutes:r.minutes,cost:r.cost},key=canonical([r.entryId,item]);fail(!x.seen.has(key),'Potential duplicate across aliases; provide distinct source entry IDs or correct file');x.seen.add(key);x.rows.push(item)}merged.set(k,x);
  review.push({groupId:g.id,approved:true,stepId:k,unit,observed,closed,confirmed:true});
 }
 fail(merged.size>0,'No tasks approved');
 const days=daysBetween(draft.period.from,draft.period.to),tasks=[...merged.values()].sort((a,b)=>a.stepId.localeCompare(b.stepId)),layers=['attempted','accepted','knownAttempts','minutes','timedUnits','entries','costUGX','costKnownEntries'];
 const T=tasks.map(t=>days.map(date=>{if(!t.observed.includes(date))return Array(layers.length).fill(null);const v=summarizeRows(t.rows.filter(r=>r.date===date));return layers.map(k=>v[k])}));
 const coverage=tasks.map(t=>days.map(d=>t.observed.includes(d)?'observed':t.closed.includes(d)?'closed':'missing'));
 const out={version:VERSION,origin:'SYNTHETIC',eligibility:'LAB_ONLY',template:{version:draft.packVersion,hash:draft.packHash,sourceSHA256:pack.sourceSHA256},sector:draft.sector,sourceDraftHash:draftHash,approvedAt:new Date().toISOString(),reviewer:'SIMULATED_REVIEWER',review,axes:{task:tasks.map(t=>t.stepId),unit:tasks.map(t=>t.unit),day:days,layer:layers},coverage,T,statistics:{rejectedGroups:review.filter(d=>!d.approved).length,skippedRows:draft.problems.length,excludedHeaders:draft.excludedCount},exactQLabels:0};
 return {...out,approvalHash:await digest(out)};
}
// Regularized lower incomplete gamma, with bounded series/continued fraction.
function logGamma(z){const p=[676.5203681218851,-1259.1392167224028,771.3234287776531,-176.6150291621406,12.5073432786869,-0.13857109526572,9.984369578019572e-6,1.5056327351493116e-7];z-=1;let a=.9999999999998099;for(let i=0;i<p.length;i++)a+=p[i]/(z+i+1);const t=z+7.5;return .5*Math.log(2*Math.PI)+(z+.5)*Math.log(t)-t+Math.log(a)}
function gammaP(a,x){if(x<=0)return 0;const pref=Math.exp(a*Math.log(x)-x-logGamma(a));if(x<a+1){let u=1/a,s=u;for(let i=1;i<=10000;i++){u*=x/(a+i);s+=u;if(Math.abs(u)<=Math.abs(s)*1e-13)return Math.min(1,s*pref)}}else{let b=x+1-a,c=1e300,d=1/b,h=d;for(let i=1;i<=10000;i++){const an=-i*(i-a);b+=2;d=an*d+b;if(Math.abs(d)<1e-300)d=1e-300;c=b+an/c;if(Math.abs(c)<1e-300)c=1e-300;d=1/d;const x=d*c;h*=x;if(Math.abs(x-1)<1e-13)return Math.max(0,1-pref*h)}}throw Error('Gamma CDF did not converge')}
function gammaInterval(a,b){if(a>100000){const q=z=>Math.max(0,a*(1-1/(9*a)+z/(3*Math.sqrt(a)))**3/b);return {values:[q(-1.95996398454),q(1.95996398454)],method:'Wilson-Hilferty approximation (large shape)'}}const quantile=p=>{let lo=0,hi=Math.max(1,a+12*Math.sqrt(a));while(gammaP(a,hi)<p)hi*=2;for(let i=0;i<64;i++){const mid=(lo+hi)/2;if(gammaP(a,mid)<p)lo=mid;else hi=mid}return (lo+hi)/(2*b)};return {values:[quantile(.025),quantile(.975)],method:'Gamma CDF numerical equal-tailed credible interval'}}
export function frequencyCategory(x){if(x>=8)return 7;if(x>1)return 6;if(x>=1)return 5;if(x*7>1)return 4;if(x*30>1)return 3;if(x*365>1)return 2;return 1}
export async function recalibrate(approved){
 const {approvalHash,...payload}=approved;fail(await digest(payload)===approvalHash&&approved.eligibility==='LAB_ONLY'&&approved.origin==='SYNTHETIC','Reviewed approval hash required');
 const {axes,T,coverage}=approved;
 fail(approved.version===VERSION&&approved.reviewer==='SIMULATED_REVIEWER'&&approved.exactQLabels===0&&Array.isArray(axes?.task)&&axes.task.length>0&&new Set(axes.task).size===axes.task.length&&axes.task.length<=MAX_GROUPS&&axes.unit?.length===axes.task.length&&axes.day?.length>0&&axes.day.length<=MAX_DAYS&&canonical(axes.day)===canonical(daysBetween(axes.day[0],axes.day.at(-1)))&&canonical(axes.layer)===canonical(['attempted','accepted','knownAttempts','minutes','timedUnits','entries','costUGX','costKnownEntries']),'Invalid approved tensor axes');
 fail(Array.isArray(T)&&Array.isArray(coverage)&&T.length===axes.task.length&&coverage.length===T.length,'Invalid tensor dimensions');
 for(let i=0;i<T.length;i++){fail(Array.isArray(T[i])&&Array.isArray(coverage[i])&&T[i].length===axes.day.length&&coverage[i].length===axes.day.length,'Invalid day dimensions');for(let j=0;j<T[i].length;j++){const c=T[i][j],st=coverage[i][j];fail(Array.isArray(c)&&c.length===8&&['observed','missing','closed'].includes(st),'Invalid tensor cell');if(st!=='observed'){fail(c.every(v=>v===null),'Unobserved day must remain null');continue}
 const integer=v=>Number.isSafeInteger(v)&&v>=0;fail([0,1,2,4,5,7].every(k=>integer(c[k]))&&Number.isFinite(c[3])&&c[3]>=0&&(c[6]===null||Number.isFinite(c[6])&&c[6]>=0)&&c[1]<=c[2]&&c[2]<=c[0]&&c[4]<=c[0]&&c[7]<=c[5]&&(c[4]>0||c[3]===0)&&(c[7]>0?c[6]!==null:c[6]===null),'Invalid observed counts or denominators');}}
 return approved.axes.task.map((stepId,i)=>{const rows=approved.T[i].filter((_,j)=>approved.coverage[i][j]==='observed'),days=rows.length;fail(days>0,'Observed coverage required');const sum=k=>rows.reduce((n,c)=>n+(c[k]??0),0),k=sum(0),success=sum(1),known=sum(2),minutes=sum(3),timed=sum(4),mean=k/days,a=1+k,b=.2+days;
 const interval=gammaInterval(a,b),disp=days>=3&&mean>0?rows.reduce((n,r)=>n+(r[0]-mean)**2,0)/(days-1)/mean:null;
 return {stepId,unit:approved.axes.unit[i],observedDays:days,missingDays:approved.coverage[i].filter(x=>x==='missing').length,closedDays:approved.coverage[i].filter(x=>x==='closed').length,attempts:k,knownOutcomeAttempts:known,timedUnits:timed,observedRatePerDay:mean,lambdaPerDay:a/b,lambdaCredible95:interval.values,intervalMethod:interval.method,prior:{shape:1,rateDays:.2,source:'ASSISTANT_PROPOSED_WEAK_PRIOR_NOT_ONET'},observedSuccessRate:known?success/known:null,successRate:known?(1+success)/(2+known):null,meanMinutesPerUnit:timed?minutes/timed:null,frequencyCategory:frequencyCategory(mean),frequencyBasis:'REI heuristic per comparable 8-hour workday; not O*NET survey rating',dispersion:disp,dispersionNote:disp===null?'Unavailable: needs >=3 comparable observed days and positive mean':disp>1.5?'Review burstiness/exposure before choosing a count model':'Descriptive only; not evidence of Poisson fit',entries:sum(5),approvalHash,exactQLabels:0,eligibility:'LAB_ONLY'};
 })
}
