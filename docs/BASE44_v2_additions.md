# Worksurface Platform — Base44 build file, v2 additions

**Owner:** Rapid Engineering Institute (REI), Kampala
**Version:** 2.0 · December 2026 · adds to the v1.0 "Worksurface Desk" build file
**What changes:** v1 was a desk of tasks, writing and keyboards. v2 joins it with the β process orbit, the 105-step stage ladder, a library of files, links and web research, and a status board. Every view reads the same Task records.

> **Instructions for the Base44 builder:** apply v1 first. Then make the entity changes in section 1, add `src/lib/ladder.js` from section 2 unchanged, extend `src/lib/desk.js` as in section 3, and add the pages in section 4. Check section 6 when done.

---

## 1. Entity changes

### 1.1 Task — add two fields

```json
"stage":  { "type": "integer", "minimum": 0, "maximum": 6, "default": 0,
            "description": "B-I stage: 0 Mission/Conception, 1 Cash flow, 2 Communication, 3 Systems, 4 Legal, 5 Product, 6 Outcome/Perception" },
"scope":  { "type": "string", "enum": ["me", "team", "org"], "default": "team",
            "description": "Who the task belongs to: one person, a team, or the whole organisation" }
```

The ladder step is **not stored**. It is worked out from `stage`, `status` and progress (section 3), so it can never disagree with the task.

### 1.2 LedgerEntry (new)

```json
{
  "name": "LedgerEntry",
  "type": "object",
  "properties": {
    "task_id": { "type": "string" },
    "text":    { "type": "string", "description": "What happened, in plain words" },
    "step":    { "type": "integer", "description": "Ladder step of the task when it happened (5–105)" },
    "stage":   { "type": "string" },
    "corner":  { "type": "string", "enum": ["Subject", "Tools", "Object"] }
  },
  "required": ["task_id", "text"]
}
```

Write one entry on: status change, stage change, progress logged, β hub executed, library item added, review saved.

### 1.3 CatalogItem (new) — the library

```json
{
  "name": "CatalogItem",
  "type": "object",
  "properties": {
    "kind":    { "type": "string", "enum": ["file", "link", "web", "framework", "internal"] },
    "title":   { "type": "string" },
    "url":     { "type": "string", "description": "https only" },
    "file_url":{ "type": "string", "description": "Base44 file upload URL for kind = file" },
    "note":    { "type": "string", "description": "Why it helps, or the first 600 characters of a text file" },
    "task_id": { "type": "string" },
    "stage":   { "type": "integer", "description": "-1 = any stage" },
    "corner":  { "type": "string" },
    "step":    { "type": "integer" }
  },
  "required": ["kind", "title"]
}
```

### 1.4 Notification — add one kind

Add `"checkpoint"` to the `kind` enum. It fires once when a task reaches ladder step 55 (the peak point).

**Row-level security:** LedgerEntry and CatalogItem are shared across the app's users, like Task.

---

## 2. Ladder module — `src/lib/ladder.js`

Use the file `ladder-core.js` from the platform as written, exported as an ES module:

```javascript
// at the end of ladder-core.js, replace the root assignment with:
export const StepLadder = { build, zetaM1, cycle, block, omega, theta, STAGES, CORNER, FIRST, LAST };
```

It is a JavaScript port of `step_ladder.py` (mpmath, 60 digits). It agrees with `step_ladder_reference_105_v3.csv` to about 1e-15. Keep the CSV in the project as the reference and do not change the generating rule.

---

## 3. Additions to `src/lib/desk.js`

```javascript
import { StepLadder } from './ladder.js';

const LAD = StepLadder.build();
export const ROWS = {};
for (const r of LAD.rows) { r.log_coth = -Math.log(Math.tanh(r.xi)); r.zs = r.log_coth / 0.05; ROWS[r.step] = r; }

export const STAGES = [
  ['Mission/Conception', 'Mission', 'mission statement'], ['Cash flow', 'Cash flow', 'cash plan and margins'],
  ['Communication', 'Comms', 'message map'], ['Systems', 'Systems', 'process system'],
  ['Legal', 'Legal', 'contracts and compliance'], ['Product', 'Product', 'product'],
  ['Outcome/Perception', 'Outcome', 'outcome review']];
export const stageRange = s => [Math.max(5, s * 15 + 1), (s + 1) * 15];

// Ladder step of a task: the stage picks the 15-step band, progress the step inside it.
export function stepOf(t) {
  const [a, b] = stageRange(t.stage || 0);
  if (t.status === 'Done') return b;
  return a + Math.round(Math.min(1, calc(t).prog) * (b - a));
}

const HINTS = {
  Subject: ['Name who acts and why for the', 'Set the owner and intent of the', 'Agree the success measure for the', 'Confirm the team and leadership behind the'],
  Tools: ['Pick the instruments for the', 'Calibrate the instruments against the', 'Run a first measurement of the', 'Run a regression on results for the', 'Record tool settings for the', 'Check the tools against the rules for the'],
  Object: ['Produce the draft', 'Test the draft', 'Fix what the test found in the', 'Sign off the', 'Hand the finished work on from the']};

// Procedure hint: the second suggestion, from the task's step on the ladder.
export function procedureHint(n) {
  const r = ROWS[n], i = (n - 1) % 15, c = r.corner, k = c === 'Subject' ? i : c === 'Tools' ? i - 4 : i - 10;
  let s = `${HINTS[c][k]} ${STAGES[StepLadder.cycle(n) - 1][2]}.`;
  if (n === 55) s += ' Checkpoint: the peak point, review before rework begins.';
  if (n === 105) s += ' Final checkpoint: close the ladder.';
  return s;
}

// Library ranking for the selected task.
export function libraryScore(item, t) {
  const r = ROWS[stepOf(t)]; let s = 0;
  if (item.task_id === t.id) s += 3;
  if (item.stage === t.stage) s += 2; else if (item.stage === -1) s += 1;
  if (item.corner === r.corner) s += 1;
  s += item.kind === 'framework' ? r.log_coth : (0.5 - r.log_coth) / 2;
  return s;
}
```

Add to `conditions(t, norms)`:

```javascript
if (stepOf(t) === 55 && t.status !== 'Done')
  out.push({ kind: 'checkpoint', message: `${t.name} has reached the peak point (step 55). Review it before rework begins.` });
```

Add to `GLOSSARY`:

