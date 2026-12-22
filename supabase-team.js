// Worksurface team database on Supabase, for the GitHub Pages site.
// Gives the page the same small database interface the Claude artifact provides
// (collection, doc, set, delete, onSnapshot, orderBy, limit) plus a user object
// (id, canEdit, can('data.write')), so the existing sync code runs unchanged.
// Changes from other members arrive by polling every 15 seconds while the page is visible.
(function () {
  'use strict';
  const C = window.WS_SUPABASE;
  if (!C || !window.supabase || typeof window.supabase.createClient !== 'function') return;
  const sb = window.supabase.createClient(C.url, C.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  const ORG_KEY = 'ws-team-org', PRE_KEY = 'wsplat-v1-pre-team', PAGE_KEY = 'wsplat-v1', POLL = 15000;
  const COLLECTIONS = ['tasks', 'ledger', 'cat', 'wvu', 'backing', 'verify', 'config'];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const clone = o => JSON.parse(JSON.stringify(o));

  function wrapError(e) {
    const msg = (e && e.message) || 'Team database error';
    const x = new Error(msg);
    if ((e && e.code === '42501') || /row-level security|permission denied/i.test(msg)) x.code = 'invalid_argument';
    else if (e && (e.status === 401 || e.code === 'PGRST301' || /JWT/i.test(msg))) x.code = 'revoked';
    else x.code = 'unavailable';
    return x;
  }
  function splitPath(path) {
    const i = String(path).indexOf('/');
    const col = i < 0 ? '' : path.slice(0, i), id = i < 0 ? '' : path.slice(i + 1);
    if (!COLLECTIONS.includes(col) || !id) throw Object.assign(new Error('Unknown document path: ' + path), { code: 'invalid_argument' });
    return [col, id];
  }

  // ---------- Database adapter ----------
  function makeDb(orgId) {
    let cache = null, timer = null, inflight = null, failed = false;
    const listeners = new Set();
    async function fetchAll() {
      const map = new Map();
      for (let from = 0; ; from += 1000) {
        const { data, error } = await sb.from('ws_docs').select('collection,doc_id,data')
          .eq('org_id', orgId).order('collection').order('doc_id').range(from, from + 999);
        if (error) throw error;
        for (const r of data) map.set(r.collection + '/' + r.doc_id, r.data);
        if (data.length < 1000) return map;
      }
    }
    function refresh() {
      if (inflight) return inflight;
      inflight = (async () => {
        try { cache = await fetchAll(); failed = false; listeners.forEach(l => l.emit()); }
        catch (e) { if (!failed) { failed = true; const w = wrapError(e); listeners.forEach(l => l.fail(w)); } }
        finally { inflight = null; }
      })();
      return inflight;
    }
    function schedule(ms) {
      clearTimeout(timer);
      timer = setTimeout(() => { if (document.visibilityState === 'hidden') return schedule(POLL); refresh().finally(() => schedule(POLL)); }, ms);
    }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && listeners.size) schedule(0); });

    function listen(compute, next, error) {
      let last = null;
      const l = {
        emit() { if (!cache) return; const snap = compute(); const key = JSON.stringify(snap.key); if (key === last) return; last = key; try { next(snap.value); } catch (e) { console.error(e); } },
        fail(e) { if (typeof error === 'function') error(e); }
      };
      listeners.add(l);
      if (cache) l.emit(); else refresh();
      schedule(POLL);
      return () => listeners.delete(l);
    }
    function query(col, order, lim) {
      return {
        orderBy(field, dir) { return query(col, { field, dir: dir === 'desc' ? -1 : 1 }, lim); },
        limit(n) { return query(col, order, n); },
        onSnapshot(next, error) {
          return listen(() => {
            let docs = [];
            for (const [k, v] of cache) if (k.startsWith(col + '/')) docs.push({ id: k.slice(col.length + 1), d: v });
            if (order) docs.sort((a, b) => { const x = a.d[order.field], y = b.d[order.field]; return (x === y ? 0 : x == null ? -1 : y == null ? 1 : x < y ? -1 : 1) * order.dir; });
            if (lim != null) docs = docs.slice(0, lim);
            const value = { empty: !docs.length, size: docs.length, metadata: { fromCache: false }, docs: docs.map(x => ({ id: x.id, exists: true, data: () => clone(x.d) })) };
            return { key: docs.map(x => [x.id, x.d]), value };
          }, next, error);
        }
      };
    }
    return {
      collection(col) { if (!COLLECTIONS.includes(col)) throw new Error('Unknown collection: ' + col); return query(col, null, null); },
      doc(path) {
        const [col, id] = splitPath(path), k = col + '/' + id;
        return {
          id,
          async set(data) {
            const { error } = await sb.from('ws_docs').upsert({ org_id: orgId, collection: col, doc_id: id, data }, { onConflict: 'org_id,collection,doc_id' });
            if (error) throw wrapError(error);
            if (cache) { cache.set(k, clone(data)); listeners.forEach(l => l.emit()); }
            schedule(800);
          },
          async delete() {
            const { error } = await sb.from('ws_docs').delete().match({ org_id: orgId, collection: col, doc_id: id });
            if (error) throw wrapError(error);
            if (cache) { cache.delete(k); listeners.forEach(l => l.emit()); }
            schedule(800);
          },
          onSnapshot(next, error) {
            return listen(() => {
              const d = cache.get(k);
              return { key: d === undefined ? null : d, value: { id, exists: d !== undefined, data: () => (d === undefined ? undefined : clone(d)) } };
            }, next, error);
          }
        };
      }
    };
  }

  function makeUser(orgId, uid) {
    async function role() {
      const { data, error } = await sb.from('ws_members').select('role').eq('org_id', orgId).eq('user_id', uid).maybeSingle();
      if (error) throw wrapError(error);
      return data ? data.role : null;
    }
    return {
      id: async () => uid,
      canEdit: async () => (await role()) === 'owner',
      can: async perm => perm === 'data.write' ? ['owner', 'editor'].includes(await role()) : false
    };
  }

  // ---------- Sign-in panel ----------
  let ui = null, onConnect = null, state = { session: null, orgs: [], org: null, members: [], msg: '', busy: false, check: '' };

  async function connectionCheck() {
    try {
      const { data, error } = await sb.from('todos').select('title').limit(1);
      state.check = error ? '' : (data && data[0] ? data[0].title : '');
    } catch (e) { state.check = ''; }
  }
  async function loadOrgs() {
    const uid = state.session.user.id;
    const { data, error } = await sb.from('ws_members').select('org_id,role,ws_orgs(name)').eq('user_id', uid);
    if (error) throw error;
    state.orgs = data.map(r => ({ id: r.org_id, role: r.role, name: (r.ws_orgs && r.ws_orgs.name) || 'Organization' }));
  }
  async function loadMembers() {
    const { data, error } = await sb.from('ws_members').select('user_id,role,display_name').eq('org_id', state.org.id).order('role');
    if (error) throw error;
    state.members = data;
  }
  function leave(reload) {
    const pre = localStorage.getItem(PRE_KEY);
    if (pre !== null) { try { if (pre === '') localStorage.removeItem(PAGE_KEY); else localStorage.setItem(PAGE_KEY, pre); } catch (e) {} localStorage.removeItem(PRE_KEY); }
    if (reload) location.reload();
  }
  async function enter(org) {
    // Keep this browser's own copy aside; team data replaces it until sign-out.
    if (localStorage.getItem(PRE_KEY) === null) { try { localStorage.setItem(PRE_KEY, localStorage.getItem(PAGE_KEY) || ''); } catch (e) {} }
    localStorage.setItem(ORG_KEY, org.id);
    state.org = org;
    try { await loadMembers(); } catch (e) { state.members = []; }
    render();
    onConnect(makeDb(org.id), makeUser(org.id, state.session.user.id), { org: org.name, role: org.role });
  }

  function render() {
    if (!ui) return;
    const s = state, p = ui.panel;
    ui.button.textContent = s.org ? 'Team: ' + s.org.name : s.session ? 'Team · choose organization' : 'Team sign-in';
    let h = '<h3 style="margin:0 0 6px">Team database</h3>';
    if (s.check) h += '<p class="note" style="margin:0 0 8px">Connection check: ' + esc(s.check) + '</p>';
    if (!s.session) {
      h += '<p class="note">Sign in to share tasks and the ledger with your organization. Without signing in, work stays in this browser only.</p>' +
        '<form data-act="signin" style="display:grid;gap:8px;max-width:420px">' +
        '<label>Email<input name="email" type="email" autocomplete="username" required maxlength="254"></label>' +
        '<label>Password (12+ characters)<input name="password" type="password" autocomplete="current-password" required minlength="12" maxlength="128"></label>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="pri" type="submit">Sign in</button><button type="button" data-act="signup">Create account</button><button type="button" data-act="reset">Forgot password</button></div></form>';
    } else if (!s.org) {
      h += '<p class="note">Signed in as ' + esc(s.session.user.email) + '.</p>';
      h += s.orgs.length ? '<p>Open an organization:</p><div style="display:flex;gap:8px;flex-wrap:wrap">' + s.orgs.map(o => '<button type="button" data-org="' + esc(o.id) + '">' + esc(o.name) + ' · ' + esc(o.role) + '</button>').join('') + '</div>'
        : '<p class="note">You are not in an organization yet. Ask its owner to add ' + esc(s.session.user.email) + ', or create one.</p>';
      h += '<form data-act="create" style="display:grid;gap:8px;max-width:420px;margin-top:10px"><label>New organization name<input name="org" required maxlength="150" placeholder="Rapid Engineering Institute"></label>' +
        '<label>Your name<input name="me" maxlength="120"></label><div><button type="submit">Create organization (you become owner)</button></div></form>';
      h += '<p style="margin-top:10px"><button type="button" data-act="signout">Sign out</button></p>';
    } else {
      const owner = s.org.role === 'owner';
      h += '<p class="note">' + esc(s.session.user.email) + ' · ' + esc(s.org.name) + ' · ' + esc(s.org.role) + '</p>';
      h += '<p style="margin:6px 0">Members:</p><ul style="margin:0 0 8px;padding-left:18px">' + s.members.map(m =>
        '<li>' + esc(m.display_name || 'Member') + ' · ' + esc(m.role) + (owner && m.role !== 'owner' ? ' <button type="button" data-rm="' + esc(m.user_id) + '" style="min-height:0;padding:2px 8px">Remove</button>' : '') + '</li>').join('') + '</ul>';
      if (owner) h += '<form data-act="member" style="display:grid;gap:8px;max-width:420px"><label>Add or change a member by the email they signed up with<input name="email" type="email" required maxlength="254"></label>' +
        '<label>Name shown to the team<input name="name" maxlength="120"></label><label>Role<select name="role"><option value="editor">Editor · changes tasks and adds ledger entries</option><option value="viewer">Viewer · read only</option></select></label><div><button type="submit">Save member</button></div></form>';
      h += '<p style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" data-act="switch">Switch organization</button><button type="button" data-act="signout">Sign out</button></p>';
    }
    if (s.msg) h += '<p class="note" role="status" style="margin-top:8px">' + esc(s.msg) + '</p>';
    p.innerHTML = h;
    p.querySelectorAll('button,input,select').forEach(x => { x.disabled = s.busy; });
  }
  async function act(fn) {
    if (state.busy) return;
    state.busy = true; state.msg = ''; render();
    try { await fn(); } catch (e) { state.msg = (e && e.message) || 'Something went wrong.'; }
    state.busy = false; render();
  }
  function redirectUrl() { return location.origin + location.pathname; }

  function bind() {
    const p = ui.panel;
    ui.button.addEventListener('click', () => { p.hidden = !p.hidden; ui.button.setAttribute('aria-expanded', String(!p.hidden)); if (!p.hidden) render(); });
    p.addEventListener('submit', e => {
      e.preventDefault();
      const f = e.target, v = Object.fromEntries(new FormData(f));
      if (f.dataset.act === 'signin') act(async () => {
        const { error } = await sb.auth.signInWithPassword({ email: v.email, password: v.password });
        if (error) throw error;
      });
      if (f.dataset.act === 'create') act(async () => {
        const { data, error } = await sb.rpc('ws_create_org', { org_name: v.org, my_name: v.me || '' });
        if (error) throw error;
        await loadOrgs();
        const o = state.orgs.find(x => x.id === data);
        if (o) await enter(o);
      });
      if (f.dataset.act === 'member') act(async () => {
        const { error } = await sb.rpc('ws_set_member', { o: state.org.id, member_email: v.email, member_role: v.role, member_name: v.name || '' });
        if (error) throw error;
        await loadMembers(); state.msg = 'Member saved. They see the organization after signing in.';
      });
    });
    p.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || (b.type === 'submit' && b.form)) return;
      const f = p.querySelector('form[data-act="signin"]');
      if (b.dataset.act === 'signup') act(async () => {
        if (!f.reportValidity()) return;
        const v = Object.fromEntries(new FormData(f));
        const { data, error } = await sb.auth.signUp({ email: v.email, password: v.password, options: { emailRedirectTo: redirectUrl() } });
        if (error) throw error;
        if (!data.session) state.msg = 'Check your email and open the confirmation link, then sign in here.';
      });
      if (b.dataset.act === 'reset') act(async () => {
        const email = f && f.elements.email.value;
        if (!email) throw new Error('Type your email first.');
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl() });
        if (error) throw error;
        state.msg = 'If that email has an account, a reset link is on its way.';
      });
      if (b.dataset.org) act(async () => { const o = state.orgs.find(x => x.id === b.dataset.org); if (o) await enter(o); });
      if (b.dataset.rm) act(async () => {
        if (!confirm('Remove this member from the organization?')) return;
        const { error } = await sb.rpc('ws_remove_member', { o: state.org.id, member: b.dataset.rm });
        if (error) throw error;
        await loadMembers();
      });
      if (b.dataset.act === 'switch') { localStorage.removeItem(ORG_KEY); leave(true); }
      if (b.dataset.act === 'signout') act(async () => { localStorage.removeItem(ORG_KEY); await sb.auth.signOut(); leave(true); });
    });
  }

  async function onSession(session) {
    const had = state.session && state.session.user.id;
    state.session = session;
    if (!session) { if (state.org) leave(true); state.orgs = []; state.org = null; render(); return; }
    if (had === session.user.id) return;
    try {
      await loadOrgs();
      const saved = localStorage.getItem(ORG_KEY), o = state.orgs.find(x => x.id === saved) || (state.orgs.length === 1 ? state.orgs[0] : null);
      if (o) await enter(o); else render();
    } catch (e) { state.msg = e.message; render(); }
  }

  window.WSTeam = {
    async init(opts) {
      ui = { panel: opts.panel, button: opts.button };
      onConnect = opts.onConnect;
      ui.button.hidden = false;
      bind();
      connectionCheck().then(render);
      sb.auth.onAuthStateChange((_ev, session) => { setTimeout(() => onSession(session), 0); });
      const { data } = await sb.auth.getSession();
      // Session ended while team data was in this browser: put the browser's own copy back first.
      if (!data.session && localStorage.getItem(PRE_KEY) !== null) { leave(true); return; }
      await onSession(data.session);
    }
  };
})();
