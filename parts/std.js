// ================= Standards: ILOSTAT data, ILO work study, task templates =================
const ILO={retrieved:'2026-12-18',api:'https://sdmx.ilo.org/rest/data/ILO,',
  ear:{df:'DF_EAR_EHRA_SEX_OCU_CUR_NB',year:2021,label:'Average hourly earnings of employees, UGX, both sexes',src:'Uganda National Labour Force Survey 2021, via ILOSTAT',
    by:{'1':24421.277,'2':12277.63,'3':5656.527,'4':3494.597,'5':1559.953,'6':1238.392,'7':2261.811,'8':2740.676,'9':1137.037,'0':2573.239,total:3511.786},skill:{1:1137.037,2:2003.493,'3–4':11657.956}},
  how:{df:'DF_HOW_TEMP_SEX_OCU_NB',year:2021,label:'Average weekly hours actually worked per employed person',src:'Uganda National Labour Force Survey 2021, via ILOSTAT',
    by:{'1':48.11,'2':44.23,'3':51,'4':48.85,'5':53.38,'6':32.69,'7':45.51,'8':59.86,'9':42.32,'0':62.41,total:44.44}},
  cpi:{df:'DF_CPI_NCYR_COI_RT',label:'National CPI, all items, % change on a year earlier',by:{2022:7.2,2023:5.35,2024:3.32,2025:3.58,2026:3.72},note:'2026 is the average of January–October.'},
  prod:{df:'DF_GDP_2HRW_NOC_NB',perHour:3.2,perWorker:6949.16,year:2026,label:'Output per hour worked and per worker, GDP at constant 2021 international $ (PPP), ILO modelled estimates'}};