```javascript
['ξ', 'position reached', 'How far up the ladder the work has climbed.'],
['csch', 'target view', 'How the result looks from outside; the ladder aims it at 0.5279.'],
['coth', 'spread measure', 'How much room is left to move; it shrinks as work settles.'],
['zσ', 'confidence spread', 'The spread measure counted in normal spreads; below 3 means settle and check.'],
['laplacian', 'bend', 'How sharply the climb changes from one step to the next.'],
```

The Status update template's **Summary** adds: "It is at step {stepOf} of 105, in the {stage} stage." Its **Next steps** adds a second action line with `procedureHint(stepOf(t))`.

---

## 4. Pages and components

Tabs on the Desk page, in this order: **Tasks, Board, β Orbit, Ladder, Library, Editor, Keyboard, Sphere, Guide.** Alt + 1–9 switches tabs.

**Next-step bar (every tab):** under `nextStep().text`, add a smaller line: "Procedure hint · step {n} of 105 · {stage} · {corner}: {procedureHint(n)}".

**Tasks grid:** add a **Stage** select column after Status, and a read-only **Ladder step** column ("57 · Object") after Pace. CSV export adds Stage, Ladder step, Corner and Procedure hint.

**Board:** four columns, one per status. Drag a card or use its arrows to change status (writes a LedgerEntry and a status Notification). Each card shows owner, pace, progress, stage, step and the next step.

**β Orbit (dark console in both themes):**
- Task chips across the top select the task.
- Outer ring: 7 stage tiles labelled with step ranges; the task's stage turns to the bottom marker. Tapping a stage tile sets the task's stage.
- Inner ring: 8 pillars — Subject, Tools, Object, Outcome, Division of labour, Community, Rules, W = F × d. The pillar for the step's corner glows amber and turns to the bottom.
- Hub: β with the `nextStep().btn` label. Pressing it runs `nextStep().act` and writes a LedgerEntry. Each step the task moves spins the inner ring once.
- Gate badge under the hub: "zσ {value}", amber below 3.
- Readouts, plain word first with the maths term small beside it: next step, procedure hint, position reached (ξ), work done incl. rework (β share), gap to target view (csch ξ − 0.5279), confidence spread (zσ), net gain so far (α).
- Buttons: +1 done; Open library for this task. Below: the task's ledger.

**Ladder:** chart of a chosen measure (ξ, β share, perception gap, log coth ξ) over steps 5–105 with stage bands and dashed checkpoints at 55 and 105. Each task is a numbered dot at its step; tapping one selects it. A table lists task, stage, step, corner and hint.

**Library:** add files (Base44 upload, stores `file_url`), add https links, and **Research tools on the web** (Base44 `InvokeLLM` with `add_context_from_internet: true`, prompt as in the platform page, response schema `{items:[{title,url,why}]}`). Items are tagged to the selected task and ranked with `libraryScore`. Filters: All, File, Link, Web, Framework, Internal. Seed six items: the four triangle frameworks, `step_ladder.py`, and this build file.

---

## 5. Seed data changes

Give the v1 sample tasks these stages: Cold room stock count 3, Rider dispatch reconciliation 1, Supplier invoice batch 1, New lender onboarding 4, Market price survey 5, Warehouse layout redesign 3.

---

## 6. Checks

- [ ] Changing a task's status on the Board changes it in the grid, orbit and ladder.
- [ ] Pressing the β hub does the same thing as the next-step bar's button, and adds a ledger line.
- [ ] A task with stage 3 and 78% progress sits at step 57 (Systems · Object) on the ladder.
- [ ] A Done task sits at the last step of its stage.
- [ ] Reaching step 55 creates one "checkpoint" notification, not one per render.
- [ ] `ladder.js` reproduces k = 19.0406855867063 and csch ξ₁₀₅ = 0.5279.
- [ ] The writing assistant flags ξ, csch, coth, zσ and laplacian with their plain words.
- [ ] Library research results only link https URLs, and are shown as text, never HTML.
- [ ] No sideways scroll at 400px wide on any tab.

## v3 additions: shared data, Work Value Ledger, planner

### Entities
- **WorkCertificate** (WVU, editors write only): serial, holder, taskId, task, routine, routineName, unit, qty, base (UGX), band, step (0–0.20), rate (UGX), grade (A/B/C), q (1.00/0.90/0.75), ugx (reference value at mint), peg (UGX per WVU at mint), wvu, backingId, ratioAfter, at, prev (hash of previous certificate), hash (SHA-256), mintedBy, transferable=false, void, voidAt, voidBy. There is no transfer operation.
- **BackingEvidence** (contributors write): cls (output | production | asset), taskId, what, value (UGX), qty, f (asset: inspBy, inspD, photo, title; output: del, cp, sig, signed; production: meth, log), by, ts.
- **Verification** (editors write only), keyed by evidence id: ok, sig (fingerprint of the evidence when verified; editing the evidence voids the verification), by, at, value.
- **WvuConfig** (editors write only): peg, rates[{key, name, unit, rate}], fx[{code, per (UGX per unit), date}], publishedAt.

### Mint rule (all must hold)
Step 105 closure (Done, stage 6 Outcome) · no missing items · verified output or production evidence for that task, not used before · no live certificate for the task · named holder · published rate > 0 · 0 < qty ≤ verified qty · verified backing ÷ (outstanding UGX + this mint) ≥ 1.00 · minter is an editor.
Value: ugx = round(qty × base × (1 + band step) × q), where band step is fixed by the holder's earlier certificates in the routine: 0–2 → 0, 3–9 → 0.05, 10–24 → 0.10, 25–49 → 0.15, 50+ → 0.20 (cap). wvu = ugx ÷ peg.

### Planner
State (step 5–105, missing 0–3, evidence 0/1/2, certificate 0/1). Moves: step, block sprint (0.85 × the summed step costs, only with nothing missing), clear a missing item, submit evidence (step ≥ 91), verify (at 105), mint. Step cost = 1 + 2|inc_n|/max|inc|. An 8→32→32→1 MLP trained by approximate value iteration (target net every 25 updates, 3,000 updates of 96) gives h; weighted A* uses f = λg + h with λ = 0.6.

