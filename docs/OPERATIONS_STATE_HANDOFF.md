> Status 02/01/2027: Stage A built on branch `claude/operations-state` (see "Built in Stage A" at the end). This is the owner's handoff, kept as received.

# Operations state and regression report: Claude Code handoff

02/01/2027 · Owner: Kenneth Musinguzi Katahoire · Repository: `katahoirekenneth-afk/worksurface-platform`

## 1. Task

Add three things. The first two go in the worksurface, and the third goes in both the worksurface and the employee portal:

1. **Operations state:** the 24-state report for task groups, projects, file folders, teams and the organization.
2. **Regression report:** a generated report on how work responds to what people set, available wherever those scopes appear.
3. **Organization state report:** the whole organization, with a source point and input path on every line, shown in the live feed of both apps (section 10). Together with the analysis and the news it forms the weekly **State of affairs report** (section 11).

Read `CLAUDE.md` first and follow its rules. Work on a branch, run all tests and show the owner the result before merging to `main`. Use `worksurface-axis-states-sdd.md` for the later request and approval stage. This file replaces that document wherever they differ.

Working prototype, private to the owner: "State of affairs report" on claude.ai. Use it for behaviour. Use the worksurface's own themes for appearance.

## 2. Decisions made

| Name | Where | Meaning |
|---|---|---|
| **Value chain** | The existing Switchboard inequality chains | i cost, Σ earned value, j throughput per day, k spare days |
| **Operations state** | The console and this report | iθ arrivals, ∑ queue, jσ work in progress, kλ held work |

- In the Switchboard, kλ is written as k.
- The two are not the same measurement. A high Value chain k means more spare days. A high Operations state kλ means more work is held. Never copy one into the other.
- x is the independent variable, y is the dependent variable and z is the moment.

## 3. What the regression answers

| Axis | Choice | Field |
|---|---|---|
| x, independent | Input or Limit | `arrived` or `held` |
| y, dependent | Buffer or Load | `queued` or `active` |
| z, moment | Before, During or After | y one week earlier, the same week, or one week later |

"Before" is a check. If y was already different before x changed, x is a weak explanation.

Use hours for the regression, not the four state readings. The kλ reading is held hours divided by all open hours, so load is already inside it. Regressing load on that reading would produce a link from the arithmetic alone.

### Statements

| Statement | Rule |
|---|---|
| Not enough data | Fewer than 12 matched weeks, or a measure that never changed |
| No clear link | The range includes zero, or the line predicts no better than the average |
| Possible link | The range excludes zero, but misses in neighbouring weeks are alike |
| Clear link | The range excludes zero, the line predicts better than the average, and misses show no such pattern |

- The range covers four links read together (Bonferroni). One scope's four results share a 5% error rate. Across many scopes, some false links are still expected.
- Twelve weeks is a planning choice, not a standard.
- Always show: "A link shows that two measures move together. It does not prove that one causes the other."

### Review of an action

Fit load on the previous week's arrivals, using only the weeks before the action. Compare later weeks with that line. Leave out the week of the action. At least 12 weeks before and 4 after are needed. The result is Lower than expected, Higher than expected, No clear change or Not enough data.

## 4. Weekly snapshot

The regression needs history that the worksurface does not appear to keep yet, so start with this step. Save one record for each scope at the close of each work week.

| Field | Source |
|---|---|
| scope, type | `task group`, `project`, `file folder` or `team`. Organization is calculated |
| week | Monday of the week, YYYY-MM-DD, from the shared Kampala clock |
| arrived | Hours of tasks that arrived in the week, flow |
| queued | `leftHours` of Not started tasks with nothing missing |
| active | `leftHours` of In progress tasks |
| held | `leftHours` of Blocked tasks, or tasks with a missing item |
| capacity | Working hours from `workCalendar` × people |
| queueAllowed | Start equal to capacity |

- Count each open task once in queued, active or held.
- If any task in the scope has no hours, save the snapshot as incomplete and leave it out of the regression. Do not use zero.
- Never fill a missed week, and never rebuild past weeks from today's task status.
- Keep sample tasks out of real snapshots.
- Snapshots are append-only. A correction is a new record with a reason.
- "After" results need 13 consecutive weeks at the earliest, because they pair each week with the next.

## 5. Build steps

1. Add `axis-core.js`, `regression-core.js` and both test files. Load the two cores in `index.html` after `framework-contract.js`, axis first. Step 3 of section 10 adds `org-report-core.js`.
2. Register `axis_input`, `axis_buffer`, `axis_load` and `axis_limit` in `framework-contract.js`. Bare i, j and λ are not allowed in stored records.
3. In the Switchboard, title the existing chain card "Value chain". Keep its formulas.
4. Add the weekly snapshot to the artifact database as `axis_weeks`, and to the v2 server as an append-only, organization-scoped table with an `audit()` entry.
5. Add an "Operations state" card to the Switchboard: scope picker, current state, alarm and weekly states.
6. Add the regression report to Measure: x, y and z pickers, chart, statement, all-scopes table, action review and "Copy report".
7. Add one line with a link to the full report in the project, team, Calendar report card and Library folder views.
8. Add the weekly report to the in-app notifications through `autoSay`, once per scope and week, only when a statement changes.
9. Update the file list in `CLAUDE.md`, the change log in `docs/BASE44_v2_additions.md`, and the Claude artifact. Then sync the employee portal as `CLAUDE.md` describes.

`CLAUDE.md` says value formulas live in `calc-core.js`. These two files follow the pattern of `dynamics-core.js`: separate, pure analysis modules. Ask the owner if that should change.

## 6. Rules