const UPR=Object.values(ILO.cpi.by).reduce((a,x)=>a*(1+x/100),1);   // 2021 → 2026 price level
const iloHour=major=>{const k=String(major).replace(/^0\d$/,'0');const v=ILO.ear.by[k];return v?v*UPR:null};
const iloWeek=major=>ILO.how.by[String(major).replace(/^0\d$/,'0')]||ILO.how.by.total;
const PRESET_ILO={1:Math.round(ILO.ear.skill[1]*UPR),2:Math.round(ILO.ear.skill[2]*UPR),3:Math.round(ILO.ear.by['3']*UPR),4:Math.round(ILO.ear.by['2']*UPR)};
const TT={RC:'Routine cognitive',RM:'Routine manual',NRA:'Non-routine analytical',NRI:'Non-routine interpersonal',NRM:'Non-routine manual'};
// REI planning templates. ISCO-08 unit groups are ILO codes; hours, learning rates and checklists are REI starting estimates to replace with your own measurements.
const TPLS={
 stock:{n:'Stock count',kw:/stock|inventory|count/i,unit:'item counted',isco8:'4321 Stock clerks',wv:{isco:'4',edu:3,t1:0.05,lr:95,ttype:'RC',novelty:'routine'},ev:'production',chk:['Count sheets printed','Stock list exported from the system','Second counter assigned']},
 invoice:{n:'Invoice processing',kw:/invoice|bill|payable/i,unit:'invoice processed',isco8:'4311 Accounting and bookkeeping clerks',wv:{isco:'4',edu:4,t1:0.25,lr:90,ttype:'RC',novelty:'routine'},ev:'output',chk:['Supplier statements','Purchase orders to match','Approval limits confirmed']},
 dispatch:{n:'Dispatch reconciliation',kw:/dispatch|rider|trip|deliver/i,unit:'trip reconciled',isco8:'4323 Transport clerks',wv:{isco:'4',edu:3,t1:0.1,lr:95,ttype:'RC',novelty:'routine'},ev:'output',chk:['Rider trip logs','Mobile money statement','Route list']},
 onboard:{n:'Client or lender onboarding (KYC)',kw:/onboard|kyc|lender|loan|client/i,unit:'client onboarded',isco8:'3312 Credit and loans officers',wv:{isco:'3',edu:5,t1:12,lr:90,ttype:'NRI',novelty:'new'},ev:'output',chk:['KYC document checklist','Signed agreement template','Collection account']},
 survey:{n:'Field price or market survey',kw:/survey|price|market|enumerat/i,unit:'price point',isco8:'4227 Survey and market research interviewers',wv:{isco:'4',edu:3,t1:0.15,lr:92,ttype:'NRI',novelty:'routine',locf:0.9},ev:'production',chk:['Questionnaire','Market list','Enumerator briefing']},
 layout:{n:'Layout or process design',kw:/layout|design|redesign|plan/i,unit:'layout',isco8:'2141 Industrial and production engineers',wv:{isco:'2',edu:6,t1:60,lr:100,ttype:'NRA',novelty:'new'},ev:'output',chk:['Floor measurements','Equipment list','Supplier quotes']},
 maint:{n:'Equipment maintenance',kw:/maint|repair|service|machine/i,unit:'service done',isco8:'7233 Agricultural and industrial machinery mechanics and repairers',wv:{isco:'7',edu:3,t1:3,lr:95,ttype:'NRM',novelty:'routine'},ev:'output',chk:['Spare parts in stock','Service manual','Lock-out tags']},
 entry:{n:'Data entry',kw:/data entry|capture|record|digitis/i,unit:'record',isco8:'4132 Data entry clerks',wv:{isco:'4',edu:3,t1:0.03,lr:92,ttype:'RC',novelty:'routine'},ev:'production',chk:['Source documents','Entry form or template','Validation rules']},
 train:{n:'Training session',kw:/train|workshop|session|course/i,unit:'session delivered',isco8:'2424 Training and staff development professionals',wv:{isco:'2',edu:6,t1:8,lr:90,ttype:'NRI',novelty:'routine'},ev:'output',chk:['Lesson plan','Venue booked','Attendance list']},
 drive:{n:'Goods delivery',kw:/van|driver|transport|haul/i,unit:'delivery',isco8:'8322 Car, taxi and van drivers',wv:{isco:'8',edu:2,t1:0.75,lr:97,ttype:'RM',novelty:'routine'},ev:'output',chk:['Delivery notes','Vehicle checked','Fuel allocated']},
 clean:{n:'Cleaning',kw:/clean|janitor|sanit/i,unit:'room cleaned',isco8:'9112 Cleaners and helpers in offices, hotels and other establishments',wv:{isco:'9',edu:1,t1:0.5,lr:97,ttype:'RM',novelty:'routine'},ev:'output',chk:['Supplies issued','Area schedule','Safety signs']},
 software:{n:'Software feature',kw:/software|feature|app|code|website/i,unit:'feature',isco8:'2512 Software developers',wv:{isco:'2',edu:6,t1:24,lr:85,ttype:'NRA',novelty:'new'},ev:'output',chk:['Acceptance criteria','Test environment','Design approved']}};
const tplGuess=name=>{for(const[k,v]of Object.entries(TPLS))if(v.kw.test(String(name||'')))return k;return null};
const tplOf=t=>t.tpl&&TPLS[t.tpl]?t.tpl:null;
function procLevel(p){const g=ISCO.find(x=>x[0]===String(p.isco))||ISCO[3],sl=g[2],isNew=p.novelty==='new',hi=sl>=3;const level=!isNew&&!hi?1:!isNew?2:!hi?3:4;
  return{level,label:['','Standardised routine','Skilled routine','New operational task','New complex or research task'][level],model:isNew?'sech':'flat',zLim:isNew?2.5:2,dLim:isNew?2.5:1.5,ttype:p.ttype||'RC'}}
function applyTpl(t,k){const T=TPLS[k];if(!T)return;t.tpl=k;t.wv={...prof(t),...T.wv};logL(t,`Template applied: ${T.n} (ISCO-08 ${T.isco8})`);toast(`${T.n} template applied to ${t.name}: ISCO-08 ${T.isco8}.`);render()}

