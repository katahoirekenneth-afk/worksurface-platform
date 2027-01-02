> Status 02/01/2027: the engine lives in `axis-core.js`. All 72 actions in section 5 match it (name, next state and scalar), checked on 02/01/2027.

# Platform axis state machine: scalar actions for all 24 states

Software design document for Base44. Applies to the "24 Canonical Ordering Matrix" screen.

## 1. Purpose

Clicking a state now does work. It shows three scalar actions, each with a calculated multiplier and the state it leads to. The system runs the routine ones and asks a person to approve the rest.

## 2. Readings

Every reading is a share of its own capacity, from 0 to 1. Without this, orders per hour, shillings and limits cannot be ranked against each other.

| Axis | Meaning | How to measure it |
|---|---|---|
| iθ | Input rate | Intake ÷ maximum intake |
| ∑ | Buffer | Stock or queue ÷ storage capacity |
| jσ | Load | Work in progress ÷ work capacity |
| kλ | Limit | Tightness of the cap: 0 is open, 1 is fully closed |

## 3. Fields in space

i, j, k and ∑ are fields: each has a value at every cell (x, y, z). x drives, y responds, and z says when.

| Direction | Values |
|---|---|
| x, independent variable | The setting a person chooses: Low, Medium, High |
| y, dependent variable | The response to that setting: Low, Medium, High |
| z, moment | Before (pre-outcome), During (action), After (outcome) |

An action applies in full to the chosen cell. Its consequence, 35% of the change, goes to the next y levels at the same moment and to the same y at the next moment. Results stay between 0.02 and 0.98. Nothing spreads to another x, because x changes only when a person sets it, and nothing spreads to an earlier moment. The 35% is a starting setting, not a measured value.

## 4. Rules

1. The state is the ranking of the four readings, highest first. Ties rank in the order iθ, ∑, jσ, kλ.
2. Each state has three exits, one for each neighbouring pair in its ranking. 24 states × 3 gives 72 actions.
3. An action changes one reading by a scalar: new value = old value × scalar. "Release stock" and "Defer work" move the same amount between ∑ and jσ, so their total is kept.
4. The crisis alarm is jσ > ∑ + kλ. Check it separately from the state number.
5. While the alarm is on, the first action offered is Emergency offload: jσ becomes 0.9 × (∑ + kλ).
6. Relax limit and Emergency offload need a person's approval. Automatic runs pause there.
7. A route between any two states takes at most 6 actions.

## 5. States and actions

Scalars are for the sample loads 0.80, 0.60, 0.40, 0.20 (Crisis uses jσ 0.95, ∑ 0.40, kλ 0.30, iθ 0.10). Live values are recalculated. Names for 14 to 19 and 21 to 24 are proposals; 13 and 20 come from the August 2026 notes.