- No report on a named person. The module refuses the type `individual`.
- A single task has no regression. Show its group, project or team.
- A single file has no state. A folder can have one, in hours of review work.
- Results are diagnostic. They never change a task, payment, permission or approval.
- Label the output `USER FRAMEWORK — PROVISIONAL`. The regression method itself is standard statistics.

## 7. Calibrate before use

- **Crisis alarm:** the rule jσ > ∑ + kλ was on in most weeks of the simulated sample. Load is divided by capacity, while the limit is divided by open hours, so an ordinary busy team can trigger it. Compare it with what team leads call a crisis before sending any alert.
- **Allowed queue hours:** agree a figure for each team.

## 8. Acceptance checks

- All tests in section 12 and the repository's existing tests pass.
- Slope, R², leave-one-out gain and prediction range were checked against SciPy on one sample series. Repeat this for any change to the formulas.
- Eleven matched weeks give "Not enough data".
- A missing week reduces the matched weeks and is never filled.
- Value chain results are identical before and after the change.
- There are no page errors or sideways scrolling at 400 px and 1280 px, in all themes.

## 9. What the two apps hold today

Read on 02/01/2027 from `worksurface-platform` and `company-website-rholambdapsi`.

| Finding | Where | Effect on this report |
|---|---|---|
| Operations headlines recalculate every minute from tasks, calculators, tenders and the bulletin | Worksurface, `renderEcoLive` | This is the place to show the report |
| The workbench inside the portal keeps its own records in the browser | Portal, `docs/OPERATIONS_COMMAND.md` | Its tasks and the portal's Firestore tasks are two separate sets |
| Live tasks carry a department but no organization ID | Portal, `firestoreWorksurface.ts` | Two organizations cannot be separated |
| A staff member sees only tasks they take part in, and the page asks for at most 200 | Portal, `OperationsCommandNode.tsx` and `firestore.rules` | A report built in one person's browser can be partial |
| Gate events record minutes worked. Tasks have no estimate of hours left | Portal, `tasks/{id}/events` | Queue and load hours cannot be worked out yet |
| The bulletin is issued monthly, and both apps use the same file | `economy/feed.json` | Use it as context. One issue cannot support a regression |
| Any verified user can read published announcements | Portal, `announcements` | Do not post organization reports there |

## 10. Organization report: source point and input path

**Path:** tasks and hours → weekly record → team totals → state and regression → organization report → live feed in both apps. The economic bulletin joins at the report.

### Rules

- **One source.** Make the portal's organization-scoped Firestore tasks the source for real organizations. Workbench browser tasks stay personal drafts until they are saved there. Never add both sets together. Confirm this choice with the owner before building.
- **Every line is traced.** It shows the system, the record, how many records, the date and the path.
- **Teams only in the total.** Projects, groups and folders overlap with teams, so they are not added.
- **Complete weeks only.** If a team has no record, that week is left out and the Coverage line says so.
- **Honest freshness.** The feed refreshes every minute, but the state changes when a week closes. Show "Current" or "Late by n weeks" beside it.
- **No loops.** Feed items from this report carry `derived: true`. `acceptInput` removes them before anything is read as data.
- **Outside conditions stay separate.** They never enter the work regression.

### Steps

1. Add `orgId` to portal tasks and update the rules, tests and existing tasks. Do not guess the organization of an old task; list those tasks for the owner.
2. Add `hoursEstimate` and hours left to portal tasks. Leave them empty when unknown.
3. Add `org-report-core.js` and its tests to the worksurface. Add it, `axis-core.js` and `regression-core.js` to the file list in the portal's `scripts/sync-worksurface.mjs`, then run the sync.
4. Write the weekly record on the server, not in a browser: `organizations/{orgId}/axis_weeks/{type_scope_week}`. Members cannot edit it.
5. Save each report to `organizations/{orgId}/ops_reports/{week}`. Managers and owners can read the full report. Decide with the owner whether team leaders see the organization lines.
6. Portal: show the report at the top of the Administration and Executive views in Operations command.
7. Worksurface: add `feedItems` to Operations headlines under "Organization". When the worksurface runs outside the portal, show its own tasks' report and name that source.
8. Deploying Firestore rules is the owner's step, as in `docs/OPERATIONS_COMMAND.md`.

### Checks

- A user of one organization cannot read another organization's weekly records or reports.
- The same week gives the same headline in both apps.
- Removing one team's record changes the report to the previous complete week and marks it late.
- A report item fed back as input is ignored.
- No line names a person.

## 11. State of affairs report

One edition for each organization and week. `affairs()` in `org-report-core.js` builds it.

| Part | Content | Source |
|---|---|---|
| State | State, change, teams, one option to review | Weekly records |
| Analysis | Weeks in this state, alarm count, and next week's load range for teams with a link | Regression |
| News | Stories, lead and next steps for the organization's line of work | `economy/feed.json` |
| Dates to watch | The bulletin's calendar | `economy/feed.json` |
| Regression | Full detail for any team or project | Weekly records |

### How it runs

1. When a week closes, the server writes the weekly records and then the edition. Save it with its bulletin issue number, so an old edition can be read as it was.
2. Saved editions are never rewritten. A correction is a new version with a reason.
3. Between editions, Operations headlines keep refreshing from live tasks. The feed shows the edition's State, Change and Regression lines with their week.
4. Send one in-app notice per edition through `autoSay`.
5. Choose the line of work from the organization's ISIC sector with the existing `ECO_ISIC` map. Let the reader change it.
6. A manager can add a signed comment. Keep it apart from the generated text.

### Rules

