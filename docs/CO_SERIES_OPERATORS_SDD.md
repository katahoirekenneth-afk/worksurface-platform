# Worksurface co-series operators: software design document

30/12/2026 · Kenneth Musinguzi Katahoire (owner). Added to the repository as supplied; implementation status and review notes are at the end.

## Purpose and scope

Six co-series operators (coπ, coλ, coσ, coτ, coρ and coϒ) turn measured work into plain statements such as "Healthy" or "Not worth it". Users see the statement and a reason, never a score.

The design covers tasks, teams and projects in the two starting organizations, a hotel and a consulting engineering firm in Uganda. It adds a separate safety check for lifting. It does not cover structural design, pay, or ranking of individual workers.

The operator names are shared with the co-series mathematics, but the mathematical constants do not set any limit here. For example, coρ in the mathematics is ζ(9)³/ζ(4) ≈ 0.929516. The coρ limit of 40° is a planning choice.

## Common rule

Every operator compares one measured quantity with one allowed quantity in the same unit, then converts the ratio to an angle.

$$x = \frac{\text{measured}}{\text{allowed}}, \qquad \theta = \arctan(x) \times \frac{180^\circ}{\pi}$$

1. Check that both values are numbers, the measured value is zero or more, and the allowed value is above zero. If not, show "Not enough data".
2. Calculate θ. At 45° the measured value equals the allowed value.
3. Compare θ with the operator's limit.
4. Show the statement, then one line that gives the reason and a next step.

The angle always lies from 0° up to, but not including, 90°, so very large ratios still fit on one gauge.

## Operator summary

Four operators pass at or below their limit. coλ and coϒ pass at or above it, because more flow and more return are better.

| Operator | Question | Measured ÷ allowed | Passes when | Pass statement | Other statement |
|---|---|---|---|---|---|
| coπ | Is the task taking the right time? | actual time ÷ standard time | θ ≤ 45° | On standard | Slower than standard |
| coλ | Is work moving between teams? | handoffs per day ÷ target per day | θ ≥ 45° | Flowing | Flow too slow |
| coσ | Is the work consistent? Added to file upload worksurface analyzer for consistency test | process spread ÷ allowed spread | θ ≤ 45° | Steady | Too uneven |
| coτ | Is anything waiting too long? | task age ÷ allowed age | θ ≤ 45° | On time | Waiting too long |
| coρ | Does the work fit the capacity? | workload ÷ capacity | θ ≤ 40° | Healthy | Not worth it |
| coϒ | Does the work return its cost? | output value ÷ input cost | θ ≥ 45° | Paying back | Not paying back |

The coρ wording and 40° limit are the owner's. The other statements and limits are proposals.

## Operator specifications

All figures in the examples are illustrative and need replacing with each organization's own measurements.

### coπ: cycle time

$$x_{co\pi} = \frac{T_{actual}}{H}, \qquad H = T_{obs} \times \frac{\text{rating}}{100} \times \left(1 + \frac{\text{allowance}}{100}\right)$$

- Inputs: average actual time per unit (min), observed study time (min), pace rating (%), allowance (%).
- Standard: ILO work study. The worksurface already uses this formula with a 9% allowance: 5% personal needs and 4% basic fatigue.
- Rule: H must come from an earlier time study. Using the same week's times for both sides would hide any slowdown.
- Example: a room studied at 25 min and 90% pace gives H = 24.5 min. This week averages 28 min, so x = 1.14 and θ = 48.8°. Statement: Slower than standard.

### coλ: flow

$$x_{co\lambda} = \frac{\lambda_{flow}}{\lambda_{target}}$$

- Inputs: accepted handoffs per day, counted on fully recorded days only, and the target handoffs per day.
- Standard: the organization's own target. No external standard sets this number.
- Example: 9 accepted handoffs a day against a target of 12 gives x = 0.75 and θ = 36.9°. Statement: Flow too slow.

### coσ: variation

$$x_{co\sigma} = \frac{6s}{USL - LSL} = \frac{1}{C_p}$$

- Inputs: standard deviation s, upper limit USL and lower limit LSL, all in one unit, with the number of measurements.
- Standard: process capability, Cp. At 45°, Cp = 1 and the natural spread exactly fills the allowed range.
- Rule: use at least 50 measurements from a stable process; otherwise show "Not enough data". Cp ignores the average, so always show coσ beside coπ.
- Example: room times with s = 2.2 min and limits of 18 to 34 min give x = 0.825 and θ = 39.5°. Statement: Steady.

