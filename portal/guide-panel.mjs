// Worksurface Guide panel (page 09 and the working app's Planner view).
// Loads Guide engine v0.3 only after its bytes match guide-engine/manifest.json, then plans a board.
// Advice only: it never moves a task, approves a gate or stores anything.
import {guardedEngine} from '../guide-engine/guard.mjs';
const BASE = new URL('../guide-engine/', import.meta.url);

async function sha256(bytes) {
  const d = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Fetch a file, refuse it unless its SHA-256 matches the manifest, then import it from the checked bytes.
// Fail closed if the environment prevents importing the exact checked bytes.
async function checkedImport(name, manifest) {
  const want = manifest.files?.[name];
  if (!want) throw new Error(`${name} is not listed in the Guide manifest.`);
  const res = await fetch(new URL(name, BASE), { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${name} could not be loaded (${res.status}).`);
  const bytes = await res.arrayBuffer();
  if ((await sha256(bytes)) !== want) throw new Error(`${name} does not match its recorded fingerprint. The Guide is switched off until a checked copy is restored.`);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'text/javascript' }));
  try { return await import(url); }
  catch { throw new Error('This environment blocks checked-byte Guide modules; open the supported Worksurface page.'); }
  finally { URL.revokeObjectURL(url); }
}

let loading = null;
export function loadGuide() {
  return (loading ??= (async () => {
    const res = await fetch(new URL('manifest.json', BASE), { cache: 'no-cache' });
    if (!res.ok) throw new Error('The Guide manifest could not be loaded.');
    const manifest = await res.json();
    const [engine, standards, samples] = await Promise.all(['guideEngine.mjs', 'standards.mjs', 'samples.mjs'].map((f) => checkedImport(f, manifest)));
    return { engine: guardedEngine(engine), standards, samples, manifest };
  })());
}

// Small DOM helper: text is always set as text, never as HTML.
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'on') for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
const BTN = 'min-height:44px;padding:8px 14px;font:inherit;font-size:16px;border-radius:10px;cursor:pointer';
const FIELD = 'min-height:44px;padding:6px 10px;font:inherit;font-size:16px;width:100%;box-sizing:border-box;border-radius:8px';
const pause = () => new Promise((r) => setTimeout(r, 30));

function blockNames(blockMinutes, blockName) {
  if (!blockMinutes) return (n) => `${n} ${blockName}${n === 1 ? '' : 's'}`;
  return (n) => { const t = n * blockMinutes, hh = Math.floor(t / 60), m = t % 60; return [hh && `${hh} h`, (m || !hh) && `${m} min`].filter(Boolean).join(' '); };
}

export async function mount(root) {
  root.replaceChildren(h('p', { role: 'status' }, 'Checking the Guide engine…'));
  let G;
  try { G = await loadGuide(); }
  catch (e) { root.replaceChildren(h('p', { role: 'alert' }, e.message)); return; }
  const { engine: E, standards: S, samples } = G;
  const sources = [
    { id: 'hotel', label: 'Hotel sample: 8 tasks, 1-hour blocks', tasks: samples.hotel, blockName: 'hour' },
    ...S.TEMPLATES.map((t) => ({ id: t.id, label: `${t.org}: ${t.title} (fill the form)`, template: t })),
  ];
  const state = { src: sources[0], form: {}, plan: null };
  const body = h('div', { style: 'display:grid;gap:14px' });
  const pick = h('select', { id: 'guideSource', style: FIELD, on: { change: () => { state.src = sources.find((s) => s.id === pick.value); state.form = {}; state.plan = null; draw(); } } },
    sources.map((s) => h('option', { value: s.id }, s.label)));
  root.replaceChildren(
    h('label', { for: 'guideSource', style: 'display:grid;gap:4px;font-weight:600' }, 'Board to plan', pick),
    body,
    h('p', { class: 'muted note', style: 'margin:0' },
      `Guide engine v${G.manifest.version}, fingerprint checked. Trained on simulated boards only; no operational learning, and all times are samples until a team lead confirms them. `,
      'This is advice: only evidence at a gate, or the receiver’s acceptance, moves a task.'));

  function current() {
    if (!state.src.template) return { tasks: state.src.tasks, missing: [], warnings: [], fmt: blockNames(null, state.src.blockName) };
    const b = S.build(state.src.template.id, state.form);
    return { tasks: b.tasks, missing: b.missing, warnings: b.warnings, built: b, fmt: blockNames(b.blockMinutes, 'block') };
  }

  function formView() {
    const t = state.src.template, set = (group, key, v) => { state.plan = null; if (group) state.form[group] = { ...state.form[group], [key]: v }; else state.form[key] = v; draw(true); };
    const num = (label, group, key, id) => {
      const val = group ? state.form[group]?.[key] : state.form[key];
      return h('label', { for: id, style: 'display:grid;gap:4px;font-size:14px' }, label,
        h('input', { id, type: 'number', inputmode: 'decimal', min: '0', style: FIELD, value: val ?? '',
          on: { change: (e) => set(group, key, e.target.value === '' ? undefined : Number(e.target.value)) } }));
    };
    const txt = (label, key, id) => h('label', { for: id, style: 'display:grid;gap:4px;font-size:14px' }, label,
      h('input', { id, type: 'text', style: FIELD, value: state.form[key] ?? '', on: { change: (e) => set(null, key, e.target.value.trim() || undefined) } }));
    const grid = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px';
    return h('fieldset', { style: 'border:1px solid currentColor;border-radius:10px;padding:12px;display:grid;gap:12px' },
      h('legend', {}, t.title),
      h('div', { style: grid }, t.departments.map((d, i) => num(`People in ${d}`, 'people', d, `gp-${i}`))),
      h('div', { style: grid }, t.units.map(([k, l], i) => num(l, 'units', k, `gu-${i}`)), num('Working hours per day', null, 'hoursPerDay', 'g-hours')),
      h('div', { style: grid }, txt('Times confirmed by (name)', 'timesConfirmedBy', 'g-tc'), txt('Rules checked by (name)', 'rulesCheckedBy', 'g-rc')),
      h('details', {}, h('summary', {}, 'Rules this project cites'), h('ul', {}, [...new Set(t.tasks.flatMap((k) => k.rules))].map((r) => h('li', {}, `${S.RULES[r].ref}: ${S.RULES[r].use}`)))));
  }

  function planView(c) {
    const p = state.plan, out = [];
    out.push(h('div', {}, h('h3', {}, 'Start now'), h('ul', {}, E.guideText(c.tasks, { plan: p, format: c.fmt }).map((t) => h('li', {}, t)))));
    out.push(h('p', { 'data-guide-result': '', class: 'muted' },
      `Cost ${p.cost} (priority × blocks still open) · priority rule ${p.ruleCost} · engine-reported lower bound ${p.atLeast} · ${p.proven ? 'engine reports proven best' : 'not yet proven'} · found by ${p.by}.`));
    const answer = h('p', { role: 'status', 'data-guide-answer': '' });
    const sel = h('select', { id: 'guideWhatIf', style: FIELD + ';max-width:420px' }, h('option', { value: '' }, 'Choose a task'), c.tasks.map((t) => h('option', { value: t.id }, t.title)));
    const check = h('button', { type: 'button', style: BTN, on: { click: async () => {
      if (!sel.value) return; answer.textContent = 'Checking…'; await pause();
      const r = E.whatIf(c.tasks, sel.value, { maxScored: 2000, proofScored: 40000 });
      answer.textContent = r.errors ? r.errors.join(' ') : !r.allowed ? `Not possible now. ${r.reason}` : r.extra === 0 ? 'No extra waiting found. Review the proposal before acting.'
        : `Allowed, but it adds about ${Math.max(1, Math.round((100 * r.extra) / r.bestCost))}% more priority-weighted waiting.`;
    } } }, 'Check');
    out.push(h('div', {}, h('h3', {}, 'What if I start another task first?'), h('label', { for: 'guideWhatIf' }, 'Task '), h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, sel, check), answer));
    out.push(h('div', {}, h('h3', {}, 'Full order'), h('div', { style: 'overflow-x:auto' }, h('table', { style: 'width:100%;border-collapse:collapse;text-align:left' },
      h('thead', {}, h('tr', {}, ['From', 'Takes', 'Department', 'Task and gate'].map((x) => h('th', { scope: 'col', style: 'padding:6px' }, x)))),
      h('tbody', {}, [...p.rows].sort((a, b) => a.start - b.start).map((r) => h('tr', {},
        h('td', { style: 'padding:6px' }, r.start ? c.fmt(r.start) : 'Now'), h('td', { style: 'padding:6px' }, c.fmt(r.end - r.start)),
        h('td', { style: 'padding:6px' }, r.dept), h('td', { style: 'padding:6px' }, `${r.title}, ${r.gate.toLowerCase()}`))))))));
    if (c.built) {
      const load = S.capacity(c.built, p);
      out.push(h('div', {}, h('h3', {}, 'Department load'), h('p', { class: 'muted' }, 'k = hours needed ÷ hours until the plan finishes. Room = 1 − k.'),
        h('ul', {}, load.map((d) => h('li', {}, `${d.dept}: ${d.hours.toFixed(1)} h needed, k ${d.k.toFixed(2)}, room ${Math.round(100 * d.room)}%`)))));
    }
    return out;
  }

  function draw(keepForm) {
    const c = current(), parts = [];
    if (state.src.template) {
      if (!keepForm || !body.querySelector('fieldset')) body.replaceChildren(formView());
      else body.replaceChildren(body.querySelector('fieldset'));
    } else body.replaceChildren();
    const left = c.missing.length;
    if (state.src.template) parts.push(h('p', { 'data-guide-missing': String(left), style: 'font-weight:600;margin:0' }, left ? `${left} item${left === 1 ? '' : 's'} missing before planning: ${c.missing.map((m) => m.label).join(', ')}.` : 'Nothing missing. Planning is open.'));
    if (c.warnings.length) parts.push(h('ul', { role: 'note' }, c.warnings.map((w) => h('li', {}, w))));
    const btn = h('button', { type: 'button', class: 'btn primary', style: BTN, disabled: left > 0 || !c.tasks, on: { click: async () => {
      btn.disabled = true; btn.textContent = 'Planning…'; await pause();
      const r = E.plan(c.tasks, { maxScored: 2000 });
      if (r.errors) { state.plan = null; draw(true); body.append(h('ul', { role: 'alert' }, r.errors.map((e) => h('li', {}, e)))); return; }
      state.plan = r; draw(true);
    } } }, 'Plan this board');
    parts.push(h('div', {}, btn));
    if (state.plan && c.tasks) parts.push(...planView(c));
    body.append(...parts);
  }
  draw();
}

for (const el of document.querySelectorAll('[data-guide-panel]')) mount(el);
