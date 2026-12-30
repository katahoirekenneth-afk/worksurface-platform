// Worksurface Streamlit bridge: runs the repository's own JavaScript so the Python app never copies a formula.
// Reads one JSON request on stdin, writes one JSON answer on stdout. No network, no files written.
//   {"op":"calc","fn":"scoreJob","args":[job, benchmark]}     any function exported by calc-core.js
//   {"op":"templates"}                                        hotel sample and project templates
//   {"op":"build","template":"hotel-shift","form":{...}}      zero-down form: missing items, warnings, tasks
//   {"op":"plan","tasks":[...],"opt":{...},"blockMinutes":n,"blockName":"hour"}   plan, guide text, department load
//   {"op":"whatIf","tasks":[...],"taskId":"t2"}
// The Guide files must match guide-engine/manifest.json, and the engine is used only through guide-engine/guard.mjs.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const C = require(join(root, 'calc-core.js'));
const CALC = new Set(['scheduleWork', 'periodRange', 'periodStatus', 'verifyStatus', 'deliveryReview', 'kampalaDay', 'isWorkday', 'holidayName', 'workingHoursBetween', 'addWorkingHours', 'workState', 'deadlineCountdown', 'elapsedSince', 'finishEstimate', 'operatorStatement', 'standardMinutes', 'liftingCheck', 'oldestWait', 'handoffFlow', 'workloadLift', 'scoreJob', 'taskProgress', 'handoff', 'planSummary',
  'skillFactor', 'learningExponent', 'learningHours', 'principal', 'workValueUnits', 'priceStack']);

import { payrollShadow, staffing, staffingSamples, projectPreview, cyclePriority } from '../portal/pilot-core.mjs';
import { projects } from '../portal/pilot-samples.mjs';
import { parseCSV, detectMapping, prepareDraft, approveDraft, recalibrate } from '../integration/logforms.mjs';
const F = require(join(root, 'v2/web/workfield.js'));
const pack = () => JSON.parse(readFileSync(join(root, 'integration/onet-sector-pack.json'), 'utf8'));
const readJSON = name => JSON.parse(readFileSync(join(root,name),'utf8'));
function intakeSample(sector) {
  if(!['hotel','engineering'].includes(sector))throw Error('Unknown sample sector');
  const names=sector==='hotel'?['Check in guests','Clean rooms and change linen','Take reservations by phone']:['Load calculations for slab','Prepare electrical layout drawings','Site inspection'];
  const rows=['Date,Activity,Qty,Minutes,Accepted units,Timed units,Entry ID'];
  for(let i=1;i<=6;i++)for(let j=0;j<3;j++){
    const count=(sector==='hotel'?[12,18,6]:[3,2,1])[j]+(i%3===0?1:0);
    if(i===3&&j===1)continue; // missing coverage, not zero
    rows.push(['2026-12-0'+i,names[j],count,count*(j+1)*5,count-(i===2?1:0),count,'test-'+i+'-'+j].join(','));
  }
  return rows.join('\n');
}
function workfieldSample(sector){
  if(!projects[sector])throw Error('Unknown sample sector');
  return projects[sector].map((t,i)=>({id:t.id,name:t.name,projectId:sector+'-sample',projectName:sector+' sample project',
    teamId:t.space,teamName:t.space+' illustrative team',departmentId:t.space,departmentName:t.space+' illustrative department',
    objectiveId:'sample-release',objectiveName:'Sample release readiness',target:10,done:i<3?10:i<6?5:0,unit:'sample units',
    start:'2026-12-01',due:'2026-12-31',missing:i===6?['sample blocker']:[],status:i===6?'Blocked':i<3?'Done':'In progress',
    evidenceCount:i<3?1:0,sample:true,version:1}));
}
let guide = null;
async function loadGuide() {
  if (guide) return guide;
  const dir = join(root, 'guide-engine'), manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  for (const [name, want] of Object.entries(manifest.files)) {
    const got = createHash('sha256').update(readFileSync(join(dir, name))).digest('hex');
    if (got !== want) throw new Error(`${name} does not match its recorded fingerprint. The Guide is switched off until a checked copy is restored.`);
  }
  const imp = (f) => import(pathToFileURL(join(dir, f)).href);
  const [engine, standards, samples, { guardedEngine }] = await Promise.all(['guideEngine.mjs', 'standards.mjs', 'samples.mjs', 'guard.mjs'].map(imp));
  return (guide = { E: guardedEngine(engine), S: standards, samples, manifest });
}