- News explains outside conditions. It is not evidence about the organization's own work. Always show: "News and work are shown side by side. No link between them has been tested."
- To test such a link later, collect at least 12 monthly issues of the same figure and compare them with monthly work totals. Agree the figure first, and do not search many figures for a match.
- A language model may reword the analysis, but may not add a figure, cause or source.
- Every story keeps its source link. Show the issue date, and mark the bulletin late when a monthly issue is missed.
- Without a bulletin, the state, analysis and regression still appear.

## 12. Files

### `axis-core.js`

```js
// Axis states for the worksurface: report, request and review. Pure functions, no storage and no page access.
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WorksurfaceAxis=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
// Platform axis engine. Axes: i = iθ input, S = ∑ buffer, j = jσ load, k = kλ limit. All are shares of capacity, 0 to 1.
const AX = ['i', 'S', 'j', 'k'];
const SYM = { i: 'iθ', S: '∑', j: 'jσ', k: 'kλ' };
// id, order, name, meaning, source (screen = given list, aug = Aug 2026 notes, new = proposed)
const STATES = [
  [1, 'iSjk', 'Expansion', 'Production dominant', 'screen'],
  [2, 'ijSk', 'Bypass', 'Oscillation-payload direct', 'screen'],
  [3, 'ikSj', 'Regulated', 'Frequency-limited regulated', 'screen'],
  [4, 'ikjS', 'Stall', 'Constrained oscillation stalled', 'screen'],
  [5, 'Sijk', 'Drain', 'Buffer-led expansion', 'screen'],
  [6, 'Sjik', 'Draw-down', 'Payload depletion', 'screen'],
  [7, 'Sjki', 'Maintenance', 'Constrained depletion', 'screen'],
  [8, 'jkSi', 'Capacity limit', 'Dense constraint', 'screen'],
  [9, 'jkiS', 'Tight capacity', 'Payload-constrained tight', 'screen'],
  [10, 'jSki', 'Crisis', 'Payload excess', 'screen'],
  [11, 'kjSi', 'Idle/shutdown', 'Constraint dominant idle', 'screen'],
  [12, 'kSji', 'Standby', 'Constraint starved standby', 'screen'],
  [13, 'iSkj', 'High generation', 'Input and stock high, little work moving', 'aug'],
  [14, 'ijkS', 'Lean run', 'Input feeds work directly, no reserve', 'new'],
  [15, 'Sikj', 'Stockpile', 'Stock builds faster than work starts', 'new'],
  [16, 'Skij', 'Held stock', 'Full buffer behind a tight limit', 'new'],
  [17, 'Skji', 'Frozen stock', 'Full buffer, input nearly stopped', 'new'],
  [18, 'jiSk', 'Surge', 'Load and input both high, limit loose', 'new'],
  [19, 'jikS', 'Overrun', 'Load and input high, no reserve', 'new'],
  [20, 'jSik', 'Density priority', 'Load leads, stock behind it', 'aug'],
  [21, 'kijS', 'Gated intake', 'Input arriving at a closed gate', 'new'],
  [22, 'kiSj', 'Gated queue', 'Limit holds, queue forming', 'new'],
  [23, 'kjiS', 'Choked load', 'Limit holds work, no reserve', 'new'],
  [24, 'kSij', 'Locked reserve', 'Stock available but locked', 'new']
].map(([id, order, name, meaning, source]) => ({ id, order, name, meaning, source }));
const BY = Object.fromEntries(STATES.map(s => [s.order, s]));

// Key 'AB' means A is just above B now and the action puts B above A.
// how: down = scale A down, up = scale B up, move = pass load between buffer and work (total kept)
const ACTIONS = {
  iS: ['Ease input', 'i', 'down', 'Slow new intake so stock catches up'],
  Si: ['Push input', 'i', 'up', 'Bring in more orders or material'],
  ij: ['Start work', 'j', 'up', 'Put more people or machines on jobs'],
  ji: ['Finish work', 'j', 'down', 'Complete open jobs before new intake'],
  ik: ['Tighten limit', 'k', 'up', 'Set a stricter cap on spend, time or risk'],
  ki: ['Relax limit', 'k', 'down', 'Loosen the cap on spend, time or risk'],
  Sj: ['Release stock', 'S', 'move', 'Pass waiting jobs from the queue into work'],
  jS: ['Defer work', 'j', 'move', 'Return jobs in progress to the queue'],
  Sk: ['Draw down', 'S', 'down', 'Ship or use up waiting stock'],
  kS: ['Build reserve', 'S', 'up', 'Add stock, cash or standby time'],
  jk: ['Delegate load', 'j', 'down', 'Hand work to another team'],
  kj: ['Relax limit', 'k', 'down', 'Loosen the cap on spend, time or risk']
};
const needsApproval = key => key === 'ki' || key === 'kj';

const detect = v => AX.slice().sort((a, b) => v[b] - v[a] || AX.indexOf(a) - AX.indexOf(b)).join('');
const overflow = v => v.j > v.S + v.k; // crisis alarm, checked apart from the ordering
// Sample loads for a clicked state. Crisis gets loads that really do overflow.
const seed = order => order === 'jSki' ? { j: 0.95, S: 0.4, k: 0.3, i: 0.1 } : Object.fromEntries([...order].map((a, n) => [a, [0.8, 0.6, 0.4, 0.2][n]]));
const swap = (o, n) => o.slice(0, n) + o[n + 1] + o[n] + o.slice(n + 2);

// Ties have no ordering to cross, so open a small gap first.
function separate(v) {
  const o = detect(v), r = { ...v };
  r[o[3]] = Math.max(r[o[3]], 0.01);
  for (let n = 2; n >= 0; n--) r[o[n]] = Math.max(r[o[n]], r[o[n + 1]] + 0.004);
  const top = r[o[0]];
  if (top > 0.98) for (const a of AX) r[a] *= 0.98 / top;
  return r;
}

// The three one-step actions open to a reading.
function actions(raw) {
  const v = separate(raw), o = detect(v);
  return [0, 1, 2].map(n => {
    const a = o[n], b = o[n + 1], key = a + b, [name, axis, how, text] = ACTIONS[key];
    const to = { ...v };
    if (how === 'down') to[a] = (v[b] + (n < 2 ? v[o[n + 2]] : 0)) / 2;
    if (how === 'up') to[b] = (v[a] + (n > 0 ? v[o[n - 1]] : 1)) / 2;
    if (how === 'move') { to[a] = v[b]; to[b] = v[a]; }
    return { key, name, text, axis, how, from: o, next: swap(o, n), scalar: to[axis] / v[axis], before: v, after: to, approval: needsApproval(key) };
  });
}

// Emergency action while the alarm is on: cut load to 90% of buffer plus limit.
function dump(v) {
  const to = { ...v, j: 0.9 * (v.S + v.k) };
  return { key: 'dump', name: 'Emergency offload', text: 'Cut load to 90% of buffer plus limit', axis: 'j', how: 'down', from: detect(v), next: detect(to), scalar: to.j / v.j, before: v, after: to, approval: true };
}

// Shortest route between two orderings, with the fewest approvals among equal routes.
function route(from, to) {
  const best = { [from]: 0 }, prev = {}, open = new Set([from]);
  while (open.size) {
    const o = [...open].sort((a, b) => best[a] - best[b])[0];
    open.delete(o);
    if (o === to) break;
    for (let n = 0; n < 3; n++) {
      const x = swap(o, n), c = best[o] + 1 + (needsApproval(o[n] + o[n + 1]) ? 0.01 : 0);
      if (!(x in best) || c < best[x]) { best[x] = c; prev[x] = [o, o[n] + o[n + 1]]; open.add(x); }
    }
  }
  const path = [];
  for (let o = to; o !== from; o = prev[o][0]) path.unshift({ from: prev[o][0], key: prev[o][1], to: o });
  return path;
}

// ---------- Worksurface adapter ----------
const KEYS = { i: 'axis_input', S: 'axis_buffer', j: 'axis_load', k: 'axis_limit' };
const good = x => typeof x === 'number' && Number.isFinite(x) && x >= 0;

// Hours in, readings out. m = { arrived, queued, active, held, capacity, queueAllowed } in working hours for one period.
function readings(m) {
  const need = ['arrived', 'queued', 'active', 'held', 'capacity', 'queueAllowed'];
  const missing = need.filter(k => !good(m[k]) || ((k === 'capacity' || k === 'queueAllowed') && m[k] === 0));
  const open = m.queued + m.active + m.held;
  if (missing.length) return { ok: false, missing };
  if (open + m.arrived === 0) return { ok: false, missing: ['no open work'] };
  return { ok: true, missing: [], v: { i: m.arrived / m.capacity, S: m.queued / m.queueAllowed, j: m.active / m.capacity, k: open ? m.held / open : 0 } };
}

const hoursOf = (m, axis) => ({ i: m.arrived, S: m.queued, j: m.active, k: m.held })[axis];

// REPORT: what state is this scope in, and what could be done next?
function report(target, m, at) {
  const r = readings(m);
  if (!r.ok) return { target, at, status: 'Not enough data', missing: r.missing };
  const state = BY[detect(r.v)], alarm = overflow(r.v);
  const options = (alarm ? [dump(r.v)] : []).concat(actions(r.v)).map(a => ({
    action: a.key, name: a.name, text: a.text, axis: KEYS[a.axis], scalar: a.scalar, approval: a.approval, to: a.next,
    hours: Math.abs(a.scalar - 1) * hoursOf(m, a.axis)
  }));
  return { target, at, status: 'Read', measured: { ...m }, readings: Object.fromEntries(AX.map(a => [KEYS[a], r.v[a]])), order: state.order, state: state.name, alarm, options };
}

// REQUEST: turn one option into something a person can accept or decline. It changes no work.
function request(rep, actionKey, { id, from, to, reason, at, due }) {
  if (rep.status !== 'Read') throw new Error('No request without a complete report');
  const o = rep.options.find(x => x.action === actionKey);
  if (!o) throw new Error('Action is not open from this state');
  if (![id, from, to, reason].every(x => typeof x === 'string' && x.trim())) throw new Error('A request needs an id, sender, receiver and reason');
  return { id, target: rep.target, action: o.action, name: o.name, axis: o.axis, scalar: o.scalar, hours: o.hours, fromState: rep.order, toState: o.to,
    approval: o.approval, from, to, reason, readAt: rep.at, at, due: due || null, status: 'proposed' };
}

const NEXT = { proposed: ['accepted', 'declined'], accepted: ['started', 'declined'], started: ['done'], done: ['reviewed'], declined: [], reviewed: [] };
function advance(q, status, { by, role, currentOrder } = {}) {
  if (!(NEXT[q.status] || []).includes(status)) throw new Error('Cannot go from ' + q.status + ' to ' + status);
  if (!by) throw new Error('Name the person making this change');
  if (status === 'accepted') {
    if (currentOrder !== q.fromState) throw new Error('The state has changed since this request. Make a new report');
    if (q.approval && role !== 'owner') throw new Error('An owner must approve this action');
    if (q.approval && by === q.from) throw new Error('Someone other than the sender must approve this action');
  }
  return { ...q, status, [status + 'By']: by };
}

// REVIEW: compare the state before, the state predicted and the state measured afterwards.
function review(q, after) {
  if (q.status !== 'done') throw new Error('Review after the action is done');
  if (after.status !== 'Read') return { request: q.id, result: 'Not enough data', before: q.fromState, predicted: q.toState, after: null };
  const d = o => route(o, q.toState).length, a = d(q.fromState), b = d(after.order);
  const result = b === 0 ? 'Reached' : b < a ? 'Closer' : after.order === q.fromState ? 'No change' : 'Different result';
  return { request: q.id, result, before: q.fromState, predicted: q.toState, after: after.order, alarm: after.alarm };
}
return { AX, SYM, KEYS, STATES, BY, ACTIONS, detect, overflow, seed, actions, dump, route, readings, report, request, advance, review };
});
```

