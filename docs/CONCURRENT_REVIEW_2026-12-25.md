# REI Worksurface — concurrent source review, 25/12/2026

**Baseline:** main 5b031e65923784984931c5f78506cc96bf2b64fc, Claude commit after merged PR #10 (historical log intake).
**Decision:** additive draft review only; do not rewrite Claude's supplied engine or overwrite the merged evidence/intake module. Preserve REI-WS-DNS pages 01–20. Product: Desk Surface; H = synthetic job, workload, project or queue. Alpha inputs → observe/locate/measure/analyze → proposal → review/preserve (no actual gate progression). The pilot previews do not authorize payroll, assignments, task acceptance, certificates or training. All samples are illustrative, not records of either pilot organization.

## Source comparison and changes

| Supplied file | Baseline | This review and remaining scope |
|---|---|---|
| Worksurface SDD (3), Part 1 People Needed (2), React code (1) | Work-value, organization setup, capacity and operations views already present; full supplied staffing model not integrated | WS-08 peak staffing preview reproduces Part 1 studio examples. Explicit standard-hour forecasts and hour/day basis. Approximate sampled peak; no automatic staffing; actual shift validation pending. |
| Part 2 Plan Generator (1) | Existing task planner and Guide; PERT editor/research not integrated | WS-07 PERT preview with exact supplied 8-task examples, missing/cyclic dependencies blocked, pooled concurrent headcount visible. No AI research, resource leveling, plan version approval or real schedules. |
| Part 3 Cycles and Priorities (1) | Task/Guide priority and some financial indicators; full recurring cycle library, cash season and fit workflow absent | WS-09 basic sample queue/5-working-day shared capacity with blocked tasks separately displayed. Does not implement full multi-axis cycles, repeat acceptance, statutory calendars, cash forecasting or historical model fitting. |
| WorkValue-Payroll-SDD (1) | calc-core.js scoreJob/calculatePay/equityShares already present and tested; no payroll API/entities or export adapter | WS-15 synthetic shadow preview calls shared calc-core (no copied payroll maths); role/identity/payment/ledger/real wage decisions explicitly unavailable. |
| step_ladder_generator (3), sequence_generation_guide (1), reference CSV (1) | ladder-core.js, existing ladder and framework contract | Independent comparison across all 101 defined CSV steps 5–105: max absolute xi error 2.00e-15, csch 1.22e-15, beta 1.11e-15, Laplacian 5.00e-16, zeta_m1 4.17e-17. Laplacian sum 1.11e-16. k=19.04068558670628 is fitted, endpoint 0.52790 not prediction. No empirical divergence-zero claim. |
| worksurface-guide-training (5).zip | Exact JS engine and standards deployed on WS-09 and Planner; integration replay can verify feasible schedules | Hash matches and independent label checks below; add wrapper to reject unknown prerequisite, duplicate dependency, premature progression, malformed gates. Source engine unchanged. Checked-byte import now fails closed if blob blocked; UI labels optimality as an engine report, not external proof. |

Previews share portal navigation/theme (light and dark), and WS-20 has direct links to numbered guides; links do not transfer real records. WS-12 remains the authoritative reviewed synthetic data/tensor/advice boundary.

## Payroll boundaries

A job score is not a worker score. Use agreed gross pay; quality, score and market value must not reduce agreed pay. The draft uses a simple numeric gross-pay/comparison difference and does not determine actual outstanding wages (taxes/deductions and net-versus-gross must be reconciled by the payroll professional). When cash comparison is lower than gross, hypothetical equity points are **withheld** until reconciliation, not silently converted from wages. Points are nonbinding and not legal equity, tokens or shares. Only synthetic numeric entries; no worker personal data. No storage, approvals or transmission. The submitted SDD's example 20 claimed/18 proven, 4h, UGX 200k revenue/120k operations returns score 0.83, 10% evidence gap and 20% estimate gap; agreed UGX 20k/h returns UGX 80k gross. Pilot next stage: named independent supervisor + finance export role, pre-agreed rates, server recalculation, immutable adjustments, idempotency, private tenant and authenticated confirmation; accountant/legal review before actual compensation, disclosure or provider integration. Do not confuse pricing WVU, standard accepted hours and modeled UGX work value.

## Guide artifact audit

ZIP SHA256 1617282733c99560036d9938d9dc564c1a13e08cb03bd658f05f11561681863f. Embedded guideEngine.js SHA256 f09bb97f3ba4962632ce0cd1d44a3815a0bca19e43a614e68c69e86ba516e360 and standards.js SHA256 2599dadfcd7407c54a2e750a3abcfae0406df46ae8d0d4a14dbf4c31e6ecbaf2 exactly match current manifest. Network weights container network_v3.pt SHA256 e04167854171d2ad2bc3c6132dae10cf9b6445726cda912f415032bceef9434c; weights were **not** unpickled or retrained. Python audit (NumPy only) uses supplied NPZ arrays, not supplied solver:
```
python lab/audit_guide_labels.py '/path/to/worksurface-guide-training (5).zip'
```
- 39,420 boards, 112,629 finite Q labels. Independent legal-action masks all match.
- Every late-state board with <=7 gates remaining (70 boards, 187 labels) exact recursive optimization matches. This is not an independent full proof of all labels.
- 3,942 original holdout rows; zero identical raw states or identical board definitions found against training rows, but template families may still overlap. No external real-data generalization or robustness proven.
- Supplied ex.log reports fit vs push 93.3–94.0% vs 95.8–96.0% held-out best-action selection. These are artifact-reported results, not retraining results; Torch not installed. Hold out entire template families and compare against deterministic exact baseline on larger independently generated boards before adopting.
- Existing hotel sample cost 147 vs rule 149; independent integration replay hotel cost 117, engineering 176, both feasible in synthetic ledger, no gates advanced. Proof assertion remains UNVERIFIED_EXTERNAL_CLAIM. Resource/dependency checks cannot prove optimality or legal compliance.
- Guide v0.3 employs learned scoring plus deterministic proof search on a binary heap. No proof that Fibonacci/Tribonacci heaps, Korf IDA/PDB, or zero-divergence network constraints improve real tasks. Compare them experimentally under fixed cost, memory, solve-time, validity and held-out constraints.
- Existing public guide's claimed checksum is content integrity relative to a manifest, not trusted identity or signed release provenance. Changed bytes or a blocked checked-byte import fail closed. Backend organization isolation, explicit task identity/membership and verified acceptance must precede live planning.

## Change and verification status

- Existing 78 local root tests retained; 6 additional tests = 84 passed; 16 v2 tests and 8 lab tests passed on baseline. 20 permanent page IDs and 18 generated guides verified. Desktop/mobile browser regression updated; local Chromium executable unavailable; CI must pass before merge.
- No uploaded raw training dataset, employee data or model checkpoint committed. No Supabase, Base44 or payroll provider writes. No neural-network training performed.
- Remaining priority: privately run five actual role/shift cycles; verify evidence and independent signoff at Steps 12/16/36; validate role-specific capacity and calendar; approve tenant and payroll provider; preserve 11D and tensor outputs with versioned source and declared units. Only after security and domain review run one-month shadow payroll beside existing payroll. No direct payment from this module.
- Retain original attachments and results in source history. Provenance: supplied SDDs USER_FRAMEWORK; derived standard math and guards ASSISTANT INTERPRETATION; synthetic comparisons OBSERVED (lab only); operational/generalization claims HYPOTHESIS.
