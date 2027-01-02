> Status 02/01/2027: `linkage-core.js` and its tests are in the worksurface. No board, breakers or compartments yet; they follow the portal weekly records.

# Fused switchboard: Claude Code handoff

02/01/2027 · Owner: Kenneth Musinguzi Katahoire · Repositories: `worksurface-platform`, `company-website-rholambdapsi`

Build this after `operations-state-claude-code.md`, because it uses the same weekly records. Working prototype, private to the owner: "Fused switchboard" on claude.ai.

## 1. Purpose

Show an organization as a switchboard. Each department is a circuit with its own breaker. Links between departments show what evidence there is that one affects another. Each department sees its own information, and others only through the connection they share.

## 2. Terms

| Owner's term | Meaning here |
|---|---|
| Decentralization | Compartments: each department holds its own information and responsibilities |
| Fused switchboard, circuit breaker | Rules that propose holding new work when a department is overloaded |
| Cause–effect, effect–cause | Links tested in both directions |
| Closed loop | Departments that affect each other, directly or through others |
| Scalar | One amount, such as load |
| Vector | Balance and lean together: how balanced, and which way |
| Opposites, perpendicular variables | Pairs such as Input and Output, or Fixed and Changing |
| Possible outcomes | Poisson counts, which use k! |

## 3. Opposites: hyperbolic secant codes

For opposites a and b, let d = ln(a/b).

- **Balance** = sech d = 2ab ÷ (a² + b²). It is 1 when the two are equal and nears 0 when one dominates.
- **Lean** = tanh d = (a² − b²) ÷ (a² + b²). It runs from −1 to +1.
- sech² d + tanh² d = 1, so balance and lean are perpendicular parts of one unit vector. This is a standard identity.

| Code | Rule |
|---|---|
| Binary | 1 if sech d ≥ 0.8, otherwise 0 |
| Ternary | 0 if sech d ≥ 0.8. Otherwise + when a leads and − when b leads |

The 0.8 cut is reached exactly when one side is twice the other. It is a planning choice.

Order of the four pairs: Input–Output, Fixed–Changing, Waiting–Working, Expected–Delivered. Four ternary digits give 81 codes, numbered −40 to +40. **The code names a pattern. It is not a score, and codes must not be ranked or averaged.**

## 4. Outcome against expectation

Use P(k) = e^−λ λ^k ÷ k! for the number of jobs finished in a week. λ is the average of the 12 weeks before, and the current week is left out.

- Fewer, or more, than expected: the tail probability is below 2.5%.
- If past counts vary much more than a Poisson would, show "Poisson does not fit" and make no judgement.
- λ is itself an estimate from 12 weeks, so treat a borderline result as a prompt to look.

## 5. Cause and effect: what may be claimed

**Regression alone cannot certify a cause.** A shared cause, such as a busy season, can make two departments look linked. A test in section 11 shows this happening.

| Level | Needs | Allowed wording |
|---|---|---|
| Not enough data | Fewer than 5 × (departments + 1) weeks, or fewer than 20 | No statement |
| No link shown | The range includes zero | No link shown |
| Linked in time | One load predicts the other a week later, after allowing for every department's earlier load | "comes before" |
| Tested | A planned change had the predicted effect | "one or more agreeing trials" |
| Established | Two agreeing trials, and a named person's signature and reason | "established effect" |

- Every pair is tested in both directions. Ranges are widened for the number of pairs (Bonferroni).
- On pure noise with three departments, 16 of 300 simulated organizations showed any false link, close to the intended 5%.
- One trial that disagrees or shows no clear effect stops promotion until a person reviews it.
- A trial is planned before it starts: department, change, dates and expected effect. Never pick a past week because it fits.
- Trials need at least 4 weeks. Do not run trials that reduce safety, legal duties, pay or staffing below the required level.
- An established link is about these departments in this period. Review it each quarter.
- Call the saved record an **evidence record**. If the screen says "certificate", add: "Certifies the evidence recorded here. It is not legal or scientific certification."

## 6. Breakers

