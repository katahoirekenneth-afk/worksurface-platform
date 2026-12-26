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
const CALC = new Set(['scoreJob', 'calculatePay', 'equityShares', 'taskProgress', 'handoff', 'planSummary',
  'skillFactor', 'learningExponent', 'learningHours', 'principal', 'workValueUnits', 'priceStack']);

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
