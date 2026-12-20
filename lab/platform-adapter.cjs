// This adapter observes the actual production modules. It never supplies expected answers.
'use strict';
const fs=require('node:fs');
const I=require('../integrity-core.js'),D=require('../dynamics-core.js');
require('../ladder-core.js');const L=globalThis.StepLadder;
const read=JSON.parse(fs.readFileSync(0,'utf8'));
let id=0;
function event(kind,day,over={}){
  return {version:D.VERSION,id:'lab-'+(++id),orgId:'synthetic-lab',taskId:'task',taskName:'Synthetic task',unit:'units',
    day,recordedAt:'2026-01-10T12:00:00Z',kind,source:'simulation',from:0,to:0,minutes:null,quantity:kind==='output'?1:null,reference:'synthetic-fixture',note:'',...over};
}
function run(c){
  const p=c.input;
  switch(c.engine){
    case 'ledger':{
      const r=I.mobLedger(Number(p.z0),Number(p.beta),p.N);
      return r?{available:true,process_sum:r.sx,outcome_sum:r.se,process_closed:r.cp,outcome_closed:r.co,conversion:r.R,contraction:r.c}:{available:false};
    }
    case 'ladder':{
      try{
        const r=L.build({sigma2:Number(p.sigma2),target:Number(p.target)}),rows=r.rows;
        return {available:true,row_count:rows.length,first_step:rows[0].step,last_step:rows.at(-1).step,xi105:rows.at(-1).xi,csch105:rows.at(-1).csch,k:r.k,
          lap105:rows.at(-1).laplacian_DminusA,pole_count:rows.filter(x=>x.f1_circ===null).length,rows:rows.map(x=>({...x,pole:x.f1_circ===null}))};
      }catch(e){if(e instanceof RangeError)return {available:false};throw e}
    }
    case 'dispersion':{
      const r=D.dispersion(p.counts,p.equal_exposure);
      return r.available?{available:true,mean:r.mean,chi2:r.chi2,df:r.df,dispersion:r.dispersion}:{available:false};
    }
    case 'gauges':{
      const events=[];
      p.days.forEach((d,i)=>{const day='2026-01-'+String(i+1).padStart(2,'0');
        for(let j=0;j<d.P;j++)events.push(event('work',day));
        events.push(event('output',day,{quantity:d.O}));
        if(d.covered)events.push(event('coverage',day));
      });
      const r=D.gauges(events,{ledger:{z0:Number(p.ledger.z0),b:Number(p.ledger.beta),N:p.ledger.N},K:p.K===null?null:Number(p.K),zLimit:2,dLimit:1.5,equalExposure:p.equal_exposure});
      return {days:r.days,incomplete:r.incomplete,P:r.P,O:r.O,EP:r.EP,EO:r.EO,zP:r.zP,zO:r.zO,conversion:r.conversion,expected:r.expected,DP:r.DP.available?r.DP.dispersion:null,DO:r.DO.available?r.DO.dispersion:null};
    }
    case 'network':{
      const events=p.events.map(x=>event(x.kind,'2026-01-01',{from:x.from,to:x.to,minutes:x.minutes}));
      const r=D.network(events);
      return {...r,rho_back:r.rhoBack,F01:r.F[0][1],L01_handoff:r.L[0][1][2],G01_handoff:r.G[0][1][2],B11_delay:r.B[1][1][3],B11_rework:r.B[1][1][1]};
    }
    case 'closure':return {step:I.stepOf(p.task),closure_ready:I.closureReady(p.task)};
    default:return null; // no production adapter for these research-only hypotheses/constants
  }
}
const out={};for(const c of read.cases){try{out[c.id]={result:run(c)}}catch(e){out[c.id]={error:e.name+': '+e.message}}}
process.stdout.write(JSON.stringify(out,(_k,v)=>typeof v==='number'&&!Number.isFinite(v)?{nonfinite:String(v)}:v));