| Setting | New ordinary work | Proposed when |
|---|---|---|
| Closed | Flows | Load is at or below 84% of capacity, the adopted coρ limit of 40° |
| Limited | Only when the department agrees | Load is above 84% |
| Open | Waits | Load is above 100% for two weeks in a row |

- Reset goes Open → Limited → Closed, and needs healthy weeks.
- The rules only propose. A manager or owner sets the breaker, with a name and a reason.
- Work already started continues. Safety, legal and emergency work always passes.
- When a breaker is Open, linked departments that send it work are asked to hold handoffs.
- A breaker is about work, never a person. It cannot lock an account or change pay.
- This replaces the jσ > ∑ + kλ alarm for holding work, because that alarm was on in most sample weeks.

## 7. Compartments

| Information | Own department | Linked department | Unlinked department | Organization lead |
|---|---|---|---|---|
| Hours, codes, outcomes | Yes | No | No | Yes |
| Breaker setting | Yes | Yes | No | Yes |
| Links | Its own | The shared one | No | All |
| Set the breaker | Proposes | No | No | Accepts |

Enforce this in `firestore.rules`, not only on screen. Store the interface in a separate document, because Firestore rules cannot hide single fields. Portal roles: operator sees their own guide, reviewer is the department lead, and manager and owner are organization leads.

## 8. Data to add to the weekly record

| Field | Meaning |
|---|---|
| completed | Hours finished in the week |
| routine, fresh | Hours of routine and of new work |
| planned | Hours planned for the week |
| events | Jobs finished, as a whole number |

New collections under `organizations/{orgId}`: `interfaces/{dept}` (breaker only), `trials`, `evidence_records`, `breaker_events`. The last two are append-only.

## 9. Build steps

1. Add `linkage-core.js` and its tests to the worksurface, then to the portal's sync list.
2. Add the new weekly fields. Leave unknown values empty, and show no code for that week.
3. Add the board to the Switchboard, read-only, beside the Value chain.
4. Compare proposed breakers with department leads' own view for four weeks before anyone relies on them.
5. Add breaker settings, with names, reasons and history.
6. Add trials and evidence records.
7. Add `reportLines` to the State of affairs report as "Linkage" and "Breakers".
8. Add the compartment rules and test them with one account for each role.

Claude Code: work on a branch, run all tests, and ask the owner before merging or deploying rules.

## 10. Checks

- A department lead cannot read another department's hours, even with a direct database request.
- No text says "cause" or "effect" for a link below Tested.
- An Open breaker never stops safety, legal or emergency work.
- An operator cannot set a breaker.
- Link slopes and ranges match a standard statistics package. They were checked against statsmodels on the sample, with differences below 0.00001.
- No page errors or sideways scrolling at 400 px and 1280 px.

## 11. Files

### `linkage-core.js`