## v4: Measure (work value calculator)
- **Task** gains `project` and `wv` {isco, edu, exp, t1, lr, locf} and `hist` [{d, v}] (quantity done at the end of each day; d '' is the baseline).
- **CalcConfig** (editors write only): cur, rates {1..4 per hour}, soc, oh, ct, mg, fxs, usd, eur, ppp, fee, vol, fxDate.
- WVU(q) = P(q) ÷ (rate₁ · location), with P = T₁·Σnᵇ · rate(skill) · fit · location and b = log₂(learning rate). Planned = WVU(target), earned = WVU(done), today = WVU(done) − WVU(done at the end of yesterday). β = earned and not yet certified; α = certified.
- The ledger's UGX per WVU = the skill level 1 hourly rate, so certificates and measured work share one unit. The "Set base rates from Measure" action sets each routine's base rate = P/q at zero experience; the ledger's experience bands then add the fixed, capped rises.

## v5 — Standards, templates, work study, regression

**Task fields added:** `tpl` (template key), `wv.rating` (performance rating %, default 100), `wv.allow` (allowances %, default 9), `wv.ttype` (RC/RM/NRA/NRI/NRM), `wv.novelty` (routine/new), `obs` (integer counts per period), `obsSample` (true when the series is simulated).

**Standard hours:** H = T₁·Σnᵇ × (rating/100) × (1 + allow/100). Rating is clamped to 50–150%. Allowances follow ILO work study: 5% personal needs + 4% basic fatigue.

**Process level:** level 1 is routine at skill 1–2, level 2 routine at skill 3–4, level 3 new at skill 1–2, level 4 new at skill 3–4. Routine work expects a flat Poisson model, new work a sech-bell model. These thresholds are REI defaults, not ILO rules.

**Regression:** flat and sech Poisson fits, needing at least 8 periods. LR test with χ²(2), where p = e^(−LR/2). Deviance = 2Σ[k ln(k/μ) − (k−μ)], divided by df = N − k. Per-period flags use 2.5% tails. The next-period target comes with a 95% Poisson band. Implied hours per unit = (ILOSTAT weekly hours ÷ 6) ÷ λ.

**Entity StandardRef (static):** ILOSTAT Uganda (via sdmx.ilo.org):
- DF_EAR_EHRA_SEX_OCU_CUR_NB: hourly earnings by ISCO major group, 2021
- DF_HOW_TEMP_SEX_OCU_NB: weekly hours, 2021
- DF_CPI_NCYR_COI_RT: CPI, 2022–2026; uplift ×1.254
- DF_GDP_2HRW_NOC_NB: output per hour, Int$ 3.2 (2026)

Preset skill rates in UGX: L1 1,425; L2 2,512; L3 7,091; L4 15,391.

**Templates:** 12, each keyed to an ISCO-08 unit group (4321, 4311, 4323, 3312, 4227, 2141, 7233, 4132, 2424, 8322, 9112, 2512), with prerequisites that can be pushed into `missing`.

## v6 — Switchboard integrated (from the Worksurface Switchboard artifact)

All measures are derived from the existing Task record, so nothing is entered twice:
- i = cost
- Σ = value × min(1, done/target)
- j = done ÷ days since start
- k = max(0, days to due − remaining ÷ j)

Each measure is scaled to its column maximum. A link holds when v[a] > v[b]. Score = Σ(4−x)·v ÷ 10 × 100.

New field: `Task.people` (comma list, defaulting to the owner). `st.sb = {mode, custom, th}` is a per-browser view setting.

Lmn is the cosine of the centred scaled vectors. Modules come from union-find at threshold th and are used as departments.

Norms N1–N8: coupling, push–pull, harmonic correlation, coπξ reach (hop weights (√ζ(h+1)−1)/(√ζ(2)−1), 5% cut-off), missing to start, links held, Conway congruence, collaboration harmony.

Guidelines G02, G03, G06, G07, G10, G11, G12 and G13.

Unit limits use standard hours from Measure. Readiness runs Align→Operate; ranks run Trainee→Head.

Not ported, because the platform already covers them:
- sphere (Sphere tab)
- 104-step compass (Ladder)
- reaction ledger (activity ledger + shared db)
- Poisson/cok! and Fibonacci (Measure regression)
- vacuum list (missing items)

## v7 — Start: organization setup wizard

**Entity Organization** (`config/org`; editors write, team reads):
- name
- isic (ISIC Rev.4 section A–U)
- size (micro ≤4 / small 5–49 / medium 50–100 / large; Uganda MSME bands)
- locf (location factor 1 / 0.9 / 0.8 / 1.25)
- district
- teams[] {name, lead, people, isco (major group)}
- at

**Sector map** (REI starting suggestions): each ISIC section → suggested teams and templates. Templates go to teams by name hint first, then by matching ISCO group.

**Task fields added:** `people`, `project`, `ops[] {s, done}`.

**Operations steps:**
- Routine β: prerequisites, assign, daily batches, daily count, quality check, evidence, close and certify.
- New task: define outcome, list what's missing, design routine, pilot, measure learning curve, standardise as template, close and certify.

**Template effects:** the template's checklist becomes `missing`; `wv` = template wv + location factor + novelty.

**Checks shown before creating:**
- Team load = standard hours ÷ (people × ILOSTAT weekly hours × weeks to due); over 100% = over capacity.
- Alignment = the team's ISCO major group vs the template's.

The Start tab opens first until setup is done or skipped.

## v8 — Setup covers all 21 ISIC sections

New templates and their ISCO-08 unit groups:
- extract: 8111
- line: 7413
- meter: 9623
- water: 3132
- waste: 9611
- inspect: 3112
- security: 5414
- contact: 4222
- case: 3359
- event: 3332
- household: 9111

Suggestion sets added for B, D, E, L, N, O, R, S, T and U. Suggested work is pre-ticked only when the team's ISCO major group matches the template's.

## v9 — Structural flow after setup

Organization → teams → projects → tasks → people.

**Task field added:** `team`, set at setup. For older tasks it is matched by owner = team name or lead, or by a shared person.

**`obAlign(removeSamples)`** runs on create and from the "Align the rest of the platform" button. It:
- removes the sample tasks and their reviews;
- assigns teams;
- rebuilds the Work value routine rates as one per task (rate = calcRate(t), unit from the template; sample routines dropped);
- sets peg = skill-1 rate;
- publishes config/wvu (editors only).

**Where teams now appear:**
- Measure: a Teams scope, which becomes the default after setup; the organization row uses the org name.
- Switchboard: unit limits group by team instead of link modules.
- Header: shows the org name, ISIC section and district.

## v10 — Core modules, labour allocation, coordination, k! risk

**Team fields added:**
- `kind`: core | ops
- `key`: mgmt | fin | hr | ict | core
- `n`: headcount

**Organization field added:** `total`. Default by size: micro 3, small 20, medium 75, large 150.