### coτ: waiting

$$x_{co\tau} = \frac{\text{age of oldest open task}}{\text{allowed age}}$$

- Inputs: hours since the task was opened or handed over, and allowed hours for that task type.
- Standard: the organization's service promise for that task type. No external standard sets this number.
- Rule: use the oldest open task, because an average can hide one that has been forgotten.
- Example: a repair request open for 30 hours with 24 allowed gives x = 1.25 and θ = 51.3°. Statement: Waiting too long.

### coρ: workload

$$x_{co\rho} = \frac{\text{quantity} \times H / 60}{\text{people} \times \text{available hours each}}$$

- Inputs: quantity of work, standard time H (min), number of people, available working hours per person.
- Standard: ILO work study for the workload. Ugandan working-time law caps the hours that may count as capacity: normally 8 a day and 48 a week.
- Limit: 40° is 84% of capacity. In a simple single-queue model, waiting is about 5 job-lengths at 84% and 13 at 93%, so spare capacity matters.
- Example: 48 rooms at 24.5 min need 19.6 hours. Three staff at 7.5 hours give x = 0.87 and θ = 41.1°: Not worth it. Four staff give x = 0.65 and θ = 33.2°: Healthy.

### coϒ: return

$$x_{co\Upsilon} = \frac{j_{output}}{i_{input}} = 1 + \frac{\alpha}{\beta}$$

- Inputs: value of accepted output (UGX) and full operations cost (UGX) for the same period.
- Standard: the organization's own accounts. Here α is net gain and β is operations cost, so 45° is break-even.
- Rule: count only output that has been accepted and has evidence.
- Example: UGX 4,800,000 of output for UGX 3,600,000 of cost gives x = 1.33 and θ = 53.1°. Statement: Paying back, with a gain of 33% on cost.

## Lifting safety check

$$x_{lift} = \frac{\text{load}}{RWL}, \qquad RWL = 23 \times HM \times VM \times DM \times AM \times FM \times CM$$

- Inputs: load (kg) and the six task multipliers for reach, height, distance, twisting, frequency and grip.
- Standard: the revised NIOSH lifting equation, with ISO 11228-1:2021 as the international reference.
- Statements: "Within limit" at or below 45°, "Unsafe" above it. This check stays separate from coρ, so a safety problem never appears as "Not worth it".
- Example: a 50 kg cement bag gives x = 2.17 and θ = 65.3° even with every multiplier at its best value of 1. Statement: Unsafe. Use a trolley, a hoist or smaller bags.
- Not valid for: one-handed, seated or kneeling lifts, unstable loads, carrying, pushing or pulling, or shifts over 8 hours.

## Standards register

External standards support coπ, coσ, coρ and the lifting check. coλ, coτ and coϒ depend on targets that each organization must set and sign off.

| Standard | Used by | What it supplies | Caution |
|---|---|---|---|
| ILO, Introduction to Work Study | coπ, coρ | Basic time, rating and relaxation allowance | Read through a published summary; check the ILO book before release |
| Uganda Employment Act 2006, working time | coρ | 8 hours a day and 48 a week; 10 and 56 with overtime | Read through a labour-law summary; confirm the current Act and any amendments with a lawyer |
| NIST handbook, process capability | coσ | Cp formula and sample size | Assumes a stable, normally distributed process |
| NIOSH lifting equation manual | Lifting check | 23 kg load constant, multipliers and exclusions | US guidance, not Ugandan law |
| ISO 11228-1:2021 | Lifting check | International limits for lifting, lowering and carrying | Paid standard; only the public summary was read |
| ISO 22400-2:2014 | Naming of measures | Definitions of operations measures | Written for manufacturing, and a replacement is expected |

Each stored limit must record its source, edition, owner and review date.

## Data and code

The operators fit the existing worksurface-platform repository without changing any current table or formula.

| Part | Location | Change |
|---|---|---|
| Formula and limits | `calc-core.js` | Add the function below; pages must not copy it |
| Operator names | `framework-contract.js` | Register the seven keys, because bare λ is prohibited |
| Stored inputs | `v2/server/schema.sql` | Add one append-only table |
| Statements | Measure view | Show the statement, reason and next step |
| Python app | `streamlit_app/bridge.mjs` | Call the same function; do not rewrite it in Python |

