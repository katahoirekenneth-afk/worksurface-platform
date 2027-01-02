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