**Core modules:**
- Management: 5% of headcount
- Finance: 6%
- Human resources: 3%, from small size up
- ICT support: 2%, from medium size up
- Micro organizations get one "Management and administration" module plus a single Operations team.
- Remaining headcount goes to operations teams in proportion to the FTE their ticked work needs (+0.25 so a team with no ticked work still gets people).

**New templates:**
- review: 1120 Managing directors and chief executives
- payroll: 4313 Payroll clerks; checklist includes PAYE and NSSF
- recruit: 2423 Personnel and careers professionals

**Sizing:**
- Default work quantities scale with total ÷ 20.
- FTE = Σ standard hours ÷ (ILOSTAT weekly hours × weeks to due).

**Coordination plan:**
- Management ↔ all: weekly review
- Finance ↔ each operations team: monthly close, including the team's evidence classes
- HR ↔ each operations team: monthly
- Operations teams ↔ each other: weekly handoff
- ICT ↔ all: as needed

Synergy flags:
- an over-capacity team, with a lender team of the same ISCO major group at under 60% load;
- low coverage of people's time by the ticked work;
- single HR person;
- micro organizations.

**Known-facts panel:** per team, ILOSTAT hourly pay at 2026 prices against the organization's rate × location factor; weekly hours; monthly payroll = headcount × rate × weekly hours × 52/12.

**k! overload risk:**
- λ = units due ÷ working days (6-day week)
- c = (team people share by hours) × (weekly hours ÷ 6) ÷ (hours per unit)
- P = 1 − F_Poisson(⌊c⌋; λ)

## v11 — Members, roles, position ranks, RACI

**`Team.members[] {name, role, isco, fix}`** is generated from headcount:
- Core modules take their roles in order: head role first, then the second role repeated. Micro uses the Management, Finance and HR roles.
- Operations teams: seat 1 is "<team> lead"; the rest cycle through the occupation titles of the team's templates.
- `fix` = the role was edited by a user and is kept on regeneration.
- `lead` and `people` are derived from members. An unnamed seat's label is "<role> #n".

**Position rank (from role):**
- 8 Head: managing director, head, chief
- 7 Manager
- 6 Lead
- 5 Senior: ISCO 2
- 4 Specialist: ISCO 3
- 3 Associate: ISCO 4–8
- 2 Assistant: ISCO 9

The Switchboard's performance rank (from the work) is shown beside it.

**`Task.raci {A, R[], C[], I[]}`:**
- A = team lead
- R = the next ceil(FTE) members, at least 1
- C = Finance and HR leads
- I = Management lead
- `owner` = A; `people` = A + R

**Step 4 "Roles and responsibilities by project":** project → task → A/R/C/I, each with person, role, team, position and responsibility. Density = people on a project or task ÷ organization headcount.

**Switchboard:**
- People table: team, role, position rank, and the A/R role on each task.
- Unit limits: each person shows their role and A/R.
- "Roles on this task" appears in the bot card.

## v12 — Measure: People view with members and roles
- Measure › People lists one row per person: everyone on a task (A + R from the RACI), plus every roster member from Start.
- Each task's measures (planned, earned, today, β, α, price) are split equally among the people on it (weight 1/n), the same split the Switchboard uses.
- Columns: Person (tasks with A/R and their share), Team · role, Position rank (8-step pips: Trainee…Head), then the usual WVU columns.
- Roster members with no task yet show "not on any task yet". Rows are sorted by planned WVU.

## v13 — Progress regression and suggestions throughout the platform
- rgIns(task): the next-period target and its 95% Poisson range.
  - With 8+ periods of counts it is fitted (flat vs sech).
  - Until then it is planned: units left ÷ days to due.
  - It also gives the pattern, whether the task is on course for its due date, and suggested actions: add people (from the fitted rate per person), review the template or novelty, check unusual periods, log daily counts, the implied hours per unit, and a suggested template.
- rgGroup(tasks, weights): rolls tasks up by team or department, project, organization or person.
  - Adds up the targets and the units needed a day, and counts fitted, planned, short and to-review tasks.
  - Fits the combined series when there are 8+ periods.
- Where it appears:
  - the next-step bar on every tab (task, team and project);
  - Board cards;
  - the Switchboard bot card;
  - the Planner, with days of work left;
  - Editor status reports (Progress section);
  - Measure: a "Next period" column in every scope, plus a Tasks / Teams / Projects / Organization selector on the regression table;
  - Start: regression by department and by project;
  - Work value: expected next-period WVU and UGX by department, project, organization or task.

## v14 — Editor & keyboard tab; tesseract timer, quantities and network dial
- Editor and Keyboard are one tab, placed after Tasks. Alt+2 opens it, and old 'keys' state redirects to it.
- Sphere timer: start, pause and stop the timer on the selected task. +1, +5 or n add to t.done, so the counts feed the history and the regression.
  - Saved sessions go in t.sess: {d, at, min, q}, the last 40 kept.
  - A running timer is kept in localStorage 'ws-timer' on each device.
  - A header chip shows it on every tab.
- Live read-outs: elapsed time, quantity, rate an hour, minutes per unit against standard, performance, β WVU this session, today against the regression target, and time to finish.
  - Standard time comes from the H differences in wvCalc.
  - Rate and performance show only after 1 minute.
- Units-per-minute chart with a dashed standard-rate line.
- Tesseract dial:
  - an outer 60-tick clock ring, with a minute arc and a sweeping second dot;
  - a network ring of up to 24 task nodes, sized by planned WVU, with a pie of progress and coloured by pace;
  - chords for shared people, team or project;
  - dashed spokes into the 8 tesseract cells;
  - nodes can be clicked to select a task;
  - read-outs in the corners.
- Fix: canvas colours now resolve the theme's light-dark() CSS variables through a probe element. Before this, the tesseract drew every pace in orange.

## v15 — Timer and network dial in the Switchboard
- Switchboard has two new cards: "Live dial: timer and network" and "Timer and quantities". Both use the same timer as Sphere (one running timer, saved in localStorage 'ws-timer').
- Dial mode 'sb':
  - Chords are the Lmn edges at or above the threshold, with width 1 + 3·L.
  - A chord is solid green when the two tasks share people (Conway congruent) and dashed red when they don't.
  - Three arcs round each node show its chain links: green when held.
  - The centre shows the timer clock, the selected task's chain (i > Σ > j > k, with ≯ where a link is broken) and today's share of the regression target.
  - Clicking a node selects that task.
- The Switchboard read-outs (session quantity, live rate, performance, today against target) refresh every second while the timer runs.