### New table: operator_measurements

Store the inputs, not the statement. If a limit changes, the statement can then be recalculated from the record.

| Field | Type | Rule |
|---|---|---|
| id, org_id, task_id, actor_id | text | Required; same organization |
| operator | text | One of the seven registered keys |
| measured | number | Zero or more |
| allowed | number | Above zero |
| unit | text | Same unit for both values |
| sample_size | whole number | Required for coσ |
| period_start, period_end | date | Start on or before end |
| standard_ref | text | Source, edition and owner of the allowed value |
| evidence_ref | text | Record that supports the measured value |
| created_at | text | Never updated or deleted |

### Function

```js
const OPERATORS = Object.freeze({
  co_pi_cycle:       { symbol: 'coπ', limit: 45, side: 'max', ok: 'On standard', not: 'Slower than standard' },
  co_lambda_flow:    { symbol: 'coλ', limit: 45, side: 'min', ok: 'Flowing',     not: 'Flow too slow' },
  co_sigma_spread:   { symbol: 'coσ', limit: 45, side: 'max', ok: 'Steady',      not: 'Too uneven' },
  co_tau_wait:       { symbol: 'coτ', limit: 45, side: 'max', ok: 'On time',     not: 'Waiting too long' },
  co_rho_load:       { symbol: 'coρ', limit: 40, side: 'max', ok: 'Healthy',     not: 'Not worth it' },
  co_upsilon_return: { symbol: 'coϒ', limit: 45, side: 'min', ok: 'Paying back', not: 'Not paying back' },
  lifting_check:     { symbol: 'Lifting', limit: 45, side: 'max', ok: 'Within limit', not: 'Unsafe' },
});

function operatorStatement(key, measured, allowed) {
  const op = OPERATORS[key];
  if (!op) throw new Error('Unknown operator: ' + key);
  const valid = Number.isFinite(measured) && Number.isFinite(allowed) && measured >= 0 && allowed > 0;
  if (!valid) return { key, statement: 'Not enough data', theta: null };
  const theta = Math.atan(measured / allowed) * 180 / Math.PI;
  const pass = op.side === 'max' ? theta <= op.limit + 1e-9 : theta >= op.limit - 1e-9;
  return { key, statement: pass ? op.ok : op.not, theta };
}
```

`theta` is returned for tests and the audit record. The screen shows only `statement`. The caller checks the coσ sample size and the lifting exclusions before calling the function.

## Screen behaviour, safeguards and tests

Each statement appears with a reason and a next step, so nobody has to guess what it means.

| Statement | Reason line | Next step |
|---|---|---|
| Slower than standard | Tasks are taking longer than the agreed time | Check the method, tools and training |
| Flow too slow | Fewer handoffs than planned are being accepted | Find the team where work is stopping |
| Too uneven | Task times vary more than the agreed range | Compare the fastest and slowest cases |
| Waiting too long | The oldest task has passed its allowed time | Assign it or escalate it today |
| Not worth it | Too much work for the capacity planned | Add people, extend the time or reduce the work |
| Not paying back | Output is worth less than it costs | Review price, cost or scope |
| Unsafe | The load is above the recommended limit | Stop, then use equipment or split the load |
| Not enough data | A value is missing or invalid | Show which value to enter |

### Safeguards

- Statements describe a task, team or project, never a named worker.
- A statement cannot approve pay, discipline, dismissal or a certificate. A named person decides.
- The six statements are not combined into one overall score.
- "Unsafe" always appears first, whatever the other operators say.
- Hours above the legal limit are flagged separately and never counted as spare capacity.

### Tests

The function passed 20 checks run on 30/12/2026, outside the live app. They cover the worked examples above, exact limits, zero capacity, missing values, negative values, text entered as a number and an unknown operator. Still to test:

- [x] Existing calculation tests still pass after the function is added (30/12/2026, see below)
- [x] Statements display correctly at 400 px and 1280 px wide (coρ and coπ, 30/12/2026: `tests/browser-co-operators.cjs`)
- [ ] One organization cannot read another's measurements
- [ ] Real records from one hotel team and one engineering project

## Build order

Start with coρ and coπ, because people-needed calculations come first and both rely on the standard-time formula already in the app.

