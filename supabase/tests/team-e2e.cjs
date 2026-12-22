// End-to-end check of supabase-team.js: real PostgREST + Postgres with the repo's migrations;
// only the Supabase sign-in endpoint is stood in for (HS256 JWT with the local PostgREST secret).
const { chromium } = require('playwright');
const crypto = require('node:crypto');
const { execSync } = require('node:child_process');
const SITE = process.env.SITE || 'http://127.0.0.1:8768/', SB = 'https://yhkaoxywudphtrxddnsr.supabase.co', REST = process.env.REST || 'http://127.0.0.1:3300';
const SECRET = process.env.JWT_SECRET || 'local-test-secret-that-is-at-least-32-characters', PW = 'correct-horse-battery';
const USERS = { 'owner@ex.ug': '11111111-1111-1111-1111-111111111111', 'editor@ex.ug': '22222222-2222-2222-2222-222222222222', 'viewer@ex.ug': '33333333-3333-3333-3333-333333333333' };
const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const jwt = (sub, email) => { const h = b64({ alg: 'HS256', typ: 'JWT' }), p = b64({ sub, email, role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }); return h + '.' + p + '.' + crypto.createHmac('sha256', SECRET).update(h + '.' + p).digest('base64url'); };
const sql = q => execSync(`${process.env.PSQL || 'psql -U postgres'} -tAc "${q}"`).toString().trim();
let fails = 0; const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) fails++; };

async function session(browser, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await ctx.route(SB + '/**', async route => {
    const r = route.request(), u = new URL(r.url());
    if (u.pathname === '/auth/v1/token') {
      const { email, password } = JSON.parse(r.postData() || '{}');
      if (!USERS[email] || password !== PW) return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }) });
      const user = { id: USERS[email], aud: 'authenticated', role: 'authenticated', email, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: jwt(USERS[email], email), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r-' + email, user }) });
    }
    if (u.pathname === '/auth/v1/logout') return route.fulfill({ status: 204, body: '' });
    if (u.pathname.startsWith('/auth/v1/')) return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    if (u.pathname.startsWith('/rest/v1/')) {
      const h = { ...r.headers() }; delete h.apikey; delete h.host; delete h.origin;
      if (!/^Bearer ey/.test(h.authorization || '')) delete h.authorization;
      const res = await fetch(REST + u.pathname.slice(8) + u.search, { method: r.method(), headers: h, body: ['GET', 'HEAD'].includes(r.method()) ? undefined : r.postDataBuffer() });
      const body = Buffer.from(await res.arrayBuffer()), out = {}; res.headers.forEach((v, k) => { if (!['content-encoding', 'content-length', 'transfer-encoding'].includes(k)) out[k] = v; });
      out['access-control-allow-origin'] = '*';
      return route.fulfill({ status: res.status, headers: out, body });
    }
    return route.abort();
  });
  await page.addInitScript(() => {
    let real; Object.defineProperty(window, 'WSTeam', { configurable: true, get: () => real, set: v => {
      real = { ...v, init: o => v.init({ ...o, onConnect: (db, usr, info) => { window.__db = db; return o.onConnect(db, usr, info); } }) }; } });
    window.__tasks = () => (JSON.parse(localStorage.getItem('wsplat-v1') || '{}').tasks || []);
  });
  await page.goto(SITE);
  await page.waitForSelector('#teamBtn:not([hidden])', { timeout: 15000 });
  return { ctx, page, errors };
}
async function signIn(page, email) {
  await page.click('#teamBtn');
  await page.fill('#teamPanel input[name=email]', email);
  await page.fill('#teamPanel input[name=password]', PW);
  await page.click('#teamPanel button[type=submit]');
}
const dbText = p => p.textContent('#dbS');
const until = async (fn, ms = 25000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await new Promise(r => setTimeout(r, 300)); } return false; };

