// Worksurface File guide panel (portal page 11 and the working app's Files view).
// Talks to the File Analyzer that runs on the user's own computer (analyzer/worksurface_analyzer.py serve).
// Files never leave that computer: this page asks it for summaries, linked files and suggested entries.
// Everything it shows is file content, so it is always set as text, never as HTML.
// Suggestions are offered, never filled in: the user reads the source and quote, then copies a value.
// Files added here (or through the app's Library "Add local files") are sent to the File guide, which analyses
// them at once; the panel follows the work until it is done.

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
  return async function call(path, body, file) {
    let r;
    try {
      r = await fetch(base + path, file ? {
        method: 'POST', cache: 'no-store', credentials: 'omit', body: file,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/octet-stream', 'X-Filename': encodeURIComponent(file.name) },
      } : {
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
    h('p', { class: 'muted' }, 'Reads and summarises files on your own computer with a private Qwen model (through Ollama), automatically as they arrive. Files you add here go only to that computer, never to a website or cloud, and originals are never changed. Text such as passwords is hidden from the model. Suggestions are advice: you choose what to copy.'),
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

  const statusLine = h('p', { 'data-fg-status': '' });
  const files = h('input', { type: 'file', multiple: true, name: 'fg-files', style: 'font-size:16px;max-width:100%', on: { change: () => { send([...files.files]); files.value = ''; } } });
  const upBox = h('div', { 'aria-live': 'polite', 'data-fg-uploads': '' });
  const recentBox = h('div', { 'data-fg-recent': '' });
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
    h('div', { style: 'margin:6px 0 12px' }, label('Add files for analysis (a copy is kept on that computer and read at once)', files), upBox),
    h('h3', {}, 'Recently read files'),
    h('p', { class: 'muted', style: 'font-size:14px' }, 'Every file Qwen has read, with its summary, whether or not it matches a project yet.'),
    recentBox,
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

  async function refresh(quiet = false) {
    const s = await call('/status');
    const counts = s.files || {}, n = (k) => counts[k] || 0;
    statusLine.textContent = `${n('ok')} files read · ${n('error')} could not be read · ${n('missing')} missing`
      + (s.sensitive ? ` · ${s.sensitive} sensitive` : '') + ` · model ${s.model}`
      + (s.analysing ? ` · analysing ${s.analysing}…` : s.scanning ? ' · checking files…' : '')
      + (s.auto ? ` · new files are read automatically (every ${s.auto} s)` : '');
    if (s.problem) statusLine.append(h('span', { role: 'alert', style: 'display:block' }, s.problem));
    scanBtn.disabled = !!s.scanning;
    files.disabled = s.uploads === false;
    if (s.uploads === false) upBox.replaceChildren(h('p', { class: 'muted' }, 'Uploads are switched off on that computer: put files in a watched folder instead.'));
    root.dataset.fgConnected = '1';
    await showRecent();
    if (quiet) { await showOrbit(); return s; }
    projects = await call('/projects');
    pick.replaceChildren(...projects.map((p) => h('option', { value: p.id }, `${p.name} (${p.kind})`)));
    if (!projects.some((p) => p.id === pid)) pid = projects[0]?.id ?? null;
    if (pid != null) pick.value = String(pid);
    body.hidden = false;
    msg.replaceChildren(projects.length ? 'Connected.' : 'Connected. Add a project or task to start sorting files.');
    await showOrbit();
    if (s.scanning) follow();
    return s;
  }

  // Recently read files: the summary of each, or why it could not be read. Text only.
  async function showRecent() {
    let list;
    try { list = await call('/files?limit=15'); } catch (e) { return recentBox.replaceChildren(h('p', { class: 'muted' }, 'This File guide is older and cannot list files; update analyzer/ on that computer.')); }
    if (!Array.isArray(list) || !list.length) return recentBox.replaceChildren(h('p', { class: 'muted' }, 'No files read yet.'));
    const failed = list.some((f) => f.status === 'error');
    recentBox.replaceChildren(
      h('ul', { style: 'list-style:none;padding:0;margin:0;display:grid;gap:8px' }, ...list.map((f) => h('li', { 'data-fg-file': f.name, style: 'border:1px solid var(--line,#ddd);border-radius:10px;padding:8px 10px;overflow-wrap:anywhere' },
        h('b', {}, f.name),
        f.status === 'error'
          ? h('p', { role: 'alert', style: 'margin:4px 0 0', 'data-fg-error': '' }, `Could not be summarised: ${f.error || 'unknown reason'}`)
          : h('p', { style: 'margin:4px 0 0', 'data-fg-summary': '' }, f.summary || '(no summary)'),
        f.status === 'ok' && h('p', { class: 'muted', style: 'margin:4px 0 0;font-size:14px' },
          (f.topics && f.topics.length ? `Topics: ${f.topics.join(', ')}. ` : '')
          + (f.project ? `Linked to ${f.project} (${ORBIT[f.orbit] || f.orbit}).` : 'Not linked to a project yet: add a project or task whose description matches it.')
          + (f.sensitive && f.sensitive.length ? ` Sensitive text hidden (${f.sensitive.join(', ')}).` : ''))))),
      failed && h('button', { type: 'button', class: 'btn', style: BTN + ';margin-top:8px', 'data-fg-retry': '', on: { click: scan } }, 'Try again'));
  }

  // Follow the automatic analysis until the File guide is idle again.
  let following = null;
  function follow() {
    if (following) return;
    let ticks = 0;
    following = setInterval(async () => {
      ticks += 1;
      try {
        const s = await refresh(true);
        if (!s.scanning && ticks > 1) { clearInterval(following); following = null; }
      } catch { clearInterval(following); following = null; }
    }, 2000);
  }

  async function send(list) {
    if (!list.length) return;
    if (!call) return upBox.replaceChildren(h('p', { role: 'alert' }, 'Connect the File guide first; then files you add are analysed automatically.'));
    const out = h('ul', { style: 'padding-left:1.2em;margin:6px 0' });
    upBox.replaceChildren(out);
    for (const f of list) {
      const li = h('li', {}, `${f.name}: sending…`); out.append(li);
      try { const r = await call('/upload', null, f); li.textContent = `${f.name}: received as ${r.saved}; analysing automatically.`; }
      catch (e) { li.textContent = `${f.name}: not sent. ${e.unreachable ? `The File guide at ${current} cannot be reached from this page.` : e.message}`; if (e.unreachable) fail(e); }
    }
    follow();
  }

  // In the working app, files added with the Library's "Add local files" also go to the File guide.
  // Captured before the app's own handler clears the picker.
  document.addEventListener('change', (e) => {
    if (e.target?.id !== 'libFiles' || !root.closest('#fileGuide')) return;
    const list = [...(e.target.files || [])];
    if (!list.length) return;
    if (call) send(list);
    else upBox.replaceChildren(h('p', { class: 'muted' }, 'Added to the Library only. Connect the File guide below to have Qwen read and summarise files you add.'));
  }, true);

  async function scan() {
    try { await call('/scan', {}); msg.replaceChildren('Updating from the folders named when the File guide started. Each new or changed file takes a while on a laptop; press Refresh later.'); }
    catch (e) { fail(e); }
    scanBtn.disabled = true;
    setTimeout(() => { refresh(true).catch(() => {}); follow(); }, 1500);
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
    if (!rows.length) return orbitBox.replaceChildren(h('p', { class: 'muted' }, 'No files read yet. Add files above, or put them in a watched folder: they are read automatically.'));
    const decide = (r, orbit, text) => h('button', { type: 'button', class: 'btn', style: SMALL, on: { click: () => setOrbit(r.file_id, orbit) } }, text);
    orbitBox.replaceChildren(h('ul', { style: 'list-style:none;padding:0;margin:0' }, ...rows.map((r) => h('li', { 'data-file': r.file_id, style: 'padding:10px 0;border-bottom:1px solid rgba(127,127,127,.35)' },
      h('div', { style: 'display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline' },
        h('strong', { title: r.path, style: 'overflow-wrap:anywhere' }, fileName(r.path)),
        h('span', {}, ORBIT[r.orbit] || r.orbit),
        h('span', { class: 'muted', style: 'font-size:14px' }, `match ${Number(r.score).toFixed(2)}${r.doc_type ? ' · ' + r.doc_type : ''}${r.coverage < 1 ? ` · read ${Math.round(r.coverage * 100)}%` : ''}`)),
      r.sensitive?.length ? h('p', { 'data-fg-sensitive': '', style: 'margin:4px 0;font-size:14px;font-weight:600' },
        `Sensitive: ${r.sensitive.join(', ')}. That text was hidden from the model and is not stored; this file's facts are offered only after you Confirm it.`) : null,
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