1. Add the function and its tests to `calc-core.js`, and register the names. **Done 30/12/2026.**
2. Add coρ and coπ to the Measure view with sample data clearly labelled. **Done 30/12/2026.**
3. Add the lifting check for the engineering firm's sites and the hotel's stores. **Done 30/12/2026.**
4. Add coτ and coλ from the handoff and task records. **Done 30/12/2026.**
5. Add coσ once a task type has 50 measurements, and coϒ once output values are being accepted with evidence.
6. Run a pilot in both organizations, then review every limit against the results.

## Open decisions

- [ ] Workload lift: keep the physical NIOSH check beside it (recommended for the engineering sites and hotel stores), or remove it?
- [ ] Capacity factors: should coρ count capacity in work units (a lead's hour counts as more capacity than a beginner's) or keep hours? Hours keep the legal 8-hour limit simple; work units match the workload lift.
- [ ] Workload lift: confirm the ISO 8996 class values against the purchased standard, and whether O*NET work-context data (physical activity level, time sitting) should set each task's default activity class.
- [ ] Lifting check: the SDD has no statement for a lift the equation does not cover. The app shows "Not covered by this check" and asks for a safety officer. Approve or change that wording.
- [ ] coρ wording: keep "Not worth it", or use "Not worth it as planned"? A profitable project that is short of staff would show "Not worth it" beside "Paying back".
- [ ] Approve or change the proposed statements for the other five operators.
- [ ] Who sets and signs off the coλ, coτ and coσ limits in each organization?
- [ ] Is 45° (break-even) enough for coϒ, or should each organization set a minimum gain?

---

## Implementation status in this repository (added 30/12/2026)

**Step 1 is done.**
- `calc-core.js` now holds `OPERATORS`, `operatorStatement` (as specified, with one hardening: a key such as `toString` that is not one of the seven is refused), `OPERATOR_TEXT` (the reason and next-step table above) and `standardMinutes` (ILO standard time H).
- `framework-contract.js` registers the seven keys, and bare λ is still refused.
- `streamlit_app/bridge.mjs` exposes `operatorStatement` and `standardMinutes`, so Studio calls the same code.
- Tests: `tests/co-operators.test.cjs` (14 tests: every worked example, exact limits including coρ at exactly 40°, angles below 90°, zero capacity, missing, negative, text, infinite and unknown inputs, and the name registry) and `streamlit_app/tests/test_operators.py`. All earlier calculation tests still pass.

**Every worked example was re-checked** and matches the SDD: H = 25 × 0.90 × 1.09 = 24.525 min; 28 ÷ 24.525 → 48.8°; 9 ÷ 12 → 36.9°; 13.2 ÷ 16 → 39.5°; 30 ÷ 24 → 51.3°; 19.6 ÷ 22.5 → 41.1° and 19.6 ÷ 30 → 33.2°; 4.8 M ÷ 3.6 M → 53.1°; 50 ÷ 23 → 65.3°. tan 40° = 0.839, so 40° is 84% of capacity. In the single-queue (M/M/1) model the queue wait is ρ ÷ (1 − ρ) service times: 5.25 at 84% and 13.3 at 93%.

**Step 2 is done** (30/12/2026). The Measure view has a "Cycle time and workload (coπ, coρ)" card for the selected task:
- inputs: observed study minutes, this period's actual minutes, quantity to do in a day, people, and available working hours each in a day; rating and allowances come from the existing work-study card;
- statements, reasons and next steps come from `calc-core.js`; the screen shows standard time and hours planned against hours available, never the angle;
- hours above 8 a day are flagged in red and only 8 are counted as capacity;
- "Load sample figures (hotel rooms)" fills the SDD example and stays labelled as sample until marked as own measurements;
- the app's work-study factor now uses `standardMinutes`, so the ILO formula lives only in `calc-core.js`;
- inputs are kept with the task in the browser (not yet in `operator_measurements`).

