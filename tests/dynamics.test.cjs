const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../dynamics-core.js'), I=require('../integrity-core.js');
const ledger={z0:.5,b:.05,N:105};
let id=0;
const e=(kind,over={})=>({version:1,id:'e'+(++id),orgId:'a',taskId:'1',taskName:'Task',day:'2026-12-18',recordedAt:'2026-12-19T10:00:00Z',unit:'units',kind,source:'reported',from:0,to:0,minutes:null,quantity:kind==='output'?1:null,reference:'log 1',note:'',...over});
const close=(over={})=>e('coverage',over);
const opt={ledger,K:100,zLimit:2,dLimit:1.5,equalExposure:true};
const near=(actual,expected,tol=1e-8)=>assert.ok(Math.abs(actual-expected)<tol,actual+' != '+expected);
test('Kampala boundary and strict date validation',()=>{
  assert.equal(D.kampalaDay(new Date('2026-12-18T21:00:00Z')),'2026-12-19');
  assert.equal(D.kampalaDay(new Date('2026-12-18T20:59:59Z')),'2026-12-18');
  assert.equal(D.validDay('2026-02-30'),false);assert.equal(D.validDay('2028-02-29'),true);
});
test('immutable append and strict schema',()=>{
  const old=[], x=e('handoff',{from:0,to:1,minutes:5});
  const newer=D.append(old,x);assert.equal(old.length,0);assert.equal(newer.length,1);
  x.note='changed';assert.equal(newer[0].note,'');
  for(const invalid of [e('handoff'),e('work',{to:1}),e('work',{minutes:Infinity}),e('work',{quantity:5}),e('output',{quantity:-1}),e('output',{quantity:1.25}),e('work',{reference:''}),e('work',{from:7,to:7}),e('work',{day:'2026-02-30'}),e('work',{source:'unknown'}),e('coverage',{minutes:3})])
    assert.throws(()=>D.append([],invalid),RangeError);
  assert.throws(()=>D.append(newer,newer[0]),/Duplicate/);
});
test('scope separates task, organization, units, date and source',()=>{
  const a=e('work'),b=e('work',{source:'simulation'}),c=e('work',{orgId:'b'}),d=e('work',{taskId:'2'}),f=e('work',{unit:'kg'}),g=e('work',{day:'2026-12-17'});
  assert.deepEqual(D.scope([a,b,c,d,f,g],{orgId:'a',taskId:'1',unit:'units',from:'2026-12-18',to:'2026-12-18'}),[a]);
  assert.throws(()=>D.scope([a],{orgId:'a',from:'2026-12-19',to:'2026-12-18'}),RangeError);
});
test('no incomplete-day zeros, explicit coverage records zeros',()=>{
  const g=D.gauges([e('work')],opt);assert.equal(g.P,null);assert.equal(g.O,null);assert.equal(g.zP,null);assert.equal(g.incomplete,1);
  const zero=D.gauges([close()],opt);assert.equal(zero.P,0);assert.equal(zero.O,0);assert.equal(zero.conversion,null);assert.equal(zero.queries.conversionBelowExpected,null);
});
test('coverage is unique and prevents later additions',()=>{
  const c=close(),other=close({source:'simulation'});
  assert.throws(()=>D.append([c],close()),/Only one/);
  assert.throws(()=>D.append([c],e('work')),/covered day/);
  assert.doesNotThrow(()=>D.append([c],other));
  assert.doesNotThrow(()=>D.append([c],e('work',{day:'2026-12-19'})));
});
test('reference expectation and z-score reproduce the ledger example',()=>{
  const P=116,O=54,events=[...Array.from({length:P},()=>e('work')),e('output',{quantity:O}),close()];
  const g=D.gauges(events,opt);
  near(g.EP,116.3933153346);near(g.EO,53.7862582758);near(g.expected, .462107806,1e-6);
  near(g.zP,(P-g.EP)/Math.sqrt(g.EP));near(g.zO,(O-g.EO)/Math.sqrt(g.EO));
  assert.equal(g.queries.processWithinLimit,true);assert.equal(g.queries.outcomeWithinLimit,true);
  assert.equal(g.queries.conversionBelowExpected,false);
});
test('conversion equality has tolerance and missing scale/invalid domain are unavailable',()=>{
  const L=I.mobLedger(.5,.05,105),c=[e('work'),e('output',{quantity:1}),close()];
  for(const K of [null,0,-1,NaN,Infinity])assert.equal(D.gauges(c,{...opt,K}).zP,null);
  assert.equal(D.gauges(c,{...opt,ledger:{...ledger,z0:0}}).expected,null);
  const n=D.gauges([e('work'),e('output',{quantity:0}),close()],opt);assert.equal(n.queries.conversionBelowExpected,true);
  // Very small beta near z0=20: closed-form tanh may lose precision; direct sums remain usable.
  assert.ok(L.sx>0&&L.se>0);
});
test('mixed measurement cohorts rejected',()=>{
  assert.throws(()=>D.gauges([e('work'),e('output',{unit:'kg'})],opt),/one task/);
  assert.throws(()=>D.gauges([e('work'),e('output',{source:'simulation'})],opt),/one task/);
});
test('Pearson dispersion with explicit exposure, df and zero-mean guard',()=>{
  const d=D.dispersion([2,4,6],true);near(d.mean,4);near(d.chi2,2);near(d.dispersion,1);assert.equal(d.df,2);
  assert.equal(d.smallExpected,true);
  for(const v of [[0,0,0],[2,4],[]])assert.equal(D.dispersion(v,true).available,false);
  assert.equal(D.dispersion([1,2,3],false).available,false);
  const events=[];
  for(let k=0;k<3;k++){let day='2026-12-'+(17+k);events.push(e('output',{day,quantity:[0,0,12][k]}),close({day}));}
  const g=D.gauges(events,opt);assert.equal(g.queries.outcomeOverdispersed,true);
});
test('stage routing, backward share, flow conservation and tensor time coverage',()=>{
  const events=[e('handoff',{to:1,minutes:30}),e('handoff',{to:1}),e('handoff',{from:1,to:0,minutes:15}),
    e('handoff',{to:2,minutes:0}),e('delay',{from:1,to:1,minutes:10}),e('rework',{from:1,to:1,minutes:20}),e('output',{quantity:5}),close()];
  const n=D.network(events),h=n.channels.indexOf('handoff'),d=n.channels.indexOf('delay'),r=n.channels.indexOf('rework');
  assert.equal(n.transfers,4);assert.equal(n.backward,1);near(n.rhoBack,0.25);
  assert.equal(n.F[0][1],2);near(n.flow[0][1],2/3);assert.equal(n.flow[6][0],null);
  assert.equal(n.balance.reduce((a,b)=>a+b,0),0);assert.equal(n.L[0][1][h],2);near(n.G[0][1][h],.5);
  assert.equal(n.measured[0][1][h],1);near(n.B[1][1][d],1/6);near(n.B[1][1][r],1/3);assert.equal(n.total,7);assert.equal(n.timed,5);
  assert.equal(D.network([]).rhoBack,null);
});
test('conversion comparison uses relative tolerance; near-equal synthetic model',()=>{
  // Default ratio is not rational. Choose a model where ratio approaches 1,
  // and check that a tiny difference from a unit observed ratio is not flagged.
  const g=D.gauges([e('work'),e('output',{quantity:1}),close()],{...opt,ledger:{z0:20,b:.05,N:105}});
  assert.ok(g.expected!==null);assert.equal(g.queries.conversionBelowExpected,false);
});
test('core cannot mutate operational task or certificate state',()=>{
  const record=e('work'),log=Object.freeze([Object.freeze(record)]);
  const before=JSON.stringify(log);D.gauges(log,opt);D.network(log);assert.equal(JSON.stringify(log),before);
  assert.equal(D.issue,undefined);assert.equal(D.seal,undefined);
});