```js
// Fused switchboard: department links, opposites, expected outcomes, breakers and compartments. Pure functions.
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WorksurfaceLinkage=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const WEEK = 7 * 86400000, ms = d => Date.parse(d + 'T00:00:00Z'), sum = a => a.reduce((s, v) => s + v, 0), mean = a => sum(a) / a.length;
const LEVELS = ['Not enough data', 'No link shown', 'Linked in time', 'Tested', 'Established'];

// ---------- 1. Opposites: binary and ternary hyperbolic secant ----------
// For opposites a and b, let d = ln(a/b). balance = sech d = 2ab/(a²+b²). lean = tanh d = (a²−b²)/(a²+b²).
// sech² + tanh² = 1, so the two are perpendicular parts of one unit vector.
const PAIRS = [['arrived', 'completed', 'Input', 'Output'], ['routine', 'fresh', 'Fixed', 'Changing'], ['queued', 'active', 'Waiting', 'Working'], ['planned', 'completed', 'Expected', 'Delivered']];
const CUT = 0.8;   // sech d ≥ 0.8 exactly when neither side is more than twice the other
function opposite(a, b) {
  if (!(a >= 0 && b >= 0) || a + b === 0) return { ok: false, balance: null, lean: null, bit: null, trit: null };
  const q = a * a + b * b, balance = 2 * a * b / q, lean = (a * a - b * b) / q, bit = balance >= CUT - 1e-12 ? 1 : 0;
  return { ok: true, balance, lean, bit, trit: bit ? 0 : Math.sign(lean) };
}
function code(row) {
  const parts = PAIRS.map(([x, y, A, B]) => ({ a: A, b: B, ...opposite(row[x], row[y]) }));
  const ok = parts.every(p => p.ok);
  return { parts, ok, binary: ok ? parts.map(p => p.bit).join('') : null, ternary: ok ? parts.map(p => '−0+'[p.trit + 1]).join('') : null, number: ok ? parts.reduce((n, p) => 3 * n + p.trit, 0) : null };
}

// ---------- 2. Expected outcomes: Poisson, P(k) = e^−λ λ^k / k! ----------
function poisson(k, lambda) { let l = -lambda; for (let n = 1; n <= k; n++) l += Math.log(lambda / n); return Math.exp(l); }
function outcome(counts, k, { min = 12 } = {}) {
  if (counts.length < min) return { statement: 'Not enough data', reason: counts.length + ' of ' + min + ' earlier weeks' };
  const lambda = mean(counts), n = counts.length;
  if (!lambda) return { statement: 'Not enough data', reason: 'No earlier events' };
  const spread = sum(counts.map(c => (c - lambda) ** 2)) / (n - 1) / lambda;
  let low = 0; for (let j = 0; j <= k; j++) low += poisson(j, lambda);
  const high = 1 - low + poisson(k, lambda);
  const fits = spread <= 1 + 2 * Math.sqrt(2 / (n - 1));
  return { lambda, k, low, high, spread, fits, statement: !fits ? 'Poisson does not fit' : low < 0.025 ? 'Fewer than expected' : high < 0.025 ? 'More than expected' : 'As expected' };
}

// ---------- 3. Links between departments: each load on every department's load a week earlier ----------
function zOf(p) {   // standard normal quantile (Acklam)
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572], c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const t = (q, s) => s * (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  if (p < 0.02425) return t(Math.sqrt(-2 * Math.log(p)), 1);
  if (p > 0.97575) return t(Math.sqrt(-2 * Math.log(1 - p)), -1);
  const q = p - 0.5, r = q * q; return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}
const tCrit = (df, z) => z + (z ** 3 + z) / (4 * df) + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * df ** 2) + (3 * z ** 7 + 19 * z ** 5 + 17 * z ** 3 - 15 * z) / (384 * df ** 3);
function inverse(M) {
  const n = M.length, A = M.map((r, i) => r.concat(M.map((_, j) => +(i === j))));
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    if (Math.abs(A[p][i]) < 1e-9) return null;
    [A[i], A[p]] = [A[p], A[i]]; const v = A[i][i]; A[i] = A[i].map(x => x / v);
    for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i]; A[r] = A[r].map((x, c) => x - f * A[i][c]); }
  }
  return A.map(r => r.slice(n));
}
function ols(X, y) {
  const p = X[0].length, n = y.length, mu = X[0].map((_, j) => j ? mean(X.map(r => r[j])) : 0), Z = X.map(r => r.map((v, j) => v - mu[j]));   // centred for stability
  const I = inverse(mu.map((_, a) => mu.map((_, b) => sum(Z.map(r => r[a] * r[b]))))); if (!I || n <= p) return null;
  const xy = mu.map((_, a) => sum(Z.map((r, i) => r[a] * y[i]))), b = I.map(r => sum(r.map((v, j) => v * xy[j])));
  const e = y.map((v, i) => v - sum(Z[i].map((z, j) => z * b[j]))), s2 = sum(e.map(v => v * v)) / (n - p);
  return { b, mu, I, s2, df: n - p, n, se: b.map((_, j) => Math.sqrt(s2 * I[j][j])) };
}
const names = rows => [...new Set(rows.map(r => r.dept))];
function table(rows) { const t = new Map(); for (const r of rows) { const k = ms(r.week); if (!t.has(k)) t.set(k, {}); t.get(k)[r.dept] = r.active; } return t; }
const inTrial = (w, trials) => trials.some(q => w >= ms(q.from) && w <= ms(q.to));
function design(rows, to, depts, keep) {
  const t = table(rows), X = [], y = [], full = names(rows);
  for (const [w, a] of [...t].sort((p, q) => p[0] - q[0])) { const b = t.get(w - WEEK); if (!b || !keep(w) || a[to] === undefined || full.some(d => b[d] === undefined)) continue; X.push([1, ...depts.map(d => b[d])]); y.push(a[to]); }
  return { X, y };
}
const needed = d => Math.max(20, 5 * (d + 1));

function links(rows, trials = []) {
  const D = names(rows), tests = D.length * (D.length - 1), out = [];
  for (const to of D) {
    const { X, y } = design(rows, to, D, w => !inTrial(w, trials) && !inTrial(w - WEEK, trials)), f = y.length >= needed(D.length) ? ols(X, y) : null;
    D.forEach((from, j) => {
      if (from === to) return;
      if (!f) return out.push({ from, to, level: 0, weeks: y.length, need: needed(D.length) });
      const slope = f.b[j + 1], w = tCrit(f.df, zOf(1 - 0.025 / tests)) * f.se[j + 1], low = slope - w, high = slope + w;
      out.push({ from, to, slope, low, high, weeks: f.n, level: low > 0 || high < 0 ? 2 : 1 });
    });
  }
  return out;
}

// A planned change in one department, kept for some weeks. Did the other department move as the link predicts?
function testLink(rows, link, trial, trials = [trial]) {
  const others = names(rows).filter(d => d !== link.from);
  const P = design(rows, link.to, others, w => w < ms(trial.from) && !inTrial(w, trials)), Q = design(rows, link.to, others, w => w > ms(trial.from) && w <= ms(trial.to) + WEEK);
  const f = P.y.length >= needed(others.length) ? ols(P.X, P.y) : null;
  if (!f || Q.y.length < 4) return { ...trial, result: 'Not enough data' };
  const load = (d, keep) => mean(rows.filter(r => r.dept === d && keep(ms(r.week))).map(r => r.active));
  const moved = load(link.from, w => w >= ms(trial.from) && w <= ms(trial.to)) - load(link.from, w => w < ms(trial.from) && !inTrial(w, trials));
  const z = f.mu.map((m, j) => mean(Q.X.map(r => r[j])) - m), pred = sum(z.map((v, j) => v * f.b[j])), change = mean(Q.y) - pred;
  const lev = sum(z.map((v, a) => v * sum(z.map((u, b) => u * f.I[a][b])))), w = tCrit(f.df, zOf(0.975)) * Math.sqrt(f.s2 * (1 / Q.y.length + lev));
  const expected = Math.sign(moved) * Math.sign(link.slope), seen = change - w > 0 ? 1 : change + w < 0 ? -1 : 0;
  return { ...trial, moved, change, low: change - w, high: change + w, weeks: Q.y.length, result: seen === 0 ? 'No clear effect' : seen === expected ? 'Effect as predicted' : 'Opposite effect' };
}

// The evidence record. Regression alone stops at level 2. Level 4 needs two agreeing trials and a named person.
function certify(rows, trials = [], signatures = []) {
  return links(rows, trials).map(l => {
    const tests = l.level >= 2 ? trials.filter(t => t.dept === l.from).map(t => testLink(rows, l, t, trials)) : [];
    const yes = tests.filter(t => t.result === 'Effect as predicted').length, against = tests.some(t => t.result === 'Opposite effect' || t.result === 'No clear effect');
    const sign = signatures.find(s => s.from === l.from && s.to === l.to && s.by && s.reason);
    const level = l.level < 2 || !yes || against ? l.level : yes >= 2 && sign ? 4 : 3;
    return { ...l, tests, level, status: LEVELS[level], signedBy: level === 4 ? sign.by : null,
      next: level === 0 ? 'Keep recording weeks' : level === 1 ? 'None' : against ? 'Review: a trial did not agree' : level === 2 ? 'Run a planned trial' : level === 3 ? (yes < 2 ? 'Repeat the trial' : 'A named person reviews and signs') : 'Review each quarter' };
  });
}
// Closed loops: departments that affect each other, directly or through others.
function loops(ls) {
  const E = ls.filter(l => l.level >= 2), D = [...new Set(E.flatMap(l => [l.from, l.to]))];
  const reach = s => { const seen = new Set(), todo = [s]; while (todo.length) { const at = todo.shift(); for (const l of E) if (l.from === at && !seen.has(l.to)) { seen.add(l.to); todo.push(l.to); } } return seen; };
  const R = Object.fromEntries(D.map(d => [d, reach(d)])), done = new Set(), out = [];
  for (const d of D) if (!done.has(d) && R[d].has(d)) { const g = D.filter(x => R[d].has(x) && R[x].has(d)); g.forEach(x => done.add(x)); out.push(g); }
  return out;
}

// ---------- 4. Breakers ----------
// Closed: work flows. Limited: only agreed work enters. Open: no new ordinary work enters. 40° is the adopted coρ limit (84% of capacity).
const HEALTHY = Math.tan(40 * Math.PI / 180);
const BYPASS = ['safety', 'legal', 'emergency'];
function breaker(rows) {   // one department's weeks, oldest first
  let state = 'Closed', over = 0, well = 0; const log = [];
  rows.slice().sort((a, b) => a.week < b.week ? -1 : 1).forEach((r, n, all) => {
    if (n && ms(r.week) - ms(all[n - 1].week) !== WEEK) over = well = 0;
    const x = r.active / r.capacity; over = x > 1 ? over + 1 : 0; well = x <= HEALTHY ? well + 1 : 0;
    const was = state;
    if (over >= 2) state = 'Open'; else if (state === 'Open') state = well ? 'Limited' : 'Open'; else if (state === 'Limited') state = well >= 2 ? 'Closed' : 'Limited'; else if (x > HEALTHY) state = 'Limited';
    if (was !== state) log.push({ week: r.week, from: was, to: state });
  });
  const last = rows.at(-1);
  return { state, load: last ? last.active / last.capacity : null, log };
}
const admits = (state, kind, agreed = false) => BYPASS.includes(kind) || state === 'Closed' || (state === 'Limited' && agreed);
// A proposal becomes a setting only when an accountable person accepts it.
function setBreaker(current, to, { by, role, reason }) {
  if (!['Closed', 'Limited', 'Open'].includes(to)) throw new Error('Unknown breaker setting');
  if (!by || !reason) throw new Error('Name the person and the reason');
  if (!['manager', 'owner'].includes(role)) throw new Error('A manager or owner sets the breaker');
  if (current === 'Open' && to === 'Closed') throw new Error('Go through Limited first');
  return { state: to, by, reason };
}

// ---------- 5. Compartments: who sees what ----------
function board(rows, trials, signatures) {
  const cert = certify(rows, trials, signatures);
  const depts = names(rows).map(d => { const own = rows.filter(r => r.dept === d).sort((a, b) => a.week < b.week ? -1 : 1), last = own.at(-1);
    return { dept: d, last, breaker: breaker(own), code: code(last), outcome: outcome(own.slice(-13, -1).map(r => r.events), last.events) }; });
  return { depts, links: cert, loops: loops(cert) };
}
function view(b, viewer) {   // viewer: { role: 'organization' } or { role: 'department', dept }
  if (viewer.role === 'organization') return { ...b, depts: b.depts.map(d => ({ ...d, sees: 'all' })) };
  const links = b.links.filter(l => l.from === viewer.dept || l.to === viewer.dept), near = new Set(links.filter(l => l.level >= 2).flatMap(l => [l.from, l.to]));
  return { links, loops: b.loops.filter(g => g.includes(viewer.dept)), depts: b.depts.map(d => d.dept === viewer.dept ? { ...d, sees: 'all' } : near.has(d.dept) ? { dept: d.dept, sees: 'interface', breaker: { state: d.breaker.state } } : { dept: d.dept, sees: 'name' }) };
}
// Lines for the State of affairs report. Wording follows the evidence level, never more.
function reportLines(b, asOf) {
  const word = { 2: 'comes before', 3: 'has one or more agreeing trials for its effect on', 4: 'has an established effect on' }, path = ['Weekly record', 'Department links', 'Organization report'];
  const lines = b.links.filter(l => l.level >= 2).map(l => ({ section: 'Linkage', text: `${l.from} load ${word[l.level]} ${l.to} load. ${l.status}. Next: ${l.next.charAt(0).toLowerCase() + l.next.slice(1)}.`, path, asOf, derived: true }));
  const off = b.depts.filter(d => d.breaker.state !== 'Closed').map(d => `${d.dept} ${d.breaker.state.toLowerCase()}`);
  lines.push({ section: 'Breakers', text: off.length ? `Proposed: ${off.join(', ')}. A manager decides.` : 'All departments are closed, so work flows normally.', path: ['Weekly record', 'Breaker rules', 'Organization report'], asOf, derived: true });
  return lines;
}
return { reportLines, LEVELS, PAIRS, CUT, HEALTHY, BYPASS, opposite, code, poisson, outcome, zOf, tCrit, ols, links, testLink, certify, loops, breaker, admits, setBreaker, board, view, needed };
});
```

