'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../framework-contract.js');
const real={id:'ops-2026-12-21-001',sample:false,name:'Verify cold-room dispatch',unit:'crates',target:40,done:36,source:'warehouse-count-2026-12-21'};
const s12={contradiction:true,rawStateRef:'audit:raw-001',reason:'Observed count disagrees with dispatch record',contradictionRef:'contradiction:001',provenanceRefs:['warehouse-count-2026-12-21','dispatch-log-2026-12-21'],nextValidAction:'Reconcile two source records',owner:'Operations lead'};
const s16={validationRefs:['validation:reconciled-count'],safetyReviewRef:'safety:not-applicable-reviewed',provenanceReviewRef:'provenance:two-source-check',capacityRef:'capacity:shift-available',regressionRef:'ci:notation-gates',humanCommitRef:'decision:ops-lead-001',reversible:true};
const s36={expected:{value:40,unit:real.unit,reference:'plan:dispatch-40'},observed:{value:real.done,unit:real.unit,references:[real.source]},windowStart:'2026-12-21',windowEnd:'2026-12-21',uncertaintyMethod:'complete physical count; no sampling inference',allowNegativeGain:true,provenanceSeparated:true};
test('notation registry resolves i/j/lambda collisions and rejects bare aliases',()=>{
 assert.equal(F.NOTATION.i_input.meaning,'input/cost channel');assert.equal(F.NOTATION.j_output.meaning,'output/revenue channel');
 assert.equal(F.validateNotation({symbols:['i_input','j_output','lambda_flow','lambda_value']}).pass,true);
 const bad=F.validateNotation({symbols:['i','j','λ'],iMeaning:'revenue/output',jMeaning:'cost/input'});
 assert.equal(bad.pass,false);assert.equal(bad.conflicts.length,5);
});
test('Step 12 holds on missing restructuring evidence and passes with a preserved real record',()=>{
 const hold=F.step12({contradiction:true,reason:'Mismatch'});assert.equal(hold.status,'hold');assert.ok(hold.missing.includes('rawStatePreserved'));
 const pass=F.step12(s12);assert.equal(pass.status,'pass');assert.equal(real.sample,false);
});
test('Step 16 cannot pass without Step 12 clearance, human commit and reversible transition',()=>{
 const hold=F.step16({...s16,step12:F.step12({contradiction:true})});assert.equal(hold.status,'hold');
 const pass=F.step16({...s16,step12:F.step12(s12)});assert.equal(pass.status,'pass');
 assert.equal(F.step16({...s16,humanCommitRef:'',step12:F.step12(s12)}).status,'hold');
});
test('Step 36 compares expected and observed in the same unit, preserves negative gain and stays provisional',()=>{
 const s16pass=F.step16({...s16,step12:F.step12(s12)}),g=F.step36({...s36,step16:s16pass});
 assert.equal(g.status,'pass');assert.equal(g.gain,-4);assert.equal(g.unit,'crates');assert.equal(g.provisional,true);
 assert.equal(F.step36({...s36,observed:{...s36.observed,unit:'kg'},step16:s16pass}).status,'hold');
});
test('tensor and 11D outputs are retained but cannot become canonical or authorize work',()=>{
 for(const kind of ['tensor','workfield11D']){const out=F.protectOutput(kind,{recordId:real.id,values:[1,2,3]},{refs:[real.source]});assert.equal(out.canonical,false);assert.equal(out.authorizesAction,false);assert.match(out.policy.classification,/PROVISIONAL/)}
});
test('full 12/16/36 chain reports explicit evidence state',()=>{
 const out=F.evaluate({step12:s12,step16:s16,step36:s36});
 assert.deepEqual([out.step12.status,out.step16.status,out.step36.status],['pass','pass','pass']);
 assert.equal(out.step36.gain,-4);
});