## v16 — Möbius ledger closures on the tesseract; timer and department dial in Measure
- **Sphere: Möbius band round the work sphere.**
  - mobTask(t) runs the REI ledger (z₀, step size and N taken from the Standards inputs) up to the task's ladder step n, scaled to N.
  - Each step adds a csch term (process ξ) and a sech term (outcome η). The partial sums are checked against the closed forms coth z₀ − coth zₙ and tanh zₙ − tanh z₀ (telescoping residual).
  - K = target ÷ the full Ση, so the ledger-expected output is K·Ση(n), compared with the count.
  - The strip has one segment per step: orange for csch and green for sech, filled up to n with brightness set by the term's size. A marker shows the current step. The band turns with the 4D rotation.
  - Being one-sided, the halves swap after one lap: sign −1 at 105, back to +1 at 210.
  - Read-outs: both sums, both closed forms, the residual, share of outcome, expected against counted, and R. There is also an organization-wide summary and a show/hide button.
- **Measure: "Live dial: timer and departments"**, plus timer and quantities.
  - Nodes are grouped by team, with a coloured department arc and label for each team and lines joining tasks in the same team. Node size is planned WVU and the fill is WVU earned.
  - The centre shows the organization's WVU today, earned against planned, and the session's WVU.
  - Read-outs: session quantity, rate, WVU and UGX this session, performance, and today against target.
- The shared tmMini(prefix) helper renders the timer controls for both Switchboard and Measure.

## v17 — WVU blockchain registry and Start ledger (csch/sech)
- **What it is:** a registry rebuilt by each member from the shared records (tasks, ledger, backing, verify, wvu, config/org). Every member derives the same hash-linked chain, so anyone can check it. It is not a public cryptocurrency, and WVU stay non-transferable.
- **Block 0 (genesis), type REG:**
  - the organization's registration: name, ISIC, size, district, teams, date;
  - the ledger parameters: z₀, step size, N and the 105/210 cycle.
- **Block k:** one per calendar day of transactions, in timestamp order.
  - STEP: a task's ladder advance from step a to b, from the ledger entries. It holds Σcsch (process ξ) and Σsech (outcome η) over those steps, plus the closed forms coth z_a − coth z_b and tanh z_b − tanh z_a.
  - EVID: backing evidence submitted.
  - VERIFY: evidence verified or rejected.
  - MINT: WVU certificate, carrying that certificate's own chain hash.
  - VOID: certificate voided.
- **Block fields:**
  - tx hash = SHA-256(tx);
  - Merkle root of the tx hashes, pairwise, with an odd last hash duplicated;
  - state = running Σξ, Ση and live WVU;
  - hash = SHA-256([index, date, prev, root, state]).
- **Checks:**
  - prev links;
  - each STEP closes against its closed forms;
  - each task's STEPs sum to its ledger from step 0 (telescoping);
  - chain WVU equals live certificates.
- **Holder registry:** address = 'wvu1' + the first 20 hex characters of SHA-256('holder:' + org + ':' + name). The balance counts live certificates only.
- **Work value tab:** a card with the totals, the checks, the blocks newest first (tap a block to see its transactions), Show more, Copy as JSON, and the holder registry.
- **Start tab:** a "Start ledger: registry genesis" section in the organization card. It shows the genesis hash, the registration date, the ledger parameters and the number of blocks since. A department table shows Σcsch, coth z₀ − coth zₙ, Σsech, tanh zₙ − tanh z₀, whether they close, and the share of outcome.
- **Caveat:** the shared ledger keeps its last 400 entries, so in a very busy desk the earliest STEP entries can drop out of the rebuilt chain.

## v18 — Blockchain registry inside the Sphere tesseract
- **Layout:** the latest 16 blocks sit on the tesseract's 16 vertices. Block j of the window goes to vertex gray(j) = j XOR (j >> 1).
  - Consecutive Gray codes differ in one bit, so each chain link is a real tesseract edge. The chain traces a Hamiltonian path through the 4D cube and turns with it.
  - Path colour: gold (--warn) when all registry checks pass, red when any fails.
- **Vertex colour** shows the block's main transaction: REG ink, VOID bad, MINT warn, VERIFY/EVID ok, STEP acc.
  - The tip block pulses.
  - Blocks holding the selected task's entries are outlined.
  - Each vertex is labelled #i.
- **Sphere card "Blockchain registry in the tesseract":**
  - a show/hide button;
  - read-outs: the block window, tip hash, verification, Σcsch ξ · Σsech η, live WVU and number of holders;
  - the selected task's last 8 chain entries with their block numbers.
- **When it updates:** buildChain() runs on every Sphere render, and the canvas redraws when it finishes.

## v19 — Mint certificates to the blockchain registry
- **Work value › WVU blockchain registry › "Mint a certificate to the chain":** a table of every task with readiness: step 105, nothing missing, verified non-asset evidence that hasn't backed a certificate, and no live certificate yet.
  - "Mint to the chain" runs the same mint as the form (mintCalc gates: holder, rate, quantity, reserve ratio ≥ 1, editor). The new certificate becomes a MINT transaction in today's block.
  - "Prepare" fills the mint form for tasks that aren't ready, and shows the first failing gate.
- **"Certificates on the chain":** one row per MINT transaction.
  - Columns: certificate, holder, registry address, WVU and UGX, block and position, transaction hash, and whether the Merkle proof checks out.
  - The Receipt button opens an on-chain receipt with the block hash, transaction hash, Merkle root, Merkle proof (sibling hashes with L/R sides), proof check, certificate hash, previous certificate and void status. It can be copied as text.
- **Merkle proof:** at each level, the sibling is the neighbour hash, or the hash itself when it is the odd last one. Hashing along the path, L: sibling+current or R: current+sibling, must reproduce the block root.
- **Tested end to end:** evidence submitted, verified, minted to the chain, receipt proof valid, holder registered, then voided. After the void, chain WVU and live certificates were both 0 and all checks passed.

## v20 — Blockchain registry on the Switchboard
- **New Switchboard card, "Blockchain registry on the Switchboard":**
  - read-outs: blocks, tip hash, verification, live WVU, how many tasks have their progress fully on the chain, and the number of Lmn modules;
  - a table in Switchboard rank order with these columns:

    | Column | Shows |
    |---|---|
    | Chain held | The i>Σ>j>k links, green when held |
    | Blocks | Which blocks hold the task's entries |
    | Step now · on chain | The ladder step against the last STEP recorded; a red dot means progress not yet on the chain |
    | Σcsch ξ · Σsech η | The task's ledger entries on the chain |
    | Certificates · WVU | Certificates and WVU on the chain |
    | Next on the chain | Mint to the chain (runs mintToChain and opens Work value), log progress, the missing gate, or steps still to climb |

  - a roll-up by Lmn module: tasks, links held, chain entries, Σξ, Ση and live WVU.