| # | Order | State | Action 1 | Action 2 | Action 3 |
|---|---|---|---|---|---|
| 1 | iθ > ∑ > jσ > kλ | Expansion | Ease input iθ ×0.63 → #5 | Release stock ∑ ×0.67 → #2 | Delegate load jσ ×0.25 → #13 |
| 2 | iθ > jσ > ∑ > kλ | Bypass | Start work jσ ×1.50 → #18 | Defer work jσ ×0.67 → #1 | Draw down ∑ ×0.25 → #14 |
| 3 | iθ > kλ > ∑ > jσ | Regulated | Tighten limit kλ ×1.50 → #22 | Build reserve ∑ ×1.75 → #13 | Release stock ∑ ×0.50 → #4 |
| 4 | iθ > kλ > jσ > ∑ | Stall | Tighten limit kλ ×1.50 → #21 | Relax limit kλ ×0.50 → #14 (approval) | Defer work jσ ×0.50 → #3 |
| 5 | ∑ > iθ > jσ > kλ | Drain | Push input iθ ×1.50 → #1 | Start work jσ ×1.75 → #6 | Delegate load jσ ×0.25 → #15 |
| 6 | ∑ > jσ > iθ > kλ | Draw-down | Release stock ∑ ×0.75 → #20 | Finish work jσ ×0.50 → #5 | Tighten limit kλ ×2.50 → #7 |
| 7 | ∑ > jσ > kλ > iθ | Maintenance | Release stock ∑ ×0.75 → #10 | Delegate load jσ ×0.50 → #17 | Relax limit kλ ×0.25 → #6 (approval) |
| 8 | jσ > kλ > ∑ > iθ | Capacity limit | Delegate load jσ ×0.63 → #11 | Build reserve ∑ ×1.75 → #10 | Push input iθ ×2.50 → #9 |
| 9 | jσ > kλ > iθ > ∑ | Tight capacity | Delegate load jσ ×0.63 → #23 | Relax limit kλ ×0.50 → #19 (approval) | Ease input iθ ×0.25 → #8 |
| 10 | jσ > ∑ > kλ > iθ | Crisis | Defer work jσ ×0.42 → #7 | Draw down ∑ ×0.50 → #8 | Relax limit kλ ×0.17 → #20 (approval) |
| 11 | kλ > jσ > ∑ > iθ | Idle/shutdown | Relax limit kλ ×0.63 → #8 (approval) | Defer work jσ ×0.67 → #12 | Push input iθ ×2.50 → #23 |
| 12 | kλ > ∑ > jσ > iθ | Standby | Build reserve ∑ ×1.50 → #17 | Release stock ∑ ×0.67 → #11 | Finish work jσ ×0.25 → #24 |
| 13 | iθ > ∑ > kλ > jσ | High generation | Ease input iθ ×0.63 → #15 | Draw down ∑ ×0.50 → #3 | Relax limit kλ ×0.25 → #1 (approval) |
| 14 | iθ > jσ > kλ > ∑ | Lean run | Start work jσ ×1.50 → #19 | Delegate load jσ ×0.50 → #4 | Build reserve ∑ ×2.50 → #2 |
| 15 | ∑ > iθ > kλ > jσ | Stockpile | Push input iθ ×1.50 → #13 | Tighten limit kλ ×1.75 → #16 | Relax limit kλ ×0.25 → #5 (approval) |
| 16 | ∑ > kλ > iθ > jσ | Held stock | Draw down ∑ ×0.63 → #24 | Relax limit kλ ×0.50 → #15 (approval) | Start work jσ ×2.50 → #17 |
| 17 | ∑ > kλ > jσ > iθ | Frozen stock | Draw down ∑ ×0.63 → #12 | Relax limit kλ ×0.50 → #7 (approval) | Finish work jσ ×0.25 → #16 |
| 18 | jσ > iθ > ∑ > kλ | Surge | Finish work jσ ×0.63 → #2 | Ease input iθ ×0.50 → #20 | Draw down ∑ ×0.25 → #19 |
| 19 | jσ > iθ > kλ > ∑ | Overrun | Finish work jσ ×0.63 → #14 | Tighten limit kλ ×1.75 → #9 | Build reserve ∑ ×2.50 → #18 |
| 20 | jσ > ∑ > iθ > kλ | Density priority | Defer work jσ ×0.75 → #6 | Push input iθ ×1.75 → #18 | Tighten limit kλ ×2.50 → #10 |
| 21 | kλ > iθ > jσ > ∑ | Gated intake | Relax limit kλ ×0.63 → #4 (approval) | Start work jσ ×1.75 → #23 | Defer work jσ ×0.50 → #22 |
| 22 | kλ > iθ > ∑ > jσ | Gated queue | Relax limit kλ ×0.63 → #3 (approval) | Ease input iθ ×0.50 → #24 | Release stock ∑ ×0.50 → #21 |
| 23 | kλ > jσ > iθ > ∑ | Choked load | Relax limit kλ ×0.63 → #9 (approval) | Finish work jσ ×0.50 → #21 | Ease input iθ ×0.25 → #11 |
| 24 | kλ > ∑ > iθ > jσ | Locked reserve | Build reserve ∑ ×1.50 → #16 | Push input iθ ×1.75 → #22 | Start work jσ ×2.50 → #12 |

## 6. Data entities

- **AxisReading**: cell_x, cell_y, cell_z, i, S, j, k (numbers 0 to 1), measured_at
- **StateAction**: cell_x, cell_y, cell_z, action_key, axis, scalar, from_state, to_state, before (object), after (object), status (proposed, approved, done, undone), approved_by, created_at

Identify a state by its order code, such as `iSjk`, not by its number. Numbers 2, 3, 5 and 9 meant different orderings in the August 2026 notes.

## 7. Screen behaviour

1. Clicking a state loads sample readings in simulation mode only. It must never overwrite live readings.
2. Show the three actions with name, axis, scalar and next state.
3. Tapping a routine action applies it and writes a StateAction record.
4. Tapping an approval action first changes the button to "Approve".
5. Provide a target state, "Run to target", Undo and a log.

In live mode an action is an instruction to a person or connected system. Take a new reading afterwards to see whether the state really changed.

## 8. Engine code

Save as `axisEngine.js` and export what the screen needs.

```js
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
```

## 9. Acceptance tests

- All 24 orderings are present and unique.
- From each state, all three actions land on the listed next state.
- ∑ + jσ is unchanged by Release stock and Defer work.
- Every state reaches every other state in 6 actions or fewer.
- jσ 0.95, ∑ 0.40, kλ 0.30 raises the alarm. jσ 0.80, ∑ 0.60, kλ 0.40 does not.
- An action on one cell never changes a cell with a different x or an earlier z.
- An automatic run stops before Relax limit and Emergency offload.
