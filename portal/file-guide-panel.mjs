// Worksurface File guide panel (portal page 11 and the working app's Files view).
// Talks to the File Analyzer that runs on the user's own computer (analyzer/worksurface_analyzer.py serve).
// Files never leave that computer: this page asks it for summaries, linked files and suggested entries.
// Everything it shows is file content, so it is always set as text, never as HTML.
// Suggestions are offered, never filled in: the user reads the source and quote, then copies a value.

const KEY = 'ws-file-guide';
const DEFAULT_URL = 'http://127.0.0.1:8765';
const ORBIT = { candidate: 'Candidate', beta: 'Candidate', confirmed: 'Confirmed', rejected: 'Rejected', outside: 'Outside' };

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
const SMALL = 'min-height:36px;padding:4px 10px;font:inherit;font-size:14px;border-radius:8px;cursor:pointer;margin:2px';
const FIELD = 'min-height:44px;padding:6px 10px;font:inherit;font-size:16px;width:100%;box-sizing:border-box;border-radius:8px';
const GRID = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px;align-items:end';
const fileName = (p) => String(p).split(/[\\/]/).pop();

function label(text, input) { return h('label', { style: 'display:block' }, h('span', { style: 'display:block;font-size:14px;margin-bottom:4px' }, text), input); }

// Only http(s) addresses; the token is sent only to the address the user typed.
export function cleanBase(value) {
  const u = new URL(String(value || '').trim() || DEFAULT_URL);
  if (!/^https?:$/.test(u.protocol)) throw new Error('Use an http:// or https:// address.');
  return u.origin;
}