### `regression-core.js`

```js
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
```

### `org-report-core.js`

```js
// Organization operations state report: every line carries its source point, input path and date. Pure functions.
(function(root,factory){const n=typeof module==='object'&&module.exports,api=factory(n?require('./axis-core.js'):root.WorksurfaceAxis,n?require('./regression-core.js'):root.WorksurfaceRegression);if(n)module.exports=api;else root.WorksurfaceOrgReport=api})(typeof globalThis!=='undefined'?globalThis:this,function(AXIS,REG){
'use strict';
const WEEK = 7 * 86400000, EAT = 3 * 3600000;
const ms = d => Date.parse(d + 'T00:00:00Z'), day = d => d.split('-').reverse().join('/');
const h = v => Math.round(v) + ' h', iso = t => new Date(t).toISOString().slice(0, 10);
// Monday of the latest week that has fully ended, in Kampala time.
function lastClosedWeek(now) {
  const t = ms(iso(now + EAT)), back = (new Date(t).getUTCDay() + 6) % 7;
  return iso(t - back * 86400000 - WEEK);
}
const weeksLate = (week, now) => Math.max(0, Math.round((ms(lastClosedWeek(now)) - ms(week)) / WEEK));
const STEPS = { tasks: 'Tasks and hours', week: 'Weekly record', total: 'Team totals', state: 'State', fit: 'Regression', bulletin: 'Economic bulletin', report: 'Organization report' };

// rows: weekly records. source: where they came from { system, record, sample }. feed: bulletin { issue, date, gauges, sources }.
function build({ rows, name, source, feed = null, now }) {
  const teamRows = rows.filter(r => r.type === 'team'), teams = [...new Set(teamRows.map(r => r.scope))].sort();
  const org = REG.total(rows, name).sort((a, b) => a.week < b.week ? -1 : 1), weeks = [...new Set(teamRows.map(r => r.week))].sort();
  const lines = [], add = (section, text, path, asOf, count, src = source) => lines.push({ id: [name, asOf, section, lines.length].join('|'), section, text, source: { system: src.system, record: src.record, records: count, url: src.url || null }, path: path.map(p => STEPS[p]), asOf });
  const base = { name, now, derived: true, origin: 'operations-state', sample: !!source.sample, lines };
  if (!org.length) return { ...base, status: 'Not enough data', headline: name + ': not enough data', reason: 'No week has a record from every team', week: null };
  const last = org.at(-1), prev = org.find(r => ms(r.week) === ms(last.week) - WEEK), late = weeksLate(last.week, now);
  const read = AXIS.report({ type: 'organization', id: name }, last, last.week), T = ['tasks', 'week', 'total'];
  const now1 = teamRows.filter(r => r.week === last.week), was = s => teamRows.find(r => r.scope === s && ms(r.week) === ms(last.week) - WEEK);
  if (read.status !== 'Read') return { ...base, status: 'Not enough data', headline: name + ': not enough data', reason: read.missing.join(', '), week: last.week };
  const id = AXIS.BY[read.order].id;

  add('State', `#${id} ${read.state}. Load ${h(last.active)}, buffer ${h(last.queued)}, input ${h(last.arrived)} and held work ${h(last.held)}, against ${h(last.capacity)} of capacity. Crisis alarm ${read.alarm ? 'on' : 'off'}.`, [...T, 'state', 'report'], last.week, now1.length);
  if (prev) {
    const d = last.active - prev.active, moves = now1.map(r => ({ s: r.scope, d: r.active - was(r.scope).active })).filter(m => m.d && Math.sign(m.d) === Math.sign(d)).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
    add('Change', d === 0 ? 'Load is the same as the week before.' : `Load ${d > 0 ? 'rose' : 'fell'} ${h(Math.abs(d))} in a week. ${moves[0].s} moved most, ${moves[0].d > 0 ? 'up' : 'down'} ${h(Math.abs(moves[0].d))}.`, [...T, 'report'], last.week, now1.length * 2);
  }
  add('Teams', now1.slice().sort((a, b) => b.active / b.capacity - a.active / a.capacity).map(r => { const s = REG.states([r])[0]; return `${r.scope} ${s.state ? '#' + s.state.id + ' ' + s.state.name : 'no state'} (${Math.round(100 * r.active / r.capacity)}% of capacity in progress)`; }).join('; ') + '.', ['tasks', 'week', 'state', 'report'], last.week, now1.length);

  const sys = REG.system(teamRows.concat(org), 'after'), me = sys.find(s => s.type === 'organization'), f = me.fits.find(q => q.x === 'arrived' && q.y === 'active');
  const linked = sys.filter(s => s.type === 'team' && /Clear|Possible/.test(s.fits.find(q => q.x === 'arrived' && q.y === 'active').statement)).map(s => s.scope);
  add('Regression', (f.statement === 'Not enough data' ? `Not enough data for the organization: ${f.reason}.` : f.statement === 'No clear link' ? 'Across the organization, arrivals do not clearly explain next week\'s load.' : `${f.statement} across the organization: each extra hour that arrives goes with ${Math.abs(f.slope).toFixed(2)} h ${f.slope < 0 ? 'less' : 'more'} load a week later.`) + (linked.length ? ` Teams with a link: ${linked.join(', ')}.` : ' No team shows a link yet.'), [...T, 'fit', 'report'], last.week, teamRows.length);

  const o = read.options.find(q => !q.approval) || read.options[0];
  add('Option to review', `${o.name}: ${o.text.charAt(0).toLowerCase() + o.text.slice(1)}, about ${h(o.hours)}. A lead decides.`, [...T, 'state', 'report'], last.week, now1.length);

  // Outside conditions are context. They are never mixed into the work regression.
  if (feed) for (const g of feed.gauges) {
    const s = feed.sources[g.src[0]];
    const out = g.side === 'max' ? g.measured > g.allowed : g.measured < g.allowed;
    add('Outside conditions', `${g.name}: ${(out ? g.not : g.ok).toLowerCase()}. ${g.measured.toLocaleString('en-GB')}${g.unit === '%' ? '%' : ''} against ${g.allowed.toLocaleString('en-GB')}${g.unit === '%' ? '%' : ' ' + g.unit} (${g.against}).`, ['bulletin', 'report'], feed.date.split('/').reverse().join('-'), 1, { system: 'Economic bulletin, issue ' + feed.issue, record: s ? s[0] : g.src[0], url: s ? s[1] : null });
  }
  const dropped = weeks.length - org.length;
  add('Coverage', `${now1.length} of ${teams.length} teams reported for the week of ${day(last.week)}. ${dropped ? `${dropped} of ${weeks.length} weeks left out because a team was missing.` : `All ${weeks.length} weeks are complete.`}`, ['week', 'total', 'report'], last.week, teamRows.length);
  return { ...base, status: late ? `Late by ${late} ${late === 1 ? 'week' : 'weeks'}` : 'Current', headline: `${name}: #${id} ${read.state}`, week: last.week, order: read.order, alarm: read.alarm };
}