**Step 3 is done** (30/12/2026). `calc-core.js` has `liftingLimit` (the six NIOSH multipliers and RWL) and `liftingCheck` (statement from `operatorStatement`); the Measure view has a "Lifting check" card before the coρ/coπ card:
- multipliers: HM = 25/H (1 at 25 cm or less, 0 above 63 cm), VM = 1 − 0.003|V − 75| (0 above 175 cm), DM = 0.82 + 4.5/D (1 at 25 cm or less, 0 above 175 cm), AM = 1 − 0.0032A (0 above 135°), FM from the NIOSH frequency table by lifts per minute, session length and V below or from 75 cm, CM good/fair/poor. Checked against the CCOHS published tables (HM, VM, DM, AM, FM and CM rows all match to two decimals);
- a frequency between table rows uses the next higher row (more protective, as CCOHS allows);
- any multiplier of 0 gives a limit of 0 kg, so any load is "Unsafe", with a note naming the ranges;
- "Unsafe" shows the reason, the SDD next step, and which one or two factors lower the limit most;
- ticking an exclusion (one-handed, seated or kneeling, unstable load, carrying/pushing/pulling, shift over 8 h) replaces the statement with "Not covered by this check" and asks for a safety officer's assessment;
- when the lift is Unsafe, the coρ/coπ card opens with an Unsafe line, so Unsafe always comes first;
- sample figures (50 kg bag, ideal posture) are labelled until marked as own measurements; Studio can call `liftingCheck` through the bridge.

**Step 4 is done** (30/12/2026). Measure has a "Waiting and flow (coτ, coλ)" card:
- coτ: `oldestWait` in `calc-core.js`. Each open task's wait runs from when it was opened or last handed over (entered by the user, else the last hand-off in the Dynamics log, else the task's start date) against the allowed hours set for its type. The organization line names the open task furthest past its allowance, so one forgotten task cannot hide in an average. Done tasks are not waiting.
- coλ: `handoffFlow` in `calc-core.js`. It counts forward hand-offs (to a later stage) per day from the Dynamics event log, only on days closed with a coverage marker. Hand-offs back to an earlier stage are counted as returns, not accepted. The target hand-offs per day is entered per task. Sample tasks read simulation records; real tasks read reported records only.

**Addition requested by the owner (30/12/2026): workload lift.** The owner asked that "lifting" also mean the workload a person lifts, desk work included, with seniority and quality counted, in a work unit with an energy equivalent. Measure now has a "Workload lift: work units and energy" card (`workloadLift` in `calc-core.js`):
- work units (WVU) = hours × (skill-level rate ÷ level-1 rate) × skill factor (experience +2% a year up to 30%, −10% per education level below the ISCO-08 requirement) × quality grade (A 1.00, B 0.90, C 0.75). These are the platform's existing WVU rules, so 1 WVU is still one hour of skill level 1 work accepted in full. Two desk hours from a lead engineer (level 4, 25 years, grade A) are worth more units than the same hours from a beginner (level 4, no experience, one education level below, grade B).
- energy (kJ) = ISO 8996 activity class (resting 65, low 100, moderate 165, high 230, very high 290 W/m²) × 1.8 m² standard person × time. Two desk hours are about 1,296 kJ for anyone. The class values are from ISO 8996 Annex A as cited in ISO 7243; the free sample of ISO 8996:1990 confirms the five classes but not the values, so they must be checked against the purchased standard.
- the two are shown side by side with kJ per WVU for each profile. There is no fixed conversion from work units to joules: energy measures the body's effort and is the same for a senior and a junior at a desk, while work units measure skilled, accepted output.
- profiles name roles (Lead or head, Senior, Skilled, Practised, Junior or beginner), never people, and the figures never set pay.
- the physical NIOSH check is kept as "Physical lifting check (safety)" for real loads in kg.

**Not done yet** (later build steps): the `operator_measurements` table; capacity in work units for coρ (open decision below).

**Notes for the owner:**
- The coσ row says "Added to file upload worksurface analyzer for consistency test". The analyzer does not compute coσ yet: it needs a decision on which measurements in an uploaded file count (for example a CSV column of task times with its USL and LSL). It is listed as a question in `docs/QWEN_HOSTING_PLAN.md`.

### Clock and work calendar (30/12/2026)
- coτ and coλ take their times and days from the one clock in `calc-core.js` (Kampala time). coτ's "waiting since" is the latest hand-off, delegation or progress report unless one is entered; the wait can be counted in working hours on the work calendar. coρ's hours each in a day can come from the work calendar (8 by default, Employment Act 2006).
- Open: Uganda's holiday list (fixed dates, Good Friday, Easter Monday built in; Eid dates added each year) needs checking against the government notice every year. Whether coτ should count in working hours by default is the owner's call (now: clock hours).
- Summary by period and theatre mode give a coρ statement per group: hours scheduled in the period against the hours its people have left in it. Owner roles are shown as groups because the schedule is per owner; the statement is about the load, never the person. Open: whether leads want owner-role tiles in theatre mode at all, or teams and projects only.
