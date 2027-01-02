// Operations state regression: weekly hours in, plain statements out. Pure functions, no storage and no page access.
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./axis-core.js'):root.WorksurfaceAxis);if(typeof module==='object'&&module.exports)module.exports=api;else root.WorksurfaceRegression=api})(typeof globalThis!=='undefined'?globalThis:this,function(AXIS){
'use strict';
const MIN = 12;                       // fewest week pairs for a statement: a planning choice
const X = { arrived: 'Input (hours arrived)', held: 'Limit (hours held)' };          // independent: what people set
const Y = { queued: 'Buffer (hours queued)', active: 'Load (hours in progress)' };   // dependent: what responds
const MOMENTS = { before: -1, during: 0, after: 1 };                                 // y week minus x week
const LINKS = Object.keys(X).flatMap(x => Object.keys(Y).map(y => [x, y]));
const FIELDS = ['arrived', 'queued', 'active', 'held', 'capacity', 'queueAllowed'];
const TYPES = ['task group', 'project', 'file folder', 'team', 'organization'];
const DAY = 86400000, WEEK = 7 * DAY;
const sum = a => a.reduce((s, v) => s + v, 0), mean = a => sum(a) / a.length;
const ms = d => Date.parse(d + 'T00:00:00Z');

// Student t critical value from the normal value z (Cornish-Fisher expansion).
const Z95 = 1.959963985, Z95_4 = 2.497705474;   // one result; one of four results read together (Bonferroni)
const tCrit = (df, z = Z95) => z + (z ** 3 + z) / (4 * df) + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * df ** 2) + (3 * z ** 7 + 19 * z ** 5 + 17 * z ** 3 - 15 * z) / (384 * df ** 3);

function check(rows) {
  const errors = [], seen = new Set();
  rows.forEach((r, n) => {
    const say = t => errors.push('Row ' + (n + 1) + ': ' + t);
    if (!r.scope) say('scope is missing');
    if (!TYPES.includes(r.type)) say('type must be one of ' + TYPES.join(', '));
    const t = ms(r.week);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.week) || !Number.isFinite(t) || new Date(t).getUTCDay() !== 1) say('week must be a Monday, written YYYY-MM-DD');
    for (const f of FIELDS) if (!(typeof r[f] === 'number' && Number.isFinite(r[f]) && r[f] >= 0)) say(f + ' must be zero or more');
    if (r.capacity === 0 || r.queueAllowed === 0) say('capacity and queueAllowed must be above zero');
    const k = r.type + '|' + r.scope + '|' + r.week;
    if (seen.has(k)) say('this scope and week are repeated');
    seen.add(k);
  });
  return errors;
}

// Match x in one week with y in the week before, the same week or the week after. Gaps are left out, never filled.
function pairs(rows, x, y, moment) {
  const by = new Map(rows.map(r => [ms(r.week), r])), lag = MOMENTS[moment] * WEEK;
  return rows.filter(r => by.has(ms(r.week) + lag)).map(r => ({ week: r.week, x: r[x], y: by.get(ms(r.week) + lag)[y] })).sort((a, b) => a.week < b.week ? -1 : 1);
}

function line(p) {
  const n = p.length, mx = mean(p.map(q => q.x)), my = mean(p.map(q => q.y));
  const sxx = sum(p.map(q => (q.x - mx) ** 2)), syy = sum(p.map(q => (q.y - my) ** 2));
  const slope = sum(p.map(q => (q.x - mx) * (q.y - my))) / sxx, intercept = my - slope * mx;
  const e = p.map(q => q.y - intercept - slope * q.x), sse = sum(e.map(v => v * v)), s = Math.sqrt(sse / (n - 2));
  return { n, mx, sxx, syy, slope, intercept, e, sse, s, se: s / Math.sqrt(sxx) };
}

