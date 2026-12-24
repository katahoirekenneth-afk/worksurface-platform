# Worksurface consolidation plan

Rapid Engineering Institute (REI), Kampala · 24/12/2026 · Status: agreed plan, partly built

This plan joins the work done so far into one website with one page loop, one role model, one data model and one set of calculations. It follows the page standard REI-WS-DNS v1.0 (`docs/WORKSURFACE_DOCUMENT_NAVIGATION_STANDARD.md`): page numbers 01–20 never change, and new pages take 21 onward.

## 1. Where things stand

| Area | State on `main` | Gap this plan closes |
|---|---|---|
| Pages 01–20 | Generated from `portal/catalog.json` and `portal/modules.json`; all checks pass | Pages are linked in a line, not a working loop |
| Guide engine v0.3 | Added 24/12/2026 in `guide-engine/`, shown on page 09 and in the app's Planner view | Uses sample boards only; not yet fed from real tasks |
| Calculations | `calc-core.js` holds every formula; the app, the Worksurface desk and the Work value calculator use it (24/12/2026) | The integration ledger and the payroll flow are not built on it yet |
| Roles | Four different role sets (section 4) | One model with assignable duties |
| Database | Supabase migration on branch `supabase-team-database` (owner, editor, viewer) | Must be reworked to this plan before anything is pushed to the hosted project |
| O*NET | Hotel and engineering subsets on `main`, with attribution | Uganda tailoring; the full MySQL database stays out of the website |

## 2. The page loop

The numbers stay; the loop says what each page receives and hands on.

| Stage | Pages | What happens | Hands on to |
|---|---|---|---|
| Enter | 01 Home → 02 Index → 03 Intro → 04 Mission | Orient, pick or create a mission | 05 |
| Set up | 05 Organization, 06 Standards, 07 Projects, 08 People | Departments, rules, templates, roles and duties | 09 |
| Plan | 09 Cycles & priorities (Guide engine), 16 Assistant (words layer) | Order of work across departments; what-if; proof bound | 10 |
| Execute | 10 Operations, 11 Library | Work the gates, attach evidence, accept or return | 12 |
| Learn | 12 Integration (historical log intake) | Logs recalibrate times and rates; feeds back into 06 and 09 | 13 |
| Measure | 13 Measurement, 14 Dynamics, 15 Value | Progress, job score, pay, equity | 04 (next mission) |
| Support | 17 Research, 18 Pilot, 19 Help, 20 App | Evidence base, pilots, help, the working app | any stage |

Rules of the loop:

1. Navigating never authorizes anything. A page link cannot move a task, approve a gate or pay anyone.
2. Page NN is permanent. Rank (relevance to the current mission) is dynamic and shown separately.
3. Each page shows its input, process and output, and links to the page before and after it in the loop.

## 3. Guided actions: Finish, Update, Replicate, Duplicate

The Guide proposes; a person accepts each step. Every proposal and decision is written to the GuideLog.

| Action | Starts from | The Guide does | A person must |
|---|---|---|---|
| Finish | An open task or project | Plans the remaining gates (page 09), names the next gate and who starts it | Accept each gate with evidence |
| Update | A template or standard rule | Shows which open tasks the change affects and re-plans them | Approve the new version; old versions stay |
| Replicate | A finished project | Copies its template and times into a new project, with times marked as samples | Confirm times and people before planning |
| Duplicate | One task | Makes a new task with a new identity and no evidence | Confirm it is not a retry of the same work |

Each GuideLog entry holds: the board snapshot hash, the engine fingerprint, the proposal, the person's decision, and the time.

## 4. Roles and duties

### 4.1 Four role sets today

| Where | Roles |
|---|---|
| App team panel and v2 | owner, editor, viewer |
| Integration ledger (`integration/core.mjs`) | operator, reviewer, admin |
| Work value & payroll design | worker, supervisor, finance, admin |
| "Stage, studio, theatre" document | Operator, Specialist, Supervisor, Executive, Administrator (and visitors) |

