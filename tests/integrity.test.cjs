const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { webcrypto } = require('node:crypto');
const I = require('../integrity-core.js');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const inline = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].at(-1)[1];
function slice(start, end) {
  const a = inline.indexOf(start), b = inline.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, 'application source anchors: ' + start);
  return inline.slice(a, b);
}
const fixture = { id: 1, name: 'Actual output', stage: 6, status: 'Done', done: 100, target: 100, missing: [] };
const evidence = { id: 'b1', ts: 1765790400000, cls: 'output', taskId: 1, what: '100 items delivered',
  value: 1_000_000, qty: 100, f: { del: '2025-12-15', cp: 'Customer', sig: 'Signed delivery note', signed: true }, by:'member' };
function context({ crypto = webcrypto } = {}) {
  const c = vm.createContext({ SI: I, console, Date, Math, crypto, globalThis: null, TextEncoder, fields: {
    mTask: '1', mRoutine: 'r1', mBack: 'b1', mGrade: 'A', mHolder: 'Worker', mQty: '100'
  }, st: { tasks: [{...fixture}], backing: [{...evidence}], verify: {}, wvu: [], ledger: [], org: { name: 'Test company' } },
    DB: {}, USR: {}, ME: 'editor', ADM: true, CANW: true, dbState: 'live', messages: [], TODAY: new Date(),
    toast: m => c.messages.push(m) });
  c.globalThis = c;
  // Use the precise application functions, not reimplemented test copies.
  vm.runInContext(`const J=JSON.stringify,$=id=>({value:fields[id]||''});const parse=d=>new Date(d+'T00:00:00Z');const iso=d=>d.toISOString().slice(0,10);`,c);
  vm.runInContext([
    slice('function stepOf(t)', 'function nextStep(t)'),
    slice('const mobP=', '// Expected output by now'),
    slice('const BANDS=', 'function fillSel'),
    slice('function ensureLog(t)', 'function estimate(t)'),
    slice('function seriesOf(t)', 'function sampleSeries'),
    slice('let CHAIN=null','// ---------- Mint certificates to the chain'),
    slice('function mintReady(t)', 'async function mintToChain')
  ].join('\n').replace('return SI.sha256(s)', 'return SI.sha256(s,crypto)'),c);
  c.run = x => vm.runInContext(x,c);
  c.run("st.verify.b1={version:2,ok:true,sig:bSig(st.backing[0]),by:'editor',at:'2025-12-15T14:00:00Z'}");
  return c;
}
test('application and ladder JavaScript parse', () => {
  new vm.Script(inline);
  new vm.Script(fs.readFileSync(path.join(__dirname,'../ladder-core.js'),'utf8'));
});
test('Step 105 requires actual done status, full finite quantity and cleared prerequisites', () => {
  for (const changes of [{status:'In progress',done:97},{status:'In progress',done:100},{done:0},{done:-10},
    {target:0},{target:NaN},{done:Infinity},{missing:['approval']},{stage:5}]) {
    const t={...fixture,...changes}; assert.notEqual(I.stepOf(t),105); assert.equal(I.closureReady(t),false);
  }
  assert.equal(I.stepOf(fixture),105);
  assert.equal(I.closureReady(fixture),true);
});
test('actual mint calculation rejects premature closure and never officially mints', () => {
  const c=context();
  assert.equal(c.run('mintCalc().draftOk'),true);
  assert.equal(c.run('mintCalc().ok'),false);
  assert.equal(c.run('mintReady(st.tasks[0]).ok'),true);
  c.run("st.tasks[0].status='In progress';st.tasks[0].done=97");
  assert.equal(c.run('mintCalc().G[0][0]'),false);
  assert.equal(c.run('mintReady(st.tasks[0]).ok'),false);
  c.run("st.tasks[0].status='Done';st.tasks[0].done=0");
  assert.equal(c.run('mintCalc().G[0][0]'),false);
});
test('disconnected, unauthorized and unknown permission states fail closed', () => {
  const c=context();
  for (const mode of ['off','slow','loading','local']) {
    c.dbState=mode; assert.equal(c.run('canAdmin()'),false);assert.equal(c.run('canMint()'),false);
  }
  c.dbState='live';c.ADM=false;assert.equal(c.run('canAdmin()'),false);
  c.ADM=true;c.CANW=undefined;assert.equal(c.run('canAdmin()'),false);
  c.CANW=true;c.ME='';assert.equal(c.run('canAdmin()'),false);
  c.ME='editor';assert.equal(c.run('canAdmin()'),true);assert.equal(c.run('canMint()'),false);
});
test('legacy verification and changed description, quantity, document reference or identity require re-verification', () => {
  for (const update of ["st.backing[0].what='changed'", "st.backing[0].qty=101", "st.backing[0].f={...st.backing[0].f,sig:'different'}", "st.backing[0].by='other'","st.verify.b1.version=1"]) {
    const c=context(); assert.equal(c.run('bState(st.backing[0])'),'verified');
    c.run(update); assert.notEqual(c.run('bState(st.backing[0])'),'verified');
  }
});
test('signature independent of object key order; positive evidence quantity required', () => {
  const c=context();c.run("st.backing[0].f={signed:true,sig:'Signed delivery note',cp:'Customer',del:'2025-12-15'}");
  assert.equal(c.run('bState(st.backing[0])'),'verified');
  c.run('st.backing[0].qty=0;st.verify.b1.sig=bSig(st.backing[0])');
  assert.equal(c.run('bState(st.backing[0])'),'incomplete');
});
test('default Möbius identities and guard pole, zero beta, non-integer and excessive workloads', () => {
  const m=I.mobLedger(.5,.05,105);
  assert.ok(Math.abs(m.sx-1.163933153346)<1e-10);
  assert.ok(Math.abs(m.se-.537862582758)<1e-10);
  assert.ok(Math.abs(m.sx-m.cp)<1e-12);
  assert.ok(Math.abs(m.se-m.co)<1e-12);
  for(const a of [[-.1,.1,3],[0,.05,105],[.5,0,105],[.5,.05,1.1],[.5,.05,1e7],[.5,Infinity,105]]) assert.equal(I.mobLedger(...a),null);
  assert.equal(I.mobLedger(.5,.05,0).R,null);
});
test('ladder default numeric reference and invalid input rejection', () => {
  const c=vm.createContext({});vm.runInContext(fs.readFileSync(path.join(__dirname,'../ladder-core.js'),'utf8'),c);
  assert.equal(c.StepLadder.build().rows.length,101);
  assert.ok(Math.abs(c.StepLadder.build().rows.at(-1).csch-.5279)<1e-12);
  assert.throws(()=>c.StepLadder.build({sigma2:-1}),/sigma/);
  assert.throws(()=>c.StepLadder.build({target:0}),/target/);
});
test('SHA-256 known vector; no FNV fallback on missing or failed crypto', async () => {
  assert.equal(await I.sha256('abc',webcrypto),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  await assert.rejects(I.sha256('abc',{}),/SHA-256 unavailable/);
  await assert.rejects(I.sha256('abc',{subtle:{digest:async()=>{throw new Error('failed')}}}),/failed/);
});
test('actual registry cache changes for same-timestamp evidence valuation and description edits', async () => {
  const c=context(), a=await c.run('buildChain()');
  assert.ok(a.ok);
  c.run("st.backing[0].value=1234567");const b=await c.run('buildChain()');
  assert.notEqual(a.blocks.at(-1).hash,b.blocks.at(-1).hash);
  assert.equal(b.T.find(x=>x.type==='EVID').ugx,1234567);
  c.run("st.backing[0].what='changed without timestamp'");const d=await c.run('buildChain()');
  assert.notEqual(b.blocks.at(-1).hash,d.blocks.at(-1).hash);
  assert.equal(typeof d.T.find(x=>x.type==='EVID').evidenceHash,'string');
  assert.ok(!JSON.stringify(d.blocks).includes('changed without timestamp'));
});
test('sealed tampering invalidates the chain even if declared tip and length are unchanged', async () => {
  const c=context(), a=await c.run('buildChain()'); c.st.seal={blocks:JSON.parse(JSON.stringify(a.blocks)),hash:a.blocks.at(-1).hash};
  assert.ok((await c.run('buildChain()')).sealOK);
  c.st.seal.blocks[1].tx[0].ugx=333;
  const b=await c.run('buildChain()');assert.equal(b.sealOK,false);assert.equal(b.ok,false);
});
test('late marked sealed record is not duplicated on next reconstruction', async () => {
  const c=context(), first=await c.run('buildChain()');
  c.st.seal={blocks:JSON.parse(JSON.stringify(first.blocks)),hash:first.blocks.at(-1).hash};
  c.st.backing[0].what='amended after seal';
  const late=await c.run('buildChain()'); assert.equal(late.T.filter(x=>x.type==='EVID').length,2);
  c.st.seal={blocks:JSON.parse(JSON.stringify(late.blocks)),hash:late.blocks.at(-1).hash};
  const rebuilt=await c.run('buildChain()');assert.equal(rebuilt.T.filter(x=>x.type==='EVID').length,2);
});
test('concurrent invalid chain builds fail closed instead of returning a stale success', async () => {
  const c=context();assert.ok((await c.run('buildChain()')).ok);
  c.st.lcfg={z0:0,b:.05,N:105};
  const all=await Promise.all([c.run('buildChain()'),c.run('buildChain()')]);
  assert.deepEqual(all,[null,null]);assert.equal(c.run('CHAIN'),null);
});
test('certificate writes and seal operation cannot execute; actual renderer keeps recorded data', async () => {
  const c=context();c.st.wvu.push({id:'historical'});await c.run('sealChain()');
  assert.equal(c.st.wvu.length,1);assert.equal(c.st.seal,undefined);
  assert.ok(!inline.includes("DB.doc('wvu/'+id).update"));
  assert.ok(!inline.includes("DB.doc('wvu/'+id)"));
});
test('historical synthetic logs not fabricated, missing daily periods not counted as zero', () => {
  const c=context();c.run('st.tasks[0].log=[];ensureLog(st.tasks[0])');
  assert.equal(c.st.tasks[0].log.length,1);assert.equal(c.st.tasks[0].log[0].source,'reported');
  c.run("st.tasks[0].hist=[{d:'2026-01-01',v:1},{d:'2026-01-03',v:5},{d:'2026-01-04',v:7}]");
  assert.deepEqual(Array.from(c.run('seriesOf(st.tasks[0]).o')),[2]);
});