### `tests/linkage-core.test.cjs`

```js
const t=require('node:test'),A=require('node:assert/strict'),L=require('../linkage-core.js');
const wk=n=>new Date(Date.parse('2026-01-05T00:00:00Z')+n*6048e5).toISOString().slice(0,10),near=(a,b,d=1e-9)=>A.ok(Math.abs(a-b)<d,a+' vs '+b);
const gen=seed=>{let s=seed;const r=()=>{s=(s*1664525+1013904223)%4294967296;return s/4294967296};return()=>(r()+r()+r()+r()-2)*1.7};
const world=(seed,n,f)=>{const g=gen(seed),out=[];let P={A:50,B:50,C:50};for(let w=0;w<n;w++){const X=f(P,g,w);for(const d in X)out.push({dept:d,week:wk(w),active:X[d],capacity:100});P=X}return out};
const noise=(P,g)=>({A:50+g()*8,B:50+g()*8,C:50+g()*8}),driven=cut=>(P,g,w)=>({A:50+g()*8-(cut(w)?25:0),B:10+.8*P.A+g()*4,C:50+g()*8});
t('balance and lean are perpendicular parts of one',()=>{for(const[a,b]of[[1,1],[3,1],[2,7],[0,5]]){const o=L.opposite(a,b);near(o.balance**2+o.lean**2,1);if(a&&b){const d=Math.log(a/b);near(o.balance,1/Math.cosh(d));near(o.lean,Math.tanh(d))}}});
t('cut sits at twice the other side',()=>{A.equal(L.opposite(2,1).trit,0);A.equal(L.opposite(2.01,1).trit,1);A.equal(L.opposite(1,2.01).trit,-1);A.equal(L.opposite(0,0).ok,false)});
t('Poisson adds to one and uses k!',()=>{let s=0;for(let k=0;k<60;k++)s+=L.poisson(k,7);near(s,1,1e-12);near(L.poisson(3,2),Math.exp(-2)*8/6)});
t('uneven counts are not judged as Poisson',()=>A.equal(L.outcome([0,20,0,20,0,20,0,20,0,20,0,20],9).statement,'Poisson does not fit'));
t('finds a real link and its direction only',()=>{const l=L.links(world(5,50,driven(()=>false)));A.deepEqual(l.filter(q=>q.level>=2).map(q=>q.from+q.to),['AB'])});
t('noise rarely gives a link',()=>{let bad=0;for(let s=1;s<=300;s++)if(L.links(world(s*7919,50,noise)).some(q=>q.level>=2))bad++;console.log('false links in '+bad+' of 300 noise runs');A.ok(bad<=27)});
t('a hidden shared cause can look like a link, and a trial exposes it',()=>{const h=trial=>{const g=gen(99);let H=0,out=[];for(let w=0;w<70;w++){const K=g()*12;out.push({dept:'A',week:wk(w),active:60+K+g()*2-(trial(w)?25:0),capacity:100},{dept:'B',week:wk(w),active:50+H+g()*2,capacity:100});H=K}return out};
  const tr={dept:'A',name:'cut A',from:wk(50),to:wk(57)},rows=h(w=>w>=50&&w<=57),c=L.certify(rows,[tr]).find(l=>l.from==='A'&&l.to==='B');A.equal(L.links(rows,[tr]).find(l=>l.from==='A'&&l.to==='B').level,2);A.notEqual(c.tests[0].result,'Effect as predicted');A.equal(c.level,2);A.match(c.next,/did not agree/)});
t('established needs two agreeing trials and a named person',()=>{const cut=w=>(w>=40&&w<=46)||(w>=70&&w<=76),T=[{dept:'A',from:wk(40),to:wk(46)},{dept:'A',from:wk(70),to:wk(76)}],rows=world(11,80,driven(cut)),S=[{from:'A',to:'B',by:'Named manager',reason:'Two trials agree'}],f=(tr,s)=>L.certify(rows,tr,s).find(l=>l.from==='A'&&l.to==='B').level;A.equal(f([],S),2);A.equal(f(T,[]),3);A.equal(f(T,S),4)});
t('closed loops are found',()=>{const e=(from,to)=>({from,to,level:2});A.deepEqual(L.loops([e('A','B'),e('B','C'),e('C','A'),e('C','D')]),[['A','B','C']]);A.deepEqual(L.loops([e('A','B')]),[])});
const load=a=>a.map((x,n)=>({dept:'A',week:wk(n),active:x,capacity:100}));
t('breaker trips after two weeks over capacity and resets in steps',()=>{const s=a=>L.breaker(load(a)).state;A.equal(s([70]),'Closed');A.equal(s([110]),'Limited');A.equal(s([110,110]),'Open');A.equal(s([110,110,90]),'Open');A.equal(s([110,110,70]),'Limited');A.equal(s([110,110,70,70]),'Closed')});
t('safety work always passes',()=>{A.ok(L.admits('Open','safety'));A.ok(!L.admits('Open','ordinary',true));A.ok(!L.admits('Limited','ordinary'));A.ok(L.admits('Limited','ordinary',true))});
t('only a named manager sets a breaker, one step at a time',()=>{A.throws(()=>L.setBreaker('Closed','Open',{by:'x',role:'operator',reason:'r'}));A.throws(()=>L.setBreaker('Open','Closed',{by:'x',role:'owner',reason:'r'}),/Limited first/);A.equal(L.setBreaker('Open','Limited',{by:'x',role:'owner',reason:'r'}).state,'Limited')});
t('a department sees neighbours only through the interface',()=>{const rows=world(5,50,driven(()=>false)).map(r=>({...r,arrived:5,completed:5,routine:3,fresh:3,queued:3,planned:5,events:4})),v=L.view(L.board(rows,[],[]),{role:'department',dept:'B'}),d=Object.fromEntries(v.depts.map(q=>[q.dept,q]));A.equal(d.B.sees,'all');A.deepEqual(Object.keys(d.A).sort(),['breaker','dept','sees']);A.equal(d.A.breaker.load,undefined);A.equal(d.C.sees,'name');A.ok(v.links.every(l=>l.from==='B'||l.to==='B'))});
t('report lines say no more than the evidence',()=>{const b={links:[{from:'A',to:'B',level:2,status:'Linked in time',next:'Run a planned trial'},{from:'B',to:'A',level:1}],depts:[{dept:'A',breaker:{state:'Open'}},{dept:'B',breaker:{state:'Closed'}}]},l=L.reportLines(b,wk(1));A.equal(l.length,2);A.doesNotMatch(l[0].text,/cause|effect/);A.match(l[1].text,/A open/);A.ok(l.every(q=>q.derived))});
```
