// Katahoire framework contract v1: notation namespaces, evidence gates and provisional-output guards.
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WorksurfaceFramework=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const VERSION='KATAHOIRE-CONTRACT-1.0';
const PROVENANCE=Object.freeze({
  USER_FRAMEWORK:'USER FRAMEWORK',
  STANDARD:'STANDARD MATHEMATICS/SCIENCE',
  OBSERVED:'EMPIRICAL OBSERVATION',
  HYPOTHESIS:'HYPOTHESIS',
  ASSISTANT:'ASSISTANT INTERPRETATION',
  VERIFIED:'INDEPENDENTLY VERIFIED FACT',
  FAILED:'FAILED–REJECTED'
});
const NOTATION=Object.freeze({
  i_input:Object.freeze({symbol:'i_input',meaning:'input/cost channel',provenance:PROVENANCE.USER_FRAMEWORK}),
  j_output:Object.freeze({symbol:'j_output',meaning:'output/revenue channel',provenance:PROVENANCE.USER_FRAMEWORK}),
  lambda_flow:Object.freeze({symbol:'λ_flow',meaning:'handoffs per declared time unit',unitRequired:true,provenance:PROVENANCE.ASSISTANT}),
  lambda_value:Object.freeze({symbol:'λ_value',meaning:'positive output-to-input value ratio j_output/i_input',unit:'ratio',provenance:PROVENANCE.ASSISTANT}),
  lambda_fold:Object.freeze({symbol:'λ_fold',meaning:'geometric fold-location parameter',provenance:PROVENANCE.USER_FRAMEWORK}),
  // Co-series operators (SDD 30/12/2026). Names shared with the co-series mathematics; limits here are planning choices.
  co_pi_cycle:Object.freeze({symbol:'coπ',meaning:'actual time ÷ standard time',unit:'ratio',provenance:PROVENANCE.USER_FRAMEWORK}),
  co_lambda_flow:Object.freeze({symbol:'coλ',meaning:'accepted handoffs per day ÷ target per day',unit:'ratio',provenance:PROVENANCE.USER_FRAMEWORK}),
  co_sigma_spread:Object.freeze({symbol:'coσ',meaning:'process spread 6s ÷ allowed spread (1/Cp)',unit:'ratio',provenance:PROVENANCE.USER_FRAMEWORK}),
  co_tau_wait:Object.freeze({symbol:'coτ',meaning:'age of oldest open task ÷ allowed age',unit:'ratio',provenance:PROVENANCE.USER_FRAMEWORK}),
  co_rho_load:Object.freeze({symbol:'coρ',meaning:'workload hours ÷ capacity hours',unit:'ratio',provenance:PROVENANCE.USER_FRAMEWORK}),
  co_upsilon_return:Object.freeze({symbol:'coϒ',meaning:'output value j_output ÷ input cost i_input',unit:'ratio',provenance:PROVENANCE.USER_FRAMEWORK}),
  axis_input:Object.freeze({symbol:'iθ',meaning:'operations state: hours arrived in the week ÷ capacity hours',unit:'ratio',provenance:PROVENANCE.USER_FRAMEWORK}),
  axis_buffer:Object.freeze({symbol:'∑',meaning:'operations state: hours queued ÷ allowed queue hours',unit:'ratio',provenance:PROVENANCE.USER_FRAMEWORK}),
  axis_load:Object.freeze({symbol:'jσ',meaning:'operations state: hours in progress ÷ capacity hours',unit:'ratio',provenance:PROVENANCE.USER_FRAMEWORK}),
  axis_limit:Object.freeze({symbol:'kλ',meaning:'operations state: hours held ÷ all open hours',unit:'ratio',provenance:PROVENANCE.USER_FRAMEWORK}),
  lifting_check:Object.freeze({symbol:'Lifting',meaning:'load ÷ NIOSH recommended weight limit',unit:'ratio',provenance:PROVENANCE.STANDARD})
});
const OUTPUT_POLICY=Object.freeze({
  tensor:Object.freeze({classification:'USER FRAMEWORK — PROVISIONAL',authority:'diagnostic-only',canonical:false}),
  workfield11D:Object.freeze({classification:'USER FRAMEWORK — PROVISIONAL',authority:'diagnostic-only',canonical:false}),
  operationsState:Object.freeze({classification:'USER FRAMEWORK — PROVISIONAL',authority:'diagnostic-only',canonical:false})
});
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const nonempty=x=>typeof x==='string'&&!!x.trim();
const refs=x=>Array.isArray(x)&&x.length>0&&x.every(nonempty);
const missing=(checks)=>Object.entries(checks).filter(([,ok])=>!ok).map(([key])=>key);
const result=(step,status,checks,extra={})=>Object.freeze({step,status,pass:status==='pass',missing:missing(checks),checks:Object.freeze({...checks}),...extra});
function validateNotation(record){
  const used=Array.isArray(record?.symbols)?record.symbols:[];
  const conflicts=[];
  for(const symbol of used){
    if(['i','j','λ','lambda'].includes(symbol))conflicts.push(symbol+': bare symbol is prohibited; use a namespaced registry key');
    else if(!Object.prototype.hasOwnProperty.call(NOTATION,symbol))conflicts.push(symbol+': unregistered symbol');
  }
  if(record?.iMeaning&&record.iMeaning!=='input/cost channel')conflicts.push('i_input meaning conflicts with the adopted input convention');
  if(record?.jMeaning&&record.jMeaning!=='output/revenue channel')conflicts.push('j_output meaning conflicts with the adopted output convention');
  return Object.freeze({pass:conflicts.length===0,conflicts:Object.freeze(conflicts)});
}
function step12(e={}){
  const trigger=!!(e.contradiction||e.illegalPath||e.insufficientEvidence||e.capacityViolation||e.repeatedFailure||e.constraintViolation);
  if(!trigger)return result(12,'not-required',{trigger:false},{next:'Step 16 evidence review'});
  const checks={
    trigger:true,
    rawStatePreserved:nonempty(e.rawStateRef),
    reasonRecorded:nonempty(e.reason),
    contradictionRegistered:nonempty(e.contradictionRef),
    provenanceLinked:refs(e.provenanceRefs),
    nextValidAction:nonempty(e.nextValidAction),
    ownerNamed:nonempty(e.owner)
  };
  return result(12,missing(checks).length?'hold':'pass',checks,{next:missing(checks).length?'Complete restructure evidence':'Step 16 evidence review'});
}
function step16(e={}){
  const s12=e.step12||step12(e.restructure||{});
  const checks={
    step12Clear:s12.status==='pass'||s12.status==='not-required',
    validationEvidence:refs(e.validationRefs),
    safetyReview:nonempty(e.safetyReviewRef),
    provenanceReview:nonempty(e.provenanceReviewRef),
    capacityCheck:nonempty(e.capacityRef),
    regressionPass:nonempty(e.regressionRef),
    humanCommit:nonempty(e.humanCommitRef),
    reversibleTransition:e.reversible===true
  };
  return result(16,missing(checks).length?'hold':'pass',checks,{step12:s12,next:missing(checks).length?'Complete transition evidence':'Collect Step 36 observed results'});
}
function step36(e={}){
  const s16=e.step16||step16(e.transition||{});
  const exp=e.expected||{},obs=e.observed||{};
  const sameUnit=nonempty(exp.unit)&&exp.unit===obs.unit;
  const comparable=finite(exp.value)&&finite(obs.value)&&sameUnit;
  const checks={
    step16Passed:s16.status==='pass',
    expectedDeclared:finite(exp.value)&&nonempty(exp.unit)&&nonempty(exp.reference),
    observedRecorded:finite(obs.value)&&nonempty(obs.unit)&&refs(obs.references),
    sameUnit,
    comparisonWindow:nonempty(e.windowStart)&&nonempty(e.windowEnd)&&e.windowStart<=e.windowEnd,
    uncertaintyDeclared:nonempty(e.uncertaintyMethod),
    negativeGainAllowed:e.allowNegativeGain===true,
    provenanceSeparated:e.provenanceSeparated===true
  };
  const gain=comparable?obs.value-exp.value:null;
  return result(36,missing(checks).length?'hold':'pass',checks,{gain,unit:sameUnit?exp.unit:null,provisional:true,classification:OUTPUT_POLICY.tensor.classification,next:missing(checks).length?'Complete gain-comparison evidence':'Human review; no automatic authorization'});
}
function evaluate(e={}){
  const s12=step12(e.step12||{}),s16=step16({...e.step16,step12:s12}),s36=step36({...e.step36,step16:s16});
  return Object.freeze({version:VERSION,step12:s12,step16:s16,step36:s36});
}
function protectOutput(kind,payload,evidence={}){
  const policy=OUTPUT_POLICY[kind];if(!policy)throw new RangeError('Unknown provisional output kind.');
  return Object.freeze({kind,policy,provenance:evidence.provenance||PROVENANCE.USER_FRAMEWORK,evidenceRefs:Object.freeze([...(evidence.refs||[])]),payload,canonical:false,authorizesAction:false});
}
return Object.freeze({VERSION,PROVENANCE,NOTATION,OUTPUT_POLICY,validateNotation,step12,step16,step36,evaluate,protectOutput});
});