### 4.2 One model

Six roles set what a person can see and record. Duties are assigned on top, to a role at a site or team, never to a named person by default.

| Role | Setting | Typical people (hotel / engineering firm) | Sees | May do |
|---|---|---|---|---|
| Guest | Public | Visitors, applicants | Public pages 01–19, demos | Read only; no records |
| Operator | Stage | Room attendant, cook, receptionist / site technician, draughtsperson | Own tasks, own time and pay | Record work and evidence, stop unsafe work, pause a task |
| Specialist (Reviewer) | Studio | Stock controller, night auditor / design engineer | Team tasks, standards evidence, analysis | Check and correct work; review rules, workflows and imports |
| Supervisor | Studio and Theatre | Housekeeping or shift supervisor / project engineer | Team tasks, rota, team pay | Assign, review, return with a reason, approve gates, stop a task |
| Executive | Theatre | General manager / principal registered engineer | Organization totals, budgets, risk | Set priorities and targets, final approval of money |
| Administrator | Setup | Systems or HR officer / office manager | Accounts and settings | Manage accounts, roles, duties, limits, standards list |

### 4.3 Duties

| Duty | Default holders | Notes |
|---|---|---|
| Record work and evidence | Operator and above | Own tasks only |
| Stop unsafe work | Everyone with an account | Never needs approval |
| Review (check) work | Specialist, Supervisor | Not on work they produced |
| Approve a gate | Supervisor | Not on work they produced |
| Approve money | Supervisor up to a limit, Executive above it | UGX limits are an open decision (section 9) |
| Import logs | Specialist, Supervisor | |
| Review an import | Specialist | Not the person who imported it |
| Set rates and benchmarks | Executive | Versioned; never changes past pay |
| Export pay | Finance duty (assigned) | Not the person who approved the pay |
| Edit standards and rules | Administrator proposes, Specialist reviews | Law and registered-engineer signatures cannot be replaced by any role |
| Manage roles and duties | Administrator | Cannot approve work or money |

### 4.4 Separation rules

1. **No self-approval.** Whoever did or produced the work cannot review or approve it.
2. **Approver is not exporter.** The person who approved pay cannot export the same pay.
3. **Importer is not reviewer.** The person who imported a log cannot review that import.

Also: rank is not access (an Executive doing Stage work uses the Operator role); guest names never appear on a shared Theatre screen; the Stage screen must work offline and send records later.

### 4.5 Mapping from the old sets

| Old role | New role and duties |
|---|---|
| owner (app) | Administrator, plus Executive if the person also sets priorities |
| editor (app) | Operator or Supervisor, by what they record |
| viewer (app) | Guest inside the organization (read only) |
| operator (integration) | Operator |
| reviewer (integration) | Specialist with the review duty |
| admin (integration) | Administrator |
| worker (payroll) | Operator |
| supervisor (payroll) | Supervisor with approve-gate and approve-money duties |
| finance (payroll) | Any role with the export-pay duty (usually an assigned officer) |
| admin (payroll) | Administrator |

## 5. Data model

All records carry `org_id`, `created_by`, `created_at`. Records that are approved are never edited; a change makes a new version. Row-level security limits every table to the person's organization.

