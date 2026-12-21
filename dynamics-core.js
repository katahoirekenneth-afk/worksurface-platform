// Worksurface dynamics v1: deterministic, read-only analytics. Not an issuance or verification engine.
(function(root, factory) {
  const api = factory(
    typeof module === 'object' && module.exports ? require('./integrity-core.js') : root.WorksurfaceIntegrity,
    typeof module === 'object' && module.exports ? require('./framework-contract.js') : root.WorksurfaceFramework
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WorksurfaceDynamics = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function(SI, KF) {
  'use strict';
  const VERSION = 1, STAGES = 7;
  const KINDS = ['work','rework','handoff','delay','output','coverage'];
  const CHANNELS = KINDS.slice(0,-1);
  const SOURCES = ['reported','simulation'];
  const MAX_EVENTS = 20000;
  const validDay = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(Date.parse(d+'T00:00:00Z')) && new Date(d+'T00:00:00Z').toISOString().slice(0,10) === d;
  const kampalaDay = (date = new Date()) => new Date(+date + 3*3600000).toISOString().slice(0,10);
  const str = (s,n) => typeof s === 'string' && s.trim().length > 0 && s.length <= n;
  const stage = n => Number.isInteger(n) && n>=0 && n<STAGES;
  const count = n => Number.isSafeInteger(n) && n>=0 && n<=1000000;
  const minutes = n => n===null || (Number.isFinite(n) && n>=0 && n<=1440);
  const near = (a,b) => 1e-9*Math.max(1,Math.abs(a),Math.abs(b));
  const sum = a => a.reduce((s,x)=>s+x,0);
  function validateEvent(e) {
    if (!e || e.version!==VERSION || !str(e.id,128) || !str(e.taskId,128) ||
        !str(e.orgId,256) || !str(e.taskName,300) || !str(e.unit,120) ||
        !validDay(e.day) || typeof e.recordedAt!=='string' ||
        !Number.isFinite(Date.parse(e.recordedAt)) || e.day>kampalaDay(new Date(e.recordedAt)) ||
        !KINDS.includes(e.kind) || !SOURCES.includes(e.source) ||
        !stage(e.from) || !stage(e.to) || !minutes(e.minutes) ||
        typeof e.reference!=='string' || e.reference.length>500 ||
        typeof e.note!=='string' || e.note.length>1000 ||
        (e.source==='reported' && !e.reference.trim())) throw new RangeError('Invalid event or missing reported source reference.');
    if (e.kind==='handoff' ? e.from===e.to : e.from!==e.to) throw new RangeError('A hand-off must change stage; other events stay within one stage.');
    if (e.kind==='output' ? !count(e.quantity) : e.quantity!==null) throw new RangeError('Output requires a whole nonnegative count; other kinds have no output count.');
    if (e.kind==='coverage' && (e.minutes!==null || e.quantity!==null)) throw new RangeError('Coverage is an observation marker, not work.');
    return e;
  }
  const coverageKey = e => JSON.stringify([e.orgId,e.taskId,e.unit,e.source,e.day]);
  function validateLog(raw) {
    if (!Array.isArray(raw) || raw.length>MAX_EVENTS) throw new RangeError('Invalid event register or capacity exceeded.');
    const ids=new Set(), coverage=new Set();
    for (const e of raw) {
      validateEvent(e);
      if(ids.has(e.id)) throw new RangeError('Duplicate event ID.');
      ids.add(e.id);
      if(e.kind==='coverage') {
        const k=coverageKey(e);
        if(coverage.has(k)) throw new RangeError('Only one coverage marker per task, unit, day and source.');
        coverage.add(k);
      } else if(coverage.has(coverageKey(e))) {
        throw new RangeError('A covered day cannot receive later events in this register. Preserve the record and investigate.');
      }
    }
    return raw;
  }
  function append(log,event) {
    validateEvent(event);
    return validateLog([...log,{...event}]);
  }
  function scope(log,{orgId,taskId=null,unit=null,source='reported',from='',to=''}={}) {
    validateLog(log);
    if (!str(orgId,256) || !SOURCES.includes(source) ||
        (from!==''&&!validDay(from)) || (to!==''&&!validDay(to)) || (from&&to&&from>to))
      throw new RangeError('Select a valid organization, source and date window.');
    return log.filter(e=>e.orgId===orgId && (taskId===null||e.taskId===taskId) &&
      (unit===null||e.unit===unit) && e.source===source && (!from||e.day>=from) && (!to||e.day<=to));
  }
  function dailyCounts(events) {
    // Only explicit complete-day markers support zeros or comparable daily counts.
    const groups=new Map();
    for(const e of events) {
      const k=coverageKey(e);
      if(!groups.has(k))groups.set(k,{day:e.day,complete:false,P:0,O:0});
      const g=groups.get(k);
      if(e.kind==='coverage')g.complete=true;
      else if(e.kind==='output')g.O+=e.quantity;
      else g.P++;
    }
    const all=[...groups.values()].sort((a,b)=>a.day.localeCompare(b.day));
    return {complete:all.filter(g=>g.complete),incomplete:all.filter(g=>!g.complete).length};
  }
  function dispersion(values,equalExposure) {
    if (!equalExposure || values.length<3 || !values.every(v=>Number.isSafeInteger(v)&&v>=0))
      return {available:false,reason:'Requires at least three covered days with comparable exposure.'};
    const mean=sum(values)/values.length;
    if (!(mean>0))return {available:false,reason:'Zero mean: dispersion and Pearson χ² are undefined.'};
    const chi2=sum(values.map(v=>(v-mean)**2/mean)), df=values.length-1;
    return {available:true,mean,chi2,df,dispersion:chi2/df,smallExpected:mean<5};
  }
  function gauges(events,{ledger,K,zLimit,dLimit,equalExposure=false}={}) {
    validateLog(events);
    const cohorts=new Set(events.map(e=>JSON.stringify([e.orgId,e.taskId,e.unit,e.source])));
    if(cohorts.size>1)throw new RangeError('Gauges require one task, output unit and source.');
    const {complete,incomplete}=dailyCounts(events);
    const P=complete.length?sum(complete.map(x=>x.P)):null, O=complete.length?sum(complete.map(x=>x.O)):null;
    const L=ledger&&SI.mobLedger(ledger.z0,ledger.b,ledger.N);
    const model=!!(L&&L.sx>0&&L.se>0&&Number.isFinite(K)&&K>=1e-6&&K<=1e9);
    const EP=model?K*L.sx:null, EO=model?K*L.se:null;
    const z=(v,m)=>v!==null&&m!==null&&m>0?(v-m)/Math.sqrt(m):null;
    const zP=z(P,EP), zO=z(O,EO), conversion=P>0&&O!==null?O/P:null, expected=model?EO/EP:null;
    const DP=dispersion(complete.map(x=>x.P),equalExposure), DO=dispersion(complete.map(x=>x.O),equalExposure);
    const within=v=>v===null||!Number.isFinite(zLimit)||zLimit<=0?null:Math.abs(v)<=zLimit+near(v,zLimit);
    const dispersed=d=>!d.available||!Number.isFinite(dLimit)||dLimit<=0?null:d.dispersion>dLimit+near(d.dispersion,dLimit);
    return {days:complete.length,incomplete,P,O,EP,EO,zP,zO,DP,DO,conversion,expected,
      queries:{processWithinLimit:within(zP),outcomeWithinLimit:within(zO),
        conversionBelowExpected:conversion===null||expected===null?null:conversion<expected-near(conversion,expected),
        processOverdispersed:dispersed(DP),outcomeOverdispersed:dispersed(DO)},
      model:model?'ledger-scaled Poisson reference':'unavailable'};
  }
  const matrix=()=>Array.from({length:STAGES},()=>Array(STAGES).fill(0));
  const tensor=()=>Array.from({length:STAGES},()=>Array.from({length:STAGES},()=>Array(CHANNELS.length).fill(0)));
  function network(events) {
    validateLog(events);
    const F=matrix(), L=tensor(), G=tensor(), B=tensor(), measured=tensor();
    let transfers=0,backward=0,timed=0,total=0;
    for(const e of events) {
      if(e.kind==='coverage')continue;
      const i=e.from,j=e.to,k=CHANNELS.indexOf(e.kind);
      total++; L[i][j][k]++;
      if(e.minutes!==null){timed++; measured[i][j][k]++; G[i][j][k]+=e.minutes/60;
        if(e.kind==='delay'||e.kind==='rework')B[i][j][k]+=e.minutes/60;}
      if(e.kind==='handoff'){F[i][j]++;transfers++;if(j<i)backward++;}
    }
    const out=F.map(row=>sum(row)), incoming=F.map((_,j)=>sum(F.map(row=>row[j])));
    const flow=F.map((row,i)=>row.map(n=>out[i]?n/out[i]:null));
    return {F,flow,incoming,out,balance:incoming.map((v,i)=>v-out[i]),transfers,backward,
      rhoBack:transfers?backward/transfers:null,L,G,B,measured,timed,total,channels:[...CHANNELS],
      classification:'USER FRAMEWORK — PROVISIONAL',canonical:false,authorizesAction:false,
      checkpointContract:KF?.VERSION||null};
  }
  return Object.freeze({VERSION,STAGES,KINDS:Object.freeze(KINDS),SOURCES:Object.freeze(SOURCES),MAX_EVENTS,
    validDay,kampalaDay,validateEvent,validateLog,append,scope,dailyCounts,dispersion,gauges,network,checkpoints:KF?.evaluate||null});
});