// STATE OF AFFAIRS: the organization report, an analysis of it, and the news for one line of work, as one weekly edition.
function affairs({ report, rows, feed, reader }) {
  const analysis = [], add = (title, text, path) => analysis.push({ title, text, path: path.map(p => STEPS[p] || p), asOf: report.week });
  if (report.week && report.lines.length) {
    const teamRows = rows.filter(r => r.type === 'team'), org = REG.states(REG.total(rows, report.name)).filter(s => s.state);
    let run = 0; while (run < org.length && org[org.length - 1 - run].state.order === report.order) run++;
    const recent = org.slice(-4), on = recent.filter(s => s.alarm).length;
    add('How long', `${run === 1 ? 'The state is new in this record.' : `The organization has been in this state for ${run} recorded weeks in a row.`} The crisis alarm was on in ${on} of the last ${recent.length}.`, ['week', 'total', 'state']);
    for (const s of REG.system(teamRows, 'after')) {
      const f = s.fits.find(q => q.x === 'arrived' && q.y === 'active'), now = teamRows.find(r => r.scope === s.scope && r.week === report.week);
      if (!now || !/Clear|Possible/.test(f.statement)) continue;
      const e = REG.at(f, now.arrived, true), lo = Math.max(0, Math.round(e.low)), hi = Math.round(e.high);
      add('Week ahead: ' + s.scope, `Load is likely to be ${lo} to ${hi} h, against ${now.capacity} h of capacity. ${lo > now.capacity ? 'That is above capacity.' : hi > now.capacity ? 'The top of the range is above capacity.' : 'That fits.'}${f.statement === 'Possible link' ? ' The link is only possible, so the true range may be wider.' : ''}`, ['tasks', 'week', 'fit']);
    }
    if (!analysis.some(a => a.title.startsWith('Week ahead'))) add('Week ahead', 'No team has a link strong enough for an estimate yet.', ['week', 'fit']);
  }
  const src = a => a.map(k => feed.sources[k]).filter(Boolean).map(s => ({ name: s[0], url: s[1] }));
  const who = feed && (feed.readers.find(r => r.id === reader) || feed.readers[0]);
  return { edition: { week: report.week, status: report.status, issue: feed ? feed.issue : null, issueDate: feed ? feed.date : null }, report, analysis, reader: who ? who.id : null,
    lead: who ? { text: who.lead, sources: src(who.src) } : null,
    news: who ? feed.items.filter(i => i.for.includes(who.id)).map(i => ({ id: i.id, scale: i.scale, title: i.title, body: i.body, pays: i.pay, sources: src(i.src) })) : [],
    steps: who ? who.do.slice() : [], dates: feed ? feed.calendar.map(([when, what, why]) => ({ when, what, why })) : [],
    limit: 'News and work are shown side by side. No link between them has been tested.' };
}