- **Dial:** the latest 12 blocks are drawn as linked squares across the lower arc, coloured by block type. The path is gold when the chain is valid and red when it isn't. Squares holding the selected task's entries are outlined.

## v21 — Möbius integration review fixes (18/12/2026)

Review saved as `docs/REVIEW_mobius_integration.md`. Fixes 1–5:

1. **Expected output by process level.** `mobTask` now expects `target × n/N` for routine (flat) work and a centred sech bell for new work: `(tanh(−3 + 6n/N) − tanh(−3)) ÷ (tanh 3 − tanh(−3))`. The guide's real-β outcome share Ση stays as a readout, labelled front-loaded.
2. **Shared ledger settings.** `mobP()` reads `st.lcfg`, kept in editor-only `config/ledger` (`{z0, b, N, publishedAt, by}`). Standards inputs are for exploring; editors use "Make these the organization's ledger settings". A change is recorded on the chain as an `LCFG` transaction.
3. **Append-only sealing.** Editors use "Seal closed days" to store the verified chain prefix in editor-only `config/chain` (`{blocks, hash, upTo, at, by}`). Members re-verify every sealed block (tx hashes, Merkle roots, links, block hashes) and derive only unsealed records. Each task's last sealed step carries forward, so trimming the 400-entry activity log no longer rewrites history. Records dated in a sealed day but not in the seal go into today's block, marked "late or amended". Hashing uses canonical JSON (sorted keys) so it survives the database round trip. New check: sealed blocks re-verified. Task check is now "spans contiguous from step 0" plus closed-form sums when the settings have not changed since.
4. **Kampala days.** Blocks are keyed by UTC+3 date (`dayKey`).
5. **Caption.** The Möbius half-twist is described as the rotation case β = iθ (θ = π/105: −1 at 105, +1 at 210); the real-β ledger telescopes without a sign change.

Tested at 1280px and 400px: seal, trim the log, reload (still valid), tamper a sealed tx (check fails), publish settings (LCFG tx, chain valid), no page errors and no overflow on any tab.

## v22 — Tab switch shows the tab (18/12/2026)

On phones and short windows the tab content starts below the header and the next-step card, so a tab click looked as if nothing happened. A tab click now scrolls the tab bar to the top of the screen (when the content would otherwise be off-screen) and keeps the chosen tab button in view in the scrolling tab bar.

## v23 — Related pages fixed for phones; project summary (18/12/2026)

- Worksurface Desk (artifact 1797631736-6ffb): a tab tap scrolls the tab bar to the top when the content would be off-screen. Copy in `related/worksurface-desk/`.
- Work Value Calculator (artifact 1797631737-c8c7): on screens up to 900px a bar fixed at the bottom shows the live price, pulses when Work type or the estimate method changes, and jumps to the result. Copy in `related/work-value-calculator/`.
- Project summary and alignment review written as a doc: https://claude.ai/artifact/DUa1grE2ajfcuVLQprwaoy

## v24–v25 deployed (20/12/2026)