// ================= Regression: flat vs sech-bell Poisson models (REI ledger guide, sections 9–10) =================
const lfC=[0];const logFact=k=>{for(let i=lfC.length;i<=k;i++)lfC[i]=lfC[i-1]+Math.log(i);return lfC[k]};
const pmf=(k,l)=>Math.exp(k*Math.log(l)-l-logFact(k)),cdf=(k,l)=>{let s=0;for(let i=0;i<=k;i++)s+=pmf(i,l);return Math.min(1,s)};
const llik=(o,mu)=>o.reduce((s,k,i)=>s+k*Math.log(mu[i])-mu[i]-logFact(k),0);
const pq=(l,p)=>{let k=0,c=pmf(0,l);while(c<p&&k<5000){k++;c+=pmf(k,l)}return k};
function sechShape(z0,b,N){const o=[];for(let n=0;n<N;n++){const a=z0+n*b;o.push(Math.sinh(b)/(Math.cosh(a)*Math.cosh(a+b)))}return o}
function fitFlat(o){const l=Math.max(1e-9,o.reduce((a,b)=>a+b,0)/o.length),mu=o.map(()=>l);return{model:'flat',l,mu,ll:llik(o,mu),k:1}}
function fitSech(o){const N=o.length,T=o.reduce((a,b)=>a+b,0)||1e-9,sc=(z0,b)=>{const sh=sechShape(z0,b,N),S=sh.reduce((a,c)=>a+c,0),K=T/S,mu=sh.map(x=>Math.max(1e-12,K*x));return{z0,b,K,mu,ll:llik(o,mu)}};
  let best=null;for(let i=0;i<=40;i++)for(let j=0;j<=40;j++){const s=sc(-6+12*i/40,Math.exp(Math.log(0.002)+(Math.log(0.5)-Math.log(0.002))*j/40));if(!best||s.ll>best.ll)best=s}
  let dz=0.3,db=0.25;for(let r=0;r<60;r++){let mv=false;for(const[a,c]of[[dz,0],[-dz,0],[0,db],[0,-db]]){const s=sc(best.z0+a,best.b*Math.exp(c));if(s.ll>best.ll){best=s;mv=true}}if(!mv){dz/=2;db/=2}}
  return{model:'sech',...best,peak:-best.z0/best.b-0.5,k:3}}
function regress(o){const F=fitFlat(o),S=fitSech(o),LR=Math.max(0,2*(S.ll-F.ll)),p=Math.exp(-LR/2),best=p<0.05?S:F,N=o.length;
  const dev=2*o.reduce((s,k,i)=>s+(k>0?k*Math.log(k/best.mu[i]):0)-(k-best.mu[i]),0),flags=o.map((k,i)=>{const l=best.mu[i],lo=cdf(k,l),hi=1-(k>0?cdf(k-1,l):0);return lo<0.025?'low':hi<0.025?'high':'ok'});
  const next=best.model==='flat'?F.l:S.K*Math.sinh(S.b)/(Math.cosh(S.z0+N*S.b)*Math.cosh(S.z0+(N+1)*S.b));
  return{F,S,LR,p,best,verdict:p<0.05?'new':'routine',dev,df:Math.max(1,N-best.k),flags,nFlag:flags.filter(f=>f!=='ok').length,aicF:2*F.k-2*F.ll,aicS:2*S.k-2*S.ll,next,band:[pq(next,0.025),pq(next,0.975)]}}
function seriesOf(t){if(Array.isArray(t.obs)&&t.obs.length)return{o:t.obs.map(x=>Math.max(0,Math.round(+x||0))),src:t.obsSample?'sample series (not real data)':'counts you entered'};
  const h=(t.hist||[]).filter(x=>x.d);if(h.length<2)return{o:[],src:'daily progress'};const day=d=>Math.round(parse(d)/864e5),o=[];let prev=(t.hist.find(x=>!x.d)||{v:0}).v;
  for(let d=day(h[0].d),i=0;d<=day(h[h.length-1].d);d++){const e=h.find(x=>day(x.d)===d);if(e){o.push(Math.max(0,Math.round(e.v-prev)));prev=e.v}else o.push(0)}return{o,src:'daily progress logged here'}}
function sampleSeries(t){const p=prof(t),L=procLevel(p),N=30,tg=Math.max(10,+t.target||100);let sd=(t.id*2654435761)>>>0;const r=()=>(sd=(Math.imul(sd,1664525)+1013904223)>>>0)/4294967296;
  const mu=L.model==='sech'?sechShape(-2.2,0.16,N).map(x=>x*tg/sechShape(-2.2,0.16,N).reduce((a,b)=>a+b,0)):Array(N).fill(tg/N);
  return mu.map(l=>{let k=0,P=Math.exp(-l),c=P,u=r();while(u>c&&k<1000){k++;P*=l/k;c+=P}return k})}