// Lines ready for the live feed. They stay marked as derived, so they can never be read back as data.
const feedItems = r => r.lines.filter(l => ['State', 'Change', 'Regression'].includes(l.section)).map(l => ({ id: l.id, kind: 'Organization', text: (r.sample ? 'Sample: ' : '') + l.text, source: `${l.source.system}, week of ${day(l.asOf)}`, path: l.path, asOf: l.asOf, status: r.status, derived: true, origin: r.origin }));
const acceptInput = items => items.filter(i => !i.derived);
return { build, affairs, feedItems, acceptInput, lastClosedWeek, weeksLate, STEPS };
});
```

### `tests/axis-core.test.cjs`

```js
const t=require('node:test'),A=require('node:assert/strict'),X=require('../axis-core.js');
const m={arrived:44,queued:30,active:72,held:18,capacity:80,queueAllowed:80},T={type:'team',id:'t1'};
t('report example',()=>{const r=X.report(T,m,'1');A.equal(r.state,'Surge');A.equal(r.alarm,true);A.equal(r.options.length,4);});
t('all actions land',()=>{for(const s of X.STATES)for(const a of X.actions(X.seed(s.order)))A.equal(X.detect(a.after),a.next)});
t('missing data gives no state',()=>{A.equal(X.report(T,{...m,capacity:0},'1').status,'Not enough data');A.equal(X.report(T,{...m,held:undefined},'1').status,'Not enough data');A.equal(X.report(T,{...m,queued:0,active:0,held:0,arrived:0},'1').status,'Not enough data')});
const q=()=>X.request(X.report(T,m,'1'),'dump',{id:'r1',from:'Ann',to:'Ben',reason:'Overloaded',at:'1'});
t('approval and stale guards',()=>{A.throws(()=>X.advance(q(),'accepted',{by:'Ben',role:'editor',currentOrder:'jiSk'}),/owner/);A.throws(()=>X.advance(q(),'accepted',{by:'Ann',role:'owner',currentOrder:'jiSk'}),/other than/);A.throws(()=>X.advance(q(),'accepted',{by:'Ben',role:'owner',currentOrder:'iSjk'}),/changed/);A.throws(()=>X.advance(q(),'done',{by:'Ben'}),/Cannot/)});
t('review',()=>{let r=X.advance(q(),'accepted',{by:'Ben',role:'owner',currentOrder:'jiSk'});r=X.advance(r,'started',{by:'Ben'});r=X.advance(r,'done',{by:'Ben'});
 const h=q().hours;const aft=X.report(T,{...m,active:m.active-h},'2');A.equal(X.review(r,aft).result,'Reached');A.equal(X.review(r,X.report(T,m,'2')).result,'No change')});