The artifact now matches `main` at d33b768: integrity repair v24 (pull request #1) and process dynamics v25 (pull request #2). The artifact serves four files: `index.html`, `ladder-core.js`, `integrity-core.js`, `dynamics-core.js`. Checked in the artifact viewer: all tabs load, Dynamics renders, no page errors. Known gap: the Dynamics "Export scoped JSON" button uses a plain download, which the artifact viewer blocks; it works on GitHub Pages.

## v25.1 — Dynamics export works in the artifact (20/12/2026)

The artifact declares the `downloads` capability. "Export scoped JSON & tensors" saves through the viewer, which asks the viewer to confirm the file. If saving isn't available in that view, the JSON is copied to the clipboard instead. Outside the viewer (GitHub Pages, a local server) the ordinary browser download is used, as before. Tested: unit tests 27/27, browser smoke at 1280 and 400 px, and a real download of the JSON file.

## v2.1.1 — Hub fixes for phones; artifact synced with v2.1 (21/12/2026)

- Phones (700px wide or less) start with the Workspaces hub collapsed, so the tabs sit about 980px down instead of 1,650px.
- The fixed "Next valid action" bar is hidden on phones; the next-step card already shows the same action. On wider screens pop-up messages sit above the bar instead of on it.
- The hub names each view with its tab button's own label (Measure, Work value, Sphere, Start, ...), so the hub and the tabs always match.
- `tests/browser-smoke.cjs` checks all three, and expands the hub on phones before using it.
- Artifact 1797847706-a99f serves the nine files the page loads (see CLAUDE.md). Checked in the artifact viewer: no errors; hub, 11 dimensions and themes work.

### 23/12/2026 — Public portal / brand experience review branch
Add a static welcome page, searchable master index, fourteen feature guides and shared brand/layout contract, retaining the original root demo and engines. Theme preference is shared with GUX v2.1; link to selected existing views without advancing work. Claude calculators remain described as prototypes, not integrated. The branch is a GitHub website review only; the Claude artifact is not updated and no artifact version ID or production deployment is claimed. See PUBLIC_PORTAL_STANDARD.md.

### 24/12/2026 — Artifact 1798145734-85a6: shared calculations and Guide v0.3 planner
- The artifact now serves 16 files: the nine earlier ones, plus `calc-core.js`, `framework-contract.js`, `portal/guide-panel.mjs` and the four `guide-engine/` files. `index.html`, `dynamics-core.js` and `v2/web/workfield.js` are updated to match `main`.
- Every value formula comes from `calc-core.js` (task progress, earned value, pace, pricing, WVU in skill-1 hours).
- Planner view: Guide engine v0.3 card ("Order of work across departments"). Each Guide file is checked against `guide-engine/manifest.json` before it runs.
- Outside the public site the portal links open the public Worksurface site, and the same-tab "Share local task summary" button is hidden (the artifact frame blocks `confirm()` and has no Mission control page).
- Checked in the artifact viewer: no page errors; the hotel board plans at cost 147, priority rule 149, proven best; the Tasks view shows values.

### 29/12/2026 — Artifact 1798573136-9eb6: File guide, pilot links and Guide safeguards
- The artifact now serves 18 files: `guide-engine/guard.mjs` and `portal/file-guide-panel.mjs` are added; `index.html` and `portal/guide-panel.mjs` are updated to match `main`.
- Library view: File guide card, for the File Analyzer that runs on the owner's computer. The artifact preview cannot call that computer, so after Connect it points to the File guide on the live site.
- Portal links to 07 Project plan, 08 Peak staffing, 09 Priority queue and 15 Payroll shadow (from merge #11); they open the public site.
- Guide: boards are checked by `guard.mjs` before planning, and results say "engine-reported lower bound" and "engine reports proven best".
- Checked in the artifact viewer: no page errors; the hotel board plans at cost 147, priority rule 149, engine reports proven best; the Library view shows the File guide card.

### 30/12/2026 — Artifact 1798595641-c891: File guide analyses files as they arrive
- `portal/file-guide-panel.mjs` updated to match `main`: an "Add files for analysis" picker, files added with the Library's "Add local files" also sent to the File guide when it is connected, a live "analysing …" line, and a Sensitive mark on files whose passwords or keys were hidden.
- The artifact preview still cannot call the owner's computer, so uploads from the artifact point to the File guide on the live site.

### 30/12/2026 — Artifact 1798600278-bc01: co-series operators (step 1)
- `calc-core.js` and `framework-contract.js` updated to match `main`: `operatorStatement`, `OPERATORS`, `OPERATOR_TEXT` and `standardMinutes`, and the seven operator keys registered (SDD `docs/CO_SERIES_OPERATORS_SDD.md`). No screen uses them yet, so the app looks and behaves the same.

### 30/12/2026 — Artifact 1798600725-6f66: coρ and coπ in the Measure view
- New "Cycle time and workload (coπ, coρ)" card in Measure for the selected task: statement, reason and next step from `calc-core.js`, never the angle; hours above 8 a day flagged and not counted as capacity; labelled sample figures (SDD hotel rooms example).
- Work-study factor now uses `WorksurfaceCalc.standardMinutes`. Test: `tests/browser-co-operators.cjs` (400 and 1280 px).

### 30/12/2026 — Artifact 1798601658-f62e: lifting check in the Measure view
- `calc-core.js`: `liftingLimit` and `liftingCheck` (revised NIOSH equation; multipliers checked against the CCOHS tables).
- Measure: "Lifting check" card before the coρ/coπ card, with exclusions, the factors that lower the limit most, labelled sample figures, and an Unsafe line at the top of the coρ/coπ card when the lift is over the limit.

### 30/12/2026 — Artifact 1798611656-6cc5: coτ, coλ and workload lift in the Measure view
- "Waiting and flow (coτ, coλ)": oldest open task against its allowed hours (task and organization), and forward hand-offs per closed day from the Dynamics log against a target.
- "Workload lift: work units and energy": WVU from skill level, experience, education and quality grade, beside ISO 8996 energy (kJ) and kJ per WVU per profile. The NIOSH card is now "Physical lifting check (safety)".
- `calc-core.js`: `oldestWait`, `handoffFlow`, `workloadLift`, `WORK_ENERGY_CLASSES`.

### 30/12/2026 — Artifact 1798612731-08eb: File guide says why a file was not summarised
- Library: "Added to the library only, not summarised" when the File guide is not connected; "sent to the File guide" when it is.
- File guide panel: "Recently read files" with each summary or failure reason, linked project or "not linked yet", and Try again.
- Analyzer: missing model named with the `ollama pull` command (files wait, not failed); a slow model is a failure with its reason, not "offline"; new `GET /files` (also on the team server).

### 30/12/2026 — Artifact 1798619680-4f70: one clock and a work calendar
- `calc-core.js` time module, the one home for time and date maths, in Kampala time (UTC+3): `workCalendar` (work days, hours, break; Uganda's fixed public holidays, Good Friday and Easter Monday; extra holidays such as Eid and company closures), `workState`, `workingHoursBetween`, `addWorkingHours`, `deadlineCountdown`, `elapsedSince`, `finishEstimate`. Each takes "now" as an argument, so every page and test shares one clock.
- New Calendar view (Measure group): live clock, month calendar with holidays, starts and due dates, work-calendar settings, a deadlines-and-counters table (time since start, countdown, timer time, standard work left, estimated finish, on track or late), and a report card per task and project (co-series statements with Unsafe first, copyable as text).
- Header chip shows date, time and work state on every view. `TODAY` follows the clock and re-renders at midnight.
- Reported on, delegated (new owner) and finished are stamped once, at the moment seen. coτ "waiting since" now uses the latest of a Dynamics hand-off, a delegation or a progress report; the wait can be counted in clock hours or working hours. coρ can take "hours each in a day" from the work calendar.
- Tests: `tests/time-core.test.cjs`, `tests/browser-calendar.cjs` (fixed clock, 400 and 1280 px), Streamlit `Clock` test through the bridge.

### 30/12/2026 — Artifact 1798624498-c5dd: scheduling, period summaries, status checks, delivery review, automatic messages, theatre mode
- `calc-core.js`: `scheduleWork` (each owner works one task at a time, earliest deadline first, on the work calendar; people on a task share it), `periodRange` (work day, Monday-to-Sunday work week, work month), `periodStatus` (scheduled, timed and reported work; due, delivered on time, late, delivered with no finish time, overdue; by group), `verifyStatus` and `STATUS_CHECKS`, `deliveryReview`.
- Calendar view: month, week and day views; layers for tasks, projects, organization (holidays, rest days, closures), schedule and deadlines; Schedule card; Summary by period grouped by owner role, team, project or task, with a coρ load statement per group; Status checks; After the deadline: delivery review (Accepted, Accepted late, Needs rework); Automatic messages with rules and settings.
- Automatic messages go to the in-app notifications only (no email or text message), once per task per day: reply on delegation and on a progress report, deadline near, deadline passed, status checks, coτ waiting too long, end of work day, work week and work month summaries. The estimated finish everywhere now comes from the schedule (the owner's queue).
- Theatre mode for leads: full-screen outlook by team, owner role, project or task for a work day, week or month; Esc closes. Counts work and load, never rates a person.
- Tests: `tests/time-core.test.cjs` (13), `tests/browser-calendar.cjs` extended, Streamlit `Clock` tests.

### 01/01/2027 — Artifact 1798806586-a4ee: Economy view, economic bulletin page 21, construction and guest cost calculators
- Economic bulletin and cost tracker added from the owner's package (SDD `docs/ECONOMIC_BULLETIN_SDD.md`): `economy/index.html` (registered as page 21), `economy/feed.json`, `economy/rates.json`, `economy/markets.json`, `economy/economy-core.js`, `economy/costs-core.js`, `economy/costs-ui.js`, `economy/costs.css`. Tests `tests/economy.test.cjs`, `tests/costs.test.cjs`.
- `calc-core.js`: `constructionEstimate` (bill of quantities, crew with NSSF, plant diesel, site power, overhead, contingency, price rise to mid-job, cost of waiting to be paid, margin, VAT; coϒ of price and of an agreed fixed price against cost), `plannedSpend`, `guestNightCost` (cost per occupied room-night and per guest, break-even rate and occupancy, monthly gain, food-price test; VAT handled above UGX 300m a year).
- New Economy view (Value workspace): Operations headlines recalculated every minute on the one clock from the task list, both calculators and the bulletin; the briefing for the organization's line of work (from its ISIC section); "Create task" on each suggested action, after confirmation, with the sources in the task log; both calculators, the one for the organization's line of work first; "Create task with this cost and price" for a construction job.
- Tests: `tests/economy-calculators.test.cjs` (9, hand-worked), `tests/browser-economy.cjs` (fixed clock, 400 and 1280 px), smoke and Streamlit page counts raised to 18 tabs and 21 pages.

## Version 1798808011-8d16 (01/01/2027): Tenders and bid offers

- Economy view: new "Tenders and bid offers" card. Tenders from `economy/tenders.json` are matched to the organization's specialisms (chosen in the card), its ISIC sector and the kinds of tender wanted, with the best match first.
- Each tender shows how far it is confirmed: Official (buyer's own site or e-GP), Press report, or Lead (aggregator only; confirm on the official notice). Links go to the source.
- Time left is counted in working days on the one clock and work calendar (`calc-core.js` `tenderMatch`); tenders with fewer days left than the days you need to prepare are marked "Too little time to prepare".
- "Create bid task" asks for confirmation, then adds a task due on the closing date, with four open items and the sources in its log.
- Operations headlines gain one line: how many open tenders match and which closes next.
- "Before you bid" checklist and a list of official tender sources (e-GP works and consultancy, New Vision, Daily Monitor, UNGM, UEGCL).
- First list checked 01/01/2027: 10 tenders, 1 official (UEGCL Isimba floating solar owner's engineer), 9 leads.
- Tests: `validateTenders` in `economy/economy-core.js`; three new checks in `tests/economy-calculators.test.cjs`; `tests/browser-economy.cjs` covers the card at 400 and 1280 px.

## Artifact 1798876861-0d30 (02/01/2027): Operations state, Stage A

Merged by the owner (PR #13) and updated in the artifact: `index.html`, `calc-core.js`, `framework-contract.js` and the new `axis-core.js`, `regression-core.js`, `org-report-core.js`, `linkage-core.js`.
- Switchboard: the chain card is now "Value chain" (same formulas). New "Operations state" card: this week's state for the organization and each team from live tasks, options for a lead, weekly record, organization report with a source and path on every line, regression with x/y/z pickers, and the 24-state console in sample mode.
- New modules: `axis-core.js`, `regression-core.js`, `org-report-core.js`, `linkage-core.js`. New in `calc-core.js`: `hoursLeft`, `weekOf`, `axisWeek`. New notation keys `axis_input`, `axis_buffer`, `axis_load`, `axis_limit`.
- Weekly record in the browser at the week's close; v2 server table `axis_weeks` (append-only, owners only, audited).
- Operations headlines: an "Organization" line. Task report card: the team's state.
- Tests: `tests/axis-core`, `regression-core`, `org-report-core`, `linkage-core`, `operations-week` (unit) and `tests/browser-operations.cjs` (400 px dark, 1280 px light).

## Artifact 1798881439-7c38 (02/01/2027): People on this project
- Report card (Calendar view), new "People on this project" table under the project. It has one row per owner and a whole-project row:
  - tasks, with how many are open;
  - hours of standard work planned, done and left (from Measure), and time on the clock;
  - days, and work days, since their first project task started;
  - estimated finish, from the schedule (`schedNow`, where each owner works one task at a time across all their tasks);
  - deadline: the latest due date of their open project tasks, with the working hours to spare or late.
- The whole project finishes when its last owner does. The copied plain-text report includes the table.
- Only `calc-core.js` time functions are used (`elapsedSince`, `kampalaMs`, `workingHoursBetween`); no new formula.
- Matches the employee portal's project People view (hourly job), which uses each member's share of working time.
- Tests: `tests/browser-calendar.cjs` checks the rows, the finish (3 h 11 m from 10:00: 14:10) and the last-owner rule, at 400 px and 1280 px.

## Artifact 1798889848-e968 (02/01/2027): Inside the employee portal
- When the page runs in the employee portal's Workbench frame (same origin), it connects to the portal. On its own, as the full-screen page or as the artifact (another origin), nothing changes and no message is sent.
- Messages (each with `v: 1`, checked for the portal's origin and window):
  - `ws-host-hello`: the app asks for the session;
  - `ws-host-session`: the signed-in person, their role and their live tasks, or `live: false`;
  - `ws-host-task-update`: changes made in the app, limited to status, stage, done, missing items and hours left;
  - `ws-host-navigate`: open a portal screen;
  - `ws-host-error`: the portal refused a change.
- Signed in: the app works on the live tasks. Changes go back to the portal, which saves them under its rules and sends the tasks again.
- Six tabs the portal already has open its screen instead, marked ↗:
  - Tasks and Board open My work;
  - 11 dimensions and Dynamics open 11D Radar & value;
  - Standards opens Standards & pilots;
  - Start opens Account & organization.
- Theatre mode (the outlook for leads) shows for team leaders, administrators and executives.
- Storage: inside the portal, the app's own records (`wsplat-v1`) are never written, not even before the portal answers. The full-screen page shares that storage. The browser keeps only view settings (`wsplat-host-v1`), the timer and the planner's learned settings. A "Forget settings" button clears them.
- Not signed in, the app uses its own records as on its own.
- Tests: `tests/browser-host.cjs`, with a stand-in portal at 400 px and 1280 px, covers:
  - live tasks, linked tabs, an update sent back, a refusal shown and a foreign message ignored;
  - nothing stored but settings, with no overflow;
  - the lead and not-signed-in cases;
  - another site embedding the app getting no bridge.