| Record | Key fields | Purpose |
|---|---|---|
| Organization | id, name, country, currency (UGX), day format | Tenant |
| Member | org_id, user_id, role, site, team, active | One role per person per organization |
| Duty | member_id, duty, scope, limit_ugx, valid_from, valid_to | Assigned duties |
| Department | org_id, name | Up to 6 on one Guide board |
| Project | id, template_id, title, status | Group of tasks |
| Task | id, project_id, title, priority (1–3), step (0–4), remaining, owner, status, target, done, value, cost, start, due | The unit the Guide plans |
| TaskGate | task_id, gate (Input, Process, Output, Exchange), dept, blocks, evidence_ref, accepted_by, accepted_at | The four gates; Output and Exchange departments differ |
| TaskWait | task_id, waits_for_task_id | Dependencies; loops refused |
| GuideLog | id, task_ids, snapshot_hash, engine_sha256, proposal, decision, decided_by, at | Every proposal and human decision |
| Template | id, org, title, units, departments, version, approved_by | Project template (hotel shift, permit package) |
| TemplateTask | template_id, task_key, title, priority, after, evidence, rules | Template rows |
| TemplateGate | template_task_id, gate, dept, minutes_per_unit, unit | Sample times until confirmed |
| StandardRule | id, reference, edition, authority (law 5, government 4, board 3, standard 2, preference 1), url, checked_by | Cited rules; a named checker before live use |
| PlanForm | id, template_id, people, units, hours_per_day, times_confirmed_by, rules_checked_by | Zero-down form; planning opens at zero missing |
| Rule | id, kind, payload, version, approved_by | Workflow and policy rules (integration ledger) |
| Calibration | id, step_id, lambda, success_rate, dispersion, source_upload_id, reviewed_by | Results of historical log intake |
| LogUpload | id, file_sha256, origin, mapping, imported_by | Raw upload record; personal data excluded |
| SummaryForm | upload_id, rows, problems, reviewed_by | Reviewed summary of one upload |
| LogTensor | upload_id, shape, values_ref | Derived numbers for learning; lab only until approved |
| Job | id, unit, expected_quantity, claimed_quantity, proven_quantity, hours, revenue, operations_cost, status | Payroll job (planned, submitted, approved or returned, exported) |
| WorkEntry | id, job_id, worker_id, pay_mode, approved_hours, approved_units, agreed_rate, market_rate, difficulty, quality, cash_paid | One person on one job |
| Proof | id, work_entry_id or task_gate_id, file_sha256, kind | Evidence |
| Benchmark | unit, gain_ratio, throughput, source, valid_from | Job score benchmarks |
| PayrollExport | id, batch_key (unique), entries, exported_by, at | One payment only per batch key |
| EquityEntry | work_entry_id, points, risk_multiplier, agreement_reference | Internal record until a signed agreement |
| AuditLog | id, actor, action, record, before_hash, after_hash, at | Append-only |
| StockCount | id, item, count_in, count_out, difference, counted_by | Count in equals count out |
| Handoff | id, from_dept, to_dept, task_id, gain, cost, loss, hours, accepted_by | α per handoff |

## 6. Calculations

All formulas live in `calc-core.js` and are tested in `tests/calc-core.test.cjs`. Pages and the server must call it rather than copy formulas.

| Name | Formula | Source |
|---|---|---|
| Net gain α (job) | revenue − operations cost | Payroll design 3.1 |
| Gain ratio | α ÷ operations cost | Payroll design 3.1 |
| Throughput | claimed ÷ hours | Payroll design 3.1 |
| Unit cost | operations cost ÷ claimed | Payroll design 3.1 |
| Evidence gap | 1 − proven ÷ claimed | Payroll design 3.1 |
| Estimate gap | (expected − claimed) ÷ expected; shown, not scored | Payroll design 3.1 |
| Job score | (gain ratio ÷ benchmark) × (throughput ÷ benchmark) × (1 − evidence gap); "No profit" when gain ratio ≤ 0 | Payroll design 3.1 |
| Gross pay | approved hours (or units) × agreed rate | Payroll design 3.2 |
| Work value (WVU) | hours × market rate × difficulty × quality | Payroll design 3.2 |
| Equity points | max(0, WVU − cash paid) × risk multiplier; wage review when cash < gross | Payroll design 3.2 |
| Progress | done ÷ target, capped at 1.5 | Working app |
| Earned value | value × min(1, progress) | Working app |
| Pace | progress − share of the date window used; ±0.1 is on track | Working app |
| Handoff α, P | α = gain − cost − loss; P = α ÷ hours | GUX prototype |
| Plan cost | Σ priority × time blocks while a task is open (lower is better) | Guide engine v0.3 |
| Plan bound | atLeast: no order can cost less; proven when atLeast = cost | Guide engine v0.3 |