```

### `tests/regression-core.test.cjs`

```js
const t=require('node:test'),A=require('node:assert/strict'),R=require('../regression-core.js');
const wk=n=>new Date(Date.parse('2026-06-29T00:00:00Z')+n*6048e5).toISOString().slice(0,10);
const row=(n,o)=>({scope:'T',type:'team',week:wk(n),arrived:10,queued:10,active:10,held:5,capacity:80,queueAllowed:80,...o});
const near=(a,b,d=1e-9)=>A.ok(Math.abs(a-b)<d,a+' vs '+b);
t('known line, known noise',()=>{const e=[1,-1,-1,1,1,-1,-1,1,1,-1,-1,1,1,-1,-1,1],f=R.fit(e.map((v,n)=>row(n,{arrived:n+1,queued:5+2*(n+1)+v})),'arrived','queued','during');
 near(f.slope,2);near(f.intercept,5);A.equal(f.n,16)});
t('moments shift the right way',()=>{const a=[5,9,4,8,3,9,2,7,6,1,8,4,9,3,7];const rows=a.map((v,n)=>row(n,{arrived:v,active:n?3*a[n-1]+[0,.2,.1,-.3,-.1,.3,.2,-.2][n%8]:7}));
 const f=R.fit(rows,'arrived','active','after');near(f.slope,3,.1);A.equal(f.n,14);A.equal(f.statement,'Clear link');A.equal(R.pairs(rows,'arrived','active','before')[0].week,wk(1))});