export function client(base, token) {
  return async function call(path, body) {
    let r;
    try {
      r = await fetch(base + path, {
        method: body ? 'POST' : 'GET', cache: 'no-store', credentials: 'omit',
        headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      const e = new Error('unreachable'); e.unreachable = true; throw e;
    }
    let data = {};
    try { data = await r.json(); } catch { /* not JSON */ }
    if (!r.ok) throw new Error(r.status === 401 ? 'The token was refused. Run "python3 worksurface_analyzer.py token" and paste it again.' : (data.error || `The File guide answered ${r.status}.`));
    return data;
  };
}

const LIVE = 'https://katahoirekenneth-afk.github.io/worksurface-platform/guide/library/#file-guide';
// Previews such as the Claude artifact may not call your computer at all: send people to the live site instead.
const supported = () => /(^|\.)github\.io$/.test(location.hostname) || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

function unreachableHelp(base) {
  const origin = location.origin && location.origin !== 'null' ? location.origin : null;
  if (!supported()) return h('div', { role: 'alert' },
    h('p', {}, `Could not reach the File guide at ${base}. This preview is not allowed to call your computer.`),
    h('p', {}, 'Open the File guide on the live Worksurface site, in Chrome, Edge or Firefox on the computer that holds your files: ',
      h('a', { href: LIVE, target: '_blank', rel: 'noopener' }, 'File guide on the live site'), '.'));
  return h('div', { role: 'alert' },
    h('p', {}, `Could not reach the File guide at ${base}.`),
    origin
      ? h('p', {}, 'On the computer that holds your files, start it with this page\'s address as the allowed origin:')
      : h('p', {}, 'Open this page from its web address (not a saved file), then start the File guide.'),
    origin && h('pre', { style: 'white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px' }, `python3 worksurface_analyzer.py serve ~/Documents/ws-test --origin ${origin}`),
    h('p', { class: 'muted' }, 'If the browser asks to let this site reach devices on your local network, allow it. Some browsers and embedded previews block a public page from calling your computer; use Chrome, Edge or Firefox on the same computer, or the Streamlit Studio run locally.'));
}

export async function mount(root) {
  let saved = {};
  try { saved = JSON.parse(sessionStorage.getItem(KEY) || '{}'); } catch { /* storage blocked */ }
  const url = h('input', { type: 'url', name: 'fg-url', value: saved.base || DEFAULT_URL, style: FIELD, autocomplete: 'off', spellcheck: 'false' });
  const tok = h('input', { type: 'password', name: 'fg-token', value: saved.token || '', style: FIELD, autocomplete: 'off', spellcheck: 'false' });
  const msg = h('div', { role: 'status', 'aria-live': 'polite', style: 'margin:10px 0' });
  const body = h('div', { hidden: true });
  const forget = () => { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } tok.value = ''; body.hidden = true; msg.replaceChildren('Token forgotten on this page.'); };
  const form = h('form', { style: GRID, on: { submit: (e) => { e.preventDefault(); connect(); } } },
    label('File guide address', url), label('Access token', tok),
    h('div', {}, h('button', { type: 'submit', class: 'btn primary', style: BTN }, 'Connect'), ' ', h('button', { type: 'button', class: 'btn', style: BTN, on: { click: forget } }, 'Forget token')));
  root.replaceChildren(
    h('p', { class: 'muted' }, 'Reads files on your own computer with a private Qwen model (through Ollama), keeps summaries there, and suggests form entries with their source. Your files are not uploaded and never changed. Suggestions are advice: you choose what to copy.'),
    form, h('p', { class: 'muted', style: 'font-size:14px' }, 'The token stays in this browser tab only and is sent only to the address above.'), msg, body);

  let call = null, projects = [], pid = null, current = DEFAULT_URL;
  const fail = (e, base = current) => msg.replaceChildren(e.unreachable ? unreachableHelp(base) : h('p', { role: 'alert' }, e.message));

  async function connect() {
    let base;
    try { base = cleanBase(url.value); } catch (e) { return msg.replaceChildren(h('p', { role: 'alert' }, e.message)); }
    if (!tok.value.trim()) return msg.replaceChildren(h('p', { role: 'alert' }, 'Paste the token from "python3 worksurface_analyzer.py token".'));
    call = client(base, tok.value.trim()); current = base;
    msg.replaceChildren('Connecting…');
    try {
      await refresh();
      try { sessionStorage.setItem(KEY, JSON.stringify({ base, token: tok.value.trim() })); } catch { /* ignore */ }
    } catch (e) { body.hidden = true; fail(e, base); }
  }

  const statusLine = h('p', {});
  const scanBtn = h('button', { type: 'button', class: 'btn', style: BTN, on: { click: scan } }, 'Update from folders');
  const pick = h('select', { name: 'fg-project', style: FIELD, on: { change: () => { pid = Number(pick.value); showOrbit(); } } });
  const orbitBox = h('div', {});
  const sugBox = h('div', { 'aria-live': 'polite' });
  const field = h('input', { name: 'fg-field', value: 'client', style: FIELD, autocomplete: 'off' });
  const typed = h('input', { name: 'fg-typed', style: FIELD, autocomplete: 'off', placeholder: 'optional' });
  const pName = h('input', { name: 'fg-pname', style: FIELD, autocomplete: 'off' });
  const pDesc = h('input', { name: 'fg-pdesc', style: FIELD, autocomplete: 'off' });
  const pKind = h('select', { name: 'fg-pkind', style: FIELD }, h('option', { value: 'project' }, 'Project'), h('option', { value: 'task' }, 'Task'));
  body.append(
    h('div', { style: 'display:flex;flex-wrap:wrap;gap:10px;align-items:center' }, statusLine, scanBtn),
    h('div', { style: GRID }, label('Project or task', pick)),
    h('details', { style: 'margin:10px 0' }, h('summary', {}, 'Add a project or task'),
      h('form', { style: GRID + ';margin-top:8px', on: { submit: (e) => { e.preventDefault(); addProject(); } } },
        label('Name', pName), label('Description (what its files talk about)', pDesc), label('Kind', pKind),
        h('div', {}, h('button', { type: 'submit', class: 'btn', style: BTN }, 'Add')))),
    h('h3', {}, 'Files linked to this project'),
    h('p', { class: 'muted', style: 'font-size:14px' }, 'Candidate: the file reads like this project, so its facts are offered. Confirm to rank it higher, or Reject to keep it out on every later scan.'),
    orbitBox,
    h('h3', {}, 'Suggest a form entry'),
    h('form', { style: GRID, on: { submit: (e) => { e.preventDefault(); suggest(); } } },
      label('Form field, e.g. client, budget, deadline', field), label('Starts with or contains', typed),
      h('div', {}, h('button', { type: 'submit', class: 'btn primary', style: BTN }, 'Suggest'))),
    sugBox);

  async function refresh() {
    const s = await call('/status');
    const files = s.files || {}, n = (k) => files[k] || 0;
    statusLine.textContent = `${n('ok')} files read · ${n('error')} could not be read · ${n('missing')} missing · model ${s.model}${s.scanning ? ' · updating now…' : ''}`;
    scanBtn.disabled = !!s.scanning;
    projects = await call('/projects');
    pick.replaceChildren(...projects.map((p) => h('option', { value: p.id }, `${p.name} (${p.kind})`)));
    if (!projects.some((p) => p.id === pid)) pid = projects[0]?.id ?? null;
    if (pid != null) pick.value = String(pid);
    body.hidden = false;
    msg.replaceChildren(projects.length ? 'Connected.' : 'Connected. Add a project or task to start sorting files.');
    await showOrbit();
  }

  async function scan() {
    try { await call('/scan', {}); msg.replaceChildren('Updating from the folders named when the File guide started. Each new or changed file takes a while on a laptop; press Refresh later.'); }
    catch (e) { fail(e); }
    scanBtn.disabled = true;
    setTimeout(() => refresh().catch(() => {}), 3000);
  }

  async function addProject() {
    if (!pName.value.trim()) return msg.replaceChildren(h('p', { role: 'alert' }, 'Give the project a name.'));
    try {
      const r = await call('/projects', { name: pName.value.trim(), description: pDesc.value.trim(), kind: pKind.value });
      pid = r.id; pName.value = ''; pDesc.value = ''; await refresh();
    } catch (e) { fail(e); }
  }

  async function setOrbit(fileId, orbit) {
    try { await call('/orbit', { file_id: fileId, project_id: pid, orbit }); await showOrbit(); }
    catch (e) { fail(e); }
  }

  async function showOrbit() {
    if (pid == null) return orbitBox.replaceChildren(h('p', { class: 'muted' }, 'No project yet.'));
    const rows = await call(`/orbit?project=${encodeURIComponent(pid)}`);
    if (!rows.length) return orbitBox.replaceChildren(h('p', { class: 'muted' }, 'No files read yet. Press "Update from folders".'));
    const decide = (r, orbit, text) => h('button', { type: 'button', class: 'btn', style: SMALL, on: { click: () => setOrbit(r.file_id, orbit) } }, text);
    orbitBox.replaceChildren(h('ul', { style: 'list-style:none;padding:0;margin:0' }, ...rows.map((r) => h('li', { 'data-file': r.file_id, style: 'padding:10px 0;border-bottom:1px solid rgba(127,127,127,.35)' },
      h('div', { style: 'display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline' },
        h('strong', { title: r.path, style: 'overflow-wrap:anywhere' }, fileName(r.path)),
        h('span', {}, ORBIT[r.orbit] || r.orbit),
        h('span', { class: 'muted', style: 'font-size:14px' }, `match ${Number(r.score).toFixed(2)}${r.doc_type ? ' · ' + r.doc_type : ''}${r.coverage < 1 ? ` · read ${Math.round(r.coverage * 100)}%` : ''}`)),
      h('p', { style: 'margin:4px 0;overflow-wrap:anywhere' }, r.summary || ''),
      h('div', {},
        r.orbit !== 'confirmed' && decide(r, 'confirmed', 'Confirm'),
        r.orbit !== 'rejected' && decide(r, 'rejected', 'Reject'),
        (r.orbit === 'confirmed' || r.orbit === 'rejected') && decide(r, 'candidate', 'Undo'))))));
  }

  async function suggest() {
    if (pid == null) return;
    sugBox.replaceChildren('Looking…');
    try {
      const q = new URLSearchParams({ project: pid, field: field.value.trim() || 'client', typed: typed.value.trim() });
      const r = await call('/suggest?' + q);
      if (!r.options.length) return sugBox.replaceChildren(h('p', { class: 'muted' }, 'Nothing in the linked files. Type the value yourself.'));
      sugBox.replaceChildren(
        r.mode === 'keyword' && h('p', { class: 'muted' }, 'The model is off, so these match by words only.'),
        h('ol', { style: 'padding-left:1.2em' }, ...r.options.map((o) => h('li', { style: 'margin:8px 0' },
          h('strong', {}, o.value), ' ',
          h('button', { type: 'button', class: 'btn', style: SMALL, on: { click: (e) => copy(o.value, e.currentTarget) } }, 'Copy'),
          h('div', { class: 'muted', style: 'font-size:14px;overflow-wrap:anywhere' }, `${o.label} · from ${o.source} · ${ORBIT[o.orbit] || o.orbit} · match ${Number(o.score).toFixed(2)}`),
          h('blockquote', { style: 'margin:4px 0 0 0;padding-left:10px;border-left:3px solid;font-size:14px;overflow-wrap:anywhere' }, o.quote)))));
    } catch (e) { sugBox.replaceChildren(); fail(e); }
  }

  async function copy(text, btn) {
    try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; }
    catch { btn.textContent = 'Select and copy it'; }
  }

  if (saved.base && saved.token) connect();
}

for (const root of document.querySelectorAll('[data-file-guide]')) mount(root);