Worked examples that the tests hold fixed: job score 0.83 (gain ratio 0.67, throughput 5, unit cost UGX 6,000, evidence gap 10%, estimate gap 20%); WVU 960,000 and 1,320,000 equity points at 2× with a wage review; hotel plan cost 147 against a priority rule of 149, finish in 14 blocks, proven best.

**Naming note.** The payroll design calls operations cost "β". The working app calls earned value "β". The code uses `operationsCost` and `earnedValue` and never the bare letter.

**Two kinds of WVU.** The payroll design's work value is money: hours × market rate × difficulty × quality, in UGX (`calculatePay().workValue`). The app's Value view and the Work value calculator use a time unit: the principal P divided by (skill-level-1 rate × location factor), so 1 WVU is one skill-level-1 hour at that location (`workValueUnits`). They must not be added together. Choosing one name for each is an open decision (section 9).

| Pricing name | Formula | Used by |
|---|---|---|
| Skill factor c | (1 + 0.02 × min(experience, 15)) × (1 − 0.10 × education gap); supervision share 0.10 × gap | App Value view, calculator |
| Learning curve | unit n takes T1 × n^b, b = log2(learning rate, 50–100%) | App Value view, calculator |
| Principal P | hours × rate × c × location | App Value view, calculator |
| WVU (pricing) | P ÷ (skill-1 rate × location) | App Value view, calculator |
| Cost stack | P + social + supervision + overhead; + contingency + currency buffer; + margin = price | App Value view, calculator |

## 7. Build order

| # | Step | State |
|---|---|---|
| 1 | Consolidation review | Done 24/12/2026 |
| 2 | Regenerate out-of-date pages so every test passes | Done 24/12/2026 |
| 3 | This document | Done 24/12/2026 |
| 4 | Guide engine v0.3 on page 09 and in the app, with fingerprint check and tests | Done 24/12/2026 |
| 5 | Shared calculation module with worked-example tests | Done 24/12/2026 |
| 6 | Rework the Supabase migration to sections 4 and 5 (roles, duties, separation rules in row-level security) | Needs the owner's go-ahead |
| 7 | Move the app and the demos onto `calc-core.js` | Done 24/12/2026 for the app, the desk and the calculator; outputs checked identical before and after |
| 8 | Feed the Guide from real tasks (Task, TaskGate, TaskWait) and write the GuideLog | Planned, after 6 |
| 9 | Finish / Update / Replicate / Duplicate flows | Planned, after 8 |
| 10 | Uganda tailoring of O*NET steps, reviewed by a named person | Planned |

## 8. Database note

The migration on branch `supabase-team-database` (`ws_orgs`, `ws_members` with owner, editor, viewer, `ws_docs`) predates this plan. **Do not push it to the hosted project as it is.** Rework it to the six roles, the Duty table and the three separation rules, test it locally, show the owner the plain-language change list, and push only after the owner's OK. Never paste a database password or secret key into chat.

## 9. Open decisions (owner)

1. UGX approval limits per role (for example, Supervisor up to a set amount, Executive above it).
2. Which roles one person may hold together, and in which organizations (a small team may need one person to hold two roles; the separation rules still apply on each task).
3. Who holds the export-pay duty in each pilot.
4. Which O*NET steps are kept for Uganda, and who signs off the tailoring.
5. What to call each kind of WVU (money in UGX, or skill-level-1 hours), so the two are never mixed on one screen.

## 10. Limits

- The Guide network was trained on simulated boards only. Its times are samples until a team lead confirms them.
- Standards text is a plain-language summary, not the text of any standard. Each rule needs a named, qualified checker before live use.
- Equity points are an internal record until a signed legal agreement says otherwise. Wages, sweat equity and data protection need review by a Ugandan lawyer, and PAYE and NSSF by an accountant, before launch.
- O*NET content is used under CC BY 4.0 with attribution; the full database is kept outside the website.