function fit(rows, x, y, moment) {
  const p = pairs(rows, x, y, moment), base = { x, y, moment, n: p.length, points: p };
  if (p.length < MIN) return { ...base, statement: 'Not enough data', reason: p.length + ' of ' + MIN + ' matched weeks' };
  const L = line(p);
  if (L.sxx < 1e-9 || L.syy < 1e-9) return { ...base, statement: 'Not enough data', reason: 'One measure never changed' };
  const t = tCrit(L.n - 2, Z95_4), low = L.slope - t * L.se, high = L.slope + t * L.se;
  // Each week predicted from a line fitted without it, against the plain average fitted without it.
  const press = sum(L.e.map((v, n) => (v / (1 - 1 / L.n - (p[n].x - L.mx) ** 2 / L.sxx)) ** 2));
  const flat = sum(p.map(q => ((q.y - mean(p.map(r => r.y))) * L.n / (L.n - 1)) ** 2));
  const gain = 1 - press / flat;
  // Are misses in neighbouring weeks alike? If so the range is too narrow.
  const carry = sum(L.e.slice(1).map((v, n) => v * L.e[n])) / L.sse, carries = Math.abs(carry) > 2 / Math.sqrt(L.n);
  const clear = low > 0 || high < 0;
  const statement = !clear || gain <= 0 ? 'No clear link' : carries ? 'Possible link' : 'Clear link';
  const reason = !clear ? 'The range includes zero' : gain <= 0 ? 'The line predicts no better than the average' : carries ? 'Neighbouring weeks miss in a similar way' : 'The range excludes zero and the line predicts better than the average';
  return { ...base, statement, reason, slope: L.slope, intercept: L.intercept, low, high, r2: 1 - L.sse / L.syy, gain, carry, model: L };
}

// 95% range for the line itself (new = false) or for one new week (new = true).
function at(f, x, one = false) {
  const L = f.model, y = L.intercept + L.slope * x, w = tCrit(L.n - 2) * L.s * Math.sqrt((one ? 1 : 0) + 1 / L.n + (x - L.mx) ** 2 / L.sxx);
  return { y, low: y - w, high: y + w };
}

// REVIEW OF AN ACTION: fit y on last week's x using the weeks before the action only, then see how far later weeks differ.
function reviewAction(rows, action) {
  const p = pairs(rows, action.x, action.y, 'after').map(q => ({ ...q, yWeek: ms(q.week) + WEEK })), a = ms(action.week);
  const pre = p.filter(q => q.yWeek < a), post = p.filter(q => q.yWeek > a);   // the week of the action is left out
  if (pre.length < MIN || post.length < 4) return { ...action, statement: 'Not enough data', reason: pre.length + ' of ' + MIN + ' weeks before, ' + post.length + ' of 4 after' };
  const L = line(pre);
  if (L.sxx < 1e-9) return { ...action, statement: 'Not enough data', reason: 'The independent measure never changed' };
  const mp = mean(post.map(q => q.x)), change = mean(post.map(q => q.y - L.intercept - L.slope * q.x));
  const w = tCrit(L.n - 2) * L.s * Math.sqrt(1 / post.length + 1 / L.n + (mp - L.mx) ** 2 / L.sxx);
  return { ...action, change, low: change - w, high: change + w, before: pre.length, after: post.length, statement: change + w < 0 ? 'Lower than expected' : change - w > 0 ? 'Higher than expected' : 'No clear change' };
}

function states(rows) {
  return rows.slice().sort((a, b) => a.week < b.week ? -1 : 1).map(r => {
    const q = AXIS.readings({ ...r });
    if (!q.ok) return { week: r.week, state: null, alarm: false };
    const s = AXIS.BY[AXIS.detect(q.v)];
    return { week: r.week, state: s, alarm: AXIS.overflow(q.v) };
  });
}

// Add team hours for weeks in which every team reported.
function total(rows, name) {
  const teams = [...new Set(rows.filter(r => r.type === 'team').map(r => r.scope))], by = {};
  for (const r of rows) if (r.type === 'team') (by[r.week] = by[r.week] || []).push(r);
  return Object.entries(by).filter(([, a]) => a.length === teams.length).map(([week, a]) => ({ scope: name, type: 'organization', week, ...Object.fromEntries(FIELDS.map(f => [f, sum(a.map(r => r[f]))])) }));
}

// The whole system: every scope, every link, one moment.
function system(rows, moment) {
  const scopes = [...new Set(rows.map(r => r.type + '|' + r.scope))];
  return scopes.map(k => {
    const [type, ...n] = k.split('|'), scope = n.join('|'), own = rows.filter(r => r.type === type && r.scope === scope);
    return { type, scope, weeks: own.length, fits: LINKS.map(([x, y]) => fit(own, x, y, moment)), states: states(own) };
  });
}
return { MIN, X, Y, MOMENTS, LINKS, FIELDS, TYPES, tCrit, check, pairs, fit, at, reviewAction, states, total, system };
});