(async () => {
  const browser = await chromium.launch();
  // Owner, desktop
  const O = await session(browser, 1280);
  const localCount = await O.page.evaluate(() => __tasks().length);
  await O.page.click('#teamBtn');
  check(await until(async () => /Worksurface is connected to Supabase/.test(await O.page.textContent('#teamPanel'))), 'connection check row read by a signed-out visitor');
  await O.page.click('#teamBtn');
  await signIn(O.page, 'owner@ex.ug');
  await O.page.waitForSelector('#teamPanel form[data-act=create]');
  await O.page.fill('#teamPanel input[name=org]', 'REI Kampala');
  await O.page.fill('#teamPanel input[name=me]', 'Owner');
  await O.page.click('#teamPanel form[data-act=create] button[type=submit]');
  check(await until(async () => /live for everyone/.test(await dbText(O.page))), 'owner connected live: ' + await dbText(O.page) + ' / ' + (await O.page.textContent('#teamPanel')).slice(-160));
  await O.page.$eval('[data-tab="tasks"]', b => b.click());
  check(await until(async () => !(await O.page.isHidden('#dbImp'))), 'empty team database offers to copy this browser\'s tasks');
  await O.page.$eval('[data-tab="tasks"]', b => b.click());
  await O.page.click('#dbImp button');
  check(await until(() => sql("select count(*) from ws_docs where collection='tasks'") === String(localCount)), `owner copied ${localCount} tasks to the team database`);
  for (const [e, r, n] of [['editor@ex.ug', 'editor', 'Ed'], ['viewer@ex.ug', 'viewer', 'Vi']]) {
    await O.page.fill('#teamPanel form[data-act=member] input[name=email]', e);
    await O.page.fill('#teamPanel form[data-act=member] input[name=name]', n);
    await O.page.selectOption('#teamPanel form[data-act=member] select', r);
    await O.page.click('#teamPanel form[data-act=member] button[type=submit]');
    await until(async () => /Member saved/.test(await O.page.textContent('#teamPanel')));
  }
  check(sql('select count(*) from ws_members') === '3', 'owner added an editor and a viewer');
  check(await O.page.evaluate(async () => { try { await __db.doc('config/wvu').set({ peg: 3000, rates: [] }); return true } catch (e) { return e.code } }) === true, 'owner can save shared rates (config)');

  // Editor, phone width
  const E = await session(browser, 400);
  await signIn(E.page, 'editor@ex.ug');
  check(await until(async () => /live for everyone/.test(await dbText(E.page))), 'editor joins the only organization automatically');
  check(await until(() => E.page.evaluate(n => __tasks().length === n, localCount)), 'editor sees the team tasks');
  const r1 = await E.page.evaluate(async () => { try { await __db.doc('tasks/t901').set({ id: 901, name: 'Editor task', stage: 0, missing: [] }); return 'ok' } catch (e) { return e.code } });
  check(r1 === 'ok', 'editor can add a task');
  const r2 = await E.page.evaluate(async () => { try { await __db.doc('config/wvu').set({ peg: 1 }); return 'ok' } catch (e) { return e.code } });
  check(r2 === 'invalid_argument', 'editor cannot change shared rates: ' + r2);
  const r3 = await E.page.evaluate(async () => { const id = 'lx' + Date.now(); await __db.doc('ledger/' + id).set({ ts: 1, x: 1 }); try { await __db.doc('ledger/' + id).set({ ts: 1, x: 2 }); return 'changed' } catch (e) { return e.code } });
  check(r3 === 'invalid_argument', 'ledger entries cannot be changed after saving: ' + r3);
  const ov = await E.page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  check(!ov, 'no horizontal overflow at 400px with the team panel open');
  check(await until(() => O.page.evaluate(() => __tasks().some(t => t.id === 901)), 25000), 'owner receives the editor\'s task by polling');

  // Viewer
  const V = await session(browser, 1280);
  await signIn(V.page, 'viewer@ex.ug');
  check(await until(async () => /read-only for you/.test(await dbText(V.page))), 'viewer is read-only: ' + await dbText(V.page));
  const r4 = await V.page.evaluate(async () => { try { await __db.doc('tasks/t902').set({ id: 902 }); return 'ok' } catch (e) { return e.code } });
  check(r4 === 'invalid_argument', 'viewer cannot write: ' + r4);

  // Owner signs out: this browser's own copy comes back
  await O.page.click('#teamBtn').catch(() => {});
  if (await O.page.isHidden('#teamPanel')) await O.page.click('#teamBtn');
  await O.page.click('#teamPanel button[data-act=signout]');
  await O.page.waitForLoadState('load');
  check(await until(async () => /browser only/.test(await dbText(O.page))), 'signed out: back to this browser only: ' + await dbText(O.page) + ' | ' + await O.page.evaluate(() => JSON.stringify(Object.keys(localStorage))));
  check(await O.page.evaluate(n => __tasks().length === n && !__tasks().some(t => t.id === 901), localCount), 'signed out: the browser\'s own tasks are restored, team tasks are not left behind');

  // Bad password
  const X = await session(browser, 1280);
  await signIn(X.page, 'owner@ex.ug'.replace('owner', 'nobody'));
  check(await until(async () => /Invalid login credentials/.test(await X.page.textContent('#teamPanel'))), 'wrong credentials show a clear message');

  for (const [n, s] of [['owner', O], ['editor', E], ['viewer', V], ['visitor', X]]) check(!s.errors.length, n + ': no page errors ' + s.errors.slice(0, 2).join(' | '));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
