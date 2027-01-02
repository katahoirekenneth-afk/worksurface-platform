const t=require('node:test'),A=require('node:assert/strict'),X=require('../axis-core.js');
const m={arrived:44,queued:30,active:72,held:18,capacity:80,queueAllowed:80},T={type:'team',id:'t1'};
t('report example',()=>{const r=X.report(T,m,'1');A.equal(r.state,'Surge');A.equal(r.alarm,true);A.equal(r.options.length,4);});
t('all actions land',()=>{for(const s of X.STATES)for(const a of X.actions(X.seed(s.order)))A.equal(X.detect(a.after),a.next)});
t('missing data gives no state',()=>{A.equal(X.report(T,{...m,capacity:0},'1').status,'Not enough data');A.equal(X.report(T,{...m,held:undefined},'1').status,'Not enough data');A.equal(X.report(T,{...m,queued:0,active:0,held:0,arrived:0},'1').status,'Not enough data')});
const q=()=>X.request(X.report(T,m,'1'),'dump',{id:'r1',from:'Ann',to:'Ben',reason:'Overloaded',at:'1'});
t('approval and stale guards',()=>{A.throws(()=>X.advance(q(),'accepted',{by:'Ben',role:'editor',currentOrder:'jiSk'}),/owner/);A.throws(()=>X.advance(q(),'accepted',{by:'Ann',role:'owner',currentOrder:'jiSk'}),/other than/);A.throws(()=>X.advance(q(),'accepted',{by:'Ben',role:'owner',currentOrder:'iSjk'}),/changed/);A.throws(()=>X.advance(q(),'done',{by:'Ben'}),/Cannot/)});
t('review',()=>{let r=X.advance(q(),'accepted',{by:'Ben',role:'owner',currentOrder:'jiSk'});r=X.advance(r,'started',{by:'Ben'});r=X.advance(r,'done',{by:'Ben'});
 const h=q().hours;const aft=X.report(T,{...m,active:m.active-h},'2');A.equal(X.review(r,aft).result,'Reached');A.equal(X.review(r,X.report(T,m,'2')).result,'No change')});