t('gaps are not filled',()=>{const rows=[0,1,2,4,5].map(n=>row(n));A.equal(R.pairs(rows,'arrived','active','after').length,3)});
t('short or flat data gives no result',()=>{A.equal(R.fit([row(0),row(1)],'arrived','active','during').statement,'Not enough data');A.equal(R.fit(Array.from({length:20},(_,n)=>row(n,{active:n})),'arrived','active','during').statement,'Not enough data')});
t('bad rows are named; people are refused',()=>{A.match(R.check([row(0,{type:'individual'})])[0],/type/);A.match(R.check([row(0,{week:'2026-06-30'})])[0],/Monday/);A.match(R.check([row(0),row(0)])[0],/repeated/);A.equal(R.check([row(0)]).length,0)});
t('organization needs every team',()=>{const b=row(0,{scope:'U',active:7});A.equal(R.total([row(0),row(1),b],'Org').length,1);A.equal(R.total([row(0),b],'Org')[0].active,17)});
```

### `tests/org-report-core.test.cjs`

```js
const t=require('node:test'),A=require('node:assert/strict'),O=require('../org-report-core.js');
const wk=n=>new Date(Date.parse('2026-09-28T00:00:00Z')+n*6048e5).toISOString().slice(0,10),now=Date.parse('2027-01-02T06:00:00Z');
const row=(scope,n,o)=>({scope,type:'team',week:wk(n),arrived:20+n%5,queued:10,active:30+n%3,held:5,capacity:80,queueAllowed:80,...o});
const rows=[];for(let n=0;n<13;n++)rows.push(row('A',n),row('B',n,{active:40}));
const src={system:'Portal tasks',record:'axis_weeks'},run=(r,x={})=>O.build({rows:r,name:'Org',source:src,now,...x});
t('weeks close on Sunday night, Kampala time',()=>{A.equal(O.lastClosedWeek(Date.parse('2027-01-03T20:59:00Z')),'2026-12-21');A.equal(O.lastClosedWeek(Date.parse('2027-01-03T21:00:00Z')),'2026-12-28')});
t('current report, every line traced',()=>{const r=run(rows);A.equal(r.status,'Current');A.equal(r.week,'2026-12-21');A.ok(r.lines.length>=6);for(const l of r.lines){A.ok(l.source.system&&l.source.record&&l.asOf&&l.path.length>1,l.section);A.equal(l.path.at(-1),'Organization report')}});
t('a missing team drops the week and makes the report late',()=>{const r=run(rows.filter(q=>!(q.scope==='B'&&q.week===wk(12))));A.equal(r.week,wk(11));A.equal(r.status,'Late by 1 week');A.match(r.lines.find(l=>l.section==='Coverage').text,/1 of 13 weeks left out/)});
t('projects do not add to the total',()=>{const a=run(rows),b=run(rows.concat(rows.map(q=>({...q,type:'project',scope:'P'}))));A.equal(a.lines[0].text,b.lines[0].text)});
t('no data gives no state',()=>A.equal(run([]).status,'Not enough data'));
t('report lines cannot be read back as input',()=>{const f=O.feedItems(run(rows));A.equal(f.length,3);A.equal(O.acceptInput(f.concat({id:'x'})).length,1)});
t('outside conditions stay out of the regression',()=>{const feed={issue:1,date:'01/01/2027',gauges:[{name:'Inflation',measured:7.7,allowed:5,unit:'%',side:'max',against:'target',ok:'On target',not:'Above target',src:['cpi']}],sources:{cpi:['UBOS','https://x']}};const a=run(rows),b=run(rows,{feed});const g=r=>r.lines.find(l=>l.section==='Regression').text;A.equal(g(a),g(b));A.match(b.lines.find(l=>l.section==='Outside conditions').text,/above target/)});
const FD={issue:1,date:'01/01/2027',gauges:[],calendar:[['February','Rate decision','why']],sources:{a:['UBOS','https://x']},readers:[{id:'hotel',name:'Hotels',lead:'L',do:['Do it'],src:['a']},{id:'farm',name:'Farming',lead:'F',do:[],src:['a']}],items:[{id:'n1',scale:'Micro',title:'T1',body:'B',pay:'P',for:['hotel'],src:['a']},{id:'n2',scale:'Micro',title:'T2',body:'B',pay:'P',for:['farm'],src:['a']}]};
t('state of affairs picks news for the line of work, with sources',()=>{const r=run(rows,{feed:FD}),a=O.affairs({report:r,rows,feed:FD,reader:'hotel'});A.deepEqual(a.news.map(n=>n.id),['n1']);A.equal(a.news[0].sources[0].url,'https://x');A.equal(a.edition.week,r.week);A.match(a.limit,/No link/)});
t('no estimate without a link; state of affairs works without a bulletin',()=>{const a=O.affairs({report:run(rows),rows,feed:null});A.match(a.analysis.at(-1).text,/No team has a link/);A.equal(a.news.length,0)});
t('estimate appears when arrivals drive load',()=>{const v=[20,35,22,40,28,18,33,25,38,21,30,26,36],q=[];for(let n=0;n<13;n++)q.push(row('A',n,{arrived:v[n],active:n?v[n-1]+[0,1,2,-1,-2,1,0][n%7]:25}));const a=O.affairs({report:run(q),rows:q,feed:null}).analysis.find(x=>x.title==='Week ahead: A');A.match(a.text,/Load is likely to be \d+ to \d+ h, against 80 h/)});
```

## Built in Stage A (02/01/2027, branch `claude/operations-state`)

| Step | Done |
|---|---|
| 1 | `axis-core.js`, `regression-core.js`, `org-report-core.js`, `linkage-core.js` and their tests, loaded after `framework-contract.js`, axis first. The four modules follow `dynamics-core.js`: separate, pure analysis modules. |
| 2 | `axis_input`, `axis_buffer`, `axis_load`, `axis_limit` registered in `framework-contract.js`; bare i, j and λ stay refused. `OUTPUT_POLICY.operationsState` is USER FRAMEWORK — PROVISIONAL. |
| 3 | The Switchboard chain card is titled "Value chain". Its formulas are unchanged. |
| 4 | Weekly record: `calc-core.js` `axisWeek` (with `hoursLeft` and `weekOf`) builds one record per team. The worksurface saves it in the browser (`st.axisWeeks`, append-only) at the first minute tick after the week closes, within one day. The v2 server has an append-only, organization-scoped `axis_weeks` table, owners only, with an `audit()` entry and corrections that keep the original. The artifact database collection is not added yet. |
| 5 | Operations state card in the Switchboard: scope picker (organization and each team), this week's state from live tasks, the alarm shown as a check, options for a lead, weekly record table, organization report with source and path on every line, and the 24-state console in sample mode (approval before Relax limit and Emergency offload, Run to target, Undo, log). |
| 6 | Regression: x, y and z pickers, statement, the causation notice and Copy report, in the same card. No chart yet, since there is no history. |
| 7 | One line in each task's Calendar report card with its team's state. Project, team and Library folder views: not yet. |
| 8 | One in-app notice per week through `autoSay` when the record is taken. |
| 9 | File list in `CLAUDE.md` and the change log. The artifact and the portal follow once the owner approves the branch. |

- `leftHours` now goes through `calc-core.js` `hoursLeft`. The standard-hours formula it uses (`wvCalc`) still lives in `index.html`, because it needs the page's occupation tables. The portal's server uses `hoursLeft` on each task's own `hoursEstimate`.
- Arrivals: tasks saved before this change have no arrival day and count as work already there. New tasks get the Kampala day they were first saved.
- Projects, task groups and file folders have no state yet, because they have no capacity hours. Teams and the organization total do.