const names = (blockMinutes, blockName = 'block') => blockMinutes
  ? (n) => { const t = n * blockMinutes, h = Math.floor(t / 60), m = t % 60; return [h && `${h} h`, (m || !h) && `${m} min`].filter(Boolean).join(' '); }
  : (n) => `${n} ${blockName}${n === 1 ? '' : 's'}`;

async function handle(q) {
  switch (q.op) {
    case 'calc':
      if (!CALC.has(q.fn)) throw new Error(`Unknown calculation: ${q.fn}`);
      return { result: C[q.fn](...(q.args ?? [])) };
    case 'rank': return {rows:require(join(root,'portal/catalog-core.js')).rank(readJSON('portal/catalog.json'),{query:q.query,intent:q.intent,group:q.group})};
    case 'catalog': return {register:readJSON('portal/page-register.json'),catalog:readJSON('portal/catalog.json')};
    case 'payrollShadow': return payrollShadow(C,q.entry,q.risk);
    case 'pilotSamples': return {staffing:staffingSamples,projects};
    case 'staffing': return staffing(q.input);
    case 'project': return projectPreview(q.tasks,q.available);
    case 'cycle': return cyclePriority(q.items,q.today,q.capacity);
    case 'fieldChoices': return {choices:F.choices(workfieldSample(q.sector),q.scope)};
    case 'workfield': return {version:F.VERSION,rows:F.aggregate(F.fields(workfieldSample(q.sector),q.scope,q.id),q.asOf)};
    case 'intakeSample': return {csv:intakeSample(q.sector)};
    case 'intakeMap': {
      const csv=parseCSV(q.csv);
      const mapping=detectMapping(csv.headers);
      return {headers:csv.headers.map((h,i)=>mapping.excluded.includes(i)?null:h),mapping};
    }
    case 'intakePrepare': {
      const p=pack(),d=await prepareDraft(q.csv,q.options,p);
      return {...d,groups:d.groups.map(({rows,...g})=>g),steps:p.sectors[d.sector].map(({stepId,text,role})=>({stepId,text,role}))};
    }
    case 'intakeApprove': {
      const p=pack(),d=await prepareDraft(q.csv,q.options,p);
      if(d.draftHash!==q.hash)throw Error('Input changed after review; rebuild summary.');
      const approved=await approveDraft(d,q.decisions,p);
      return {approved,calibrations:await recalibrate(approved)};
    }
    case 'diagnostics': {
      const {manifest,E,samples}=await loadGuide();
      const p=E.plan(samples.hotel,{maxScored:2000});
      return {manifest,benchmark:C.planSummary(p),realTraining:false,exactQLabels:0};
    }
    case 'templates': {
      const { S, samples, manifest } = await loadGuide();
      return { version: manifest.version, hotel: samples.hotel, rules: S.RULES,
        templates: S.TEMPLATES.map((t) => ({ id: t.id, org: t.org, title: t.title, units: t.units, departments: t.departments,
          rules: [...new Set(t.tasks.flatMap((k) => k.rules))] })) };
    }
    case 'build': {
      const { S } = await loadGuide(), b = S.build(q.template, q.form ?? {});
      return { missing: b.missing, warnings: b.warnings, tasks: b.tasks, blockMinutes: b.blockMinutes ?? null, minutesNeeded: b.minutesNeeded ?? null };
    }
    case 'plan': {
      const { E, S } = await loadGuide(), p = E.plan(q.tasks, q.opt ?? { maxScored: 2000 });
      if (p.errors) return { errors: p.errors };
      const text = E.guideText(q.tasks, { plan: p, format: names(q.blockMinutes, q.blockName) });
      const load = q.blockMinutes && q.minutesNeeded ? S.capacity({ blockMinutes: q.blockMinutes, minutesNeeded: q.minutesNeeded }, p) : null;
      return { plan: p, text, summary: C.planSummary(p), load, rows: [...p.rows].sort((a, b) => a.start - b.start)
        .map((r) => ({ ...r, from: r.start ? names(q.blockMinutes, q.blockName)(r.start) : 'Now', takes: names(q.blockMinutes, q.blockName)(r.end - r.start) })) };
    }
    case 'whatIf': {
      const { E } = await loadGuide();
      return E.whatIf(q.tasks, q.taskId, { maxScored: 2000, proofScored: 40000 });
    }
    default: throw new Error(`Unknown request: ${q.op}`);
  }
}

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (d) => { input += d; if (input.length > 1e6) { process.stdout.write(JSON.stringify({ error: 'Request too large.' })); process.exit(1); } });
process.stdin.on('end', async () => {
  try { process.stdout.write(JSON.stringify(await handle(JSON.parse(input)))); }
  catch (e) { process.stdout.write(JSON.stringify({ error: e.message })); }
});
