# Worksurface v2.1 — unified GUX and 11-dimensional work field

**20/12/2026 · REI · Kampala · USER FRAMEWORK layout; ASSISTANT PROPOSAL diagnostic mappings.**

The user approved the 6-zone GUX concept from Claude's supplied prototype, but requested work-objective fields instead of the illustrative needs/wants percentages. Preserve all existing calculations, closure/verification checks, data and research baselines. No code or sample percentages from the prototype have been transplanted into the application.

## Presentation and delivery

- Public GitHub Pages root: adds eight functional petals (Tasks, Process, Network, Measure, Value, Library, Guide, Setup), a compact central selected-task H, alternate list navigation, module-specific original tabs plus an All views fallback, a contextual next-action review and Hub return. All existing 15 tabs remain; Measure now includes **11 dimensions**. The existing next-step action stays in its original validated handler, not a generic auto-complete.
- Enterprise Node server: the canonical FRAME/OBSERVE/LOCATE/DISCOVER/MEASURE/ANALYZE/SOLVE/PREPARE phase ring remains; a stable functional view rail, contextual module header, inputs, content, decision bar and Hub return implement the GUX zones. The radar sits in Measure after the work update/comparison forms. Enterprise functions are limited to features actually available on the backend; legacy WVU/registry tools remain linked separately.
- Both interfaces: explicit System, Enterprise Light (grey/white/orange, dark text on orange) and Deep Twilight (dark/cyan) theme selection, browser preference only. No external script dependency added. Preference is shared on the same origin; not an organization setting.
- The published Pages site is static; the Node/SQLite server must be separately deployed to host the enterprise interface. No cloud server, database or private data is published by this change.

## Evidence-aware field vector

Each work task has 11 component comparisons. For a declared positive target (p), nonnegative observed value (a) in the **same unit**, the higher-is-better score is (100\min(1,a/p)); lower-is-better is (100\min(1,p/a)) for (a>0), or 100 for (a=0). Inputs without a valid basis are unavailable, including a zero target. These are bounded *attainment* diagnostics, not statistical confidence, worker ratings, physics or certification. Raw observed/plan values and units remain visible for a single task. Target 100 is drawn only on measured axes, and missing axes are not plotted, interpolated or filled with fabricated zeros. A polygon closes only when all axes have data.

| Axis | Automatic baseline / declared comparison |
|---|---|
| Objective | Unavailable until explicit comparison against objective criteria |
| Scope | 100 if recorded missing-item list clear; 0 if unresolved. A readiness proxy, not scope acceptance |
| Output | Reported done / target, same task unit; never overridden by field comparisons |
| Process | Reference-based independent plan/actual; otherwise unavailable |
| Quality | Reference-based acceptance plan/actual; otherwise unavailable |
| Time | Legacy dated linear progress proxy, only after valid start and with later due; enterprise reference-based schedule comparison, otherwise unavailable |
| Capacity | Available vs required effort in declared units; comparison required |
| Resources | Budget/material/resource plan versus observed in declared units; comparison required |
| Coordination | Declared handoff or dependency measure; comparison required |
| Evidence | At least one backing reference recorded (100/0); not evidence verification |
| Risk | Recorded blockers clear (100/0); not a safety or operational risk model |

Enterprise reported comparisons (all axes except Output) override the corresponding diagnostic baseline when they have current task revision, positive plan, nonnegative actual, declared unit and favorable direction, measurement definition, valid Kampala day and reference. They are explicitly **unverified**. Latest observation day per axis wins; on the same day the latest append wins. Changing the task revision makes earlier comparisons historical; no records deleted. Older inputs cannot silently authorize current work. Audit payload records the original report, actor and task revision. No field result executes an action. Output always uses the actual task record.

Group scopes: task, project, team, department, organization and exact recorded shared objective. Aggregate each axis as an equal-task mean of known normalized values, show n/N coverage, never sum counts of incompatible units. No group composite score. Department membership in enterprise is explicit: Frame/Setup creates departments and maps teams (one department per team, no automatic inference); project team assignment determines task department. Unassigned tasks stay in organization scope, not arbitrary departments. The legacy application uses its existing combined team/department grouping and explicitly labels it; sample tasks are isolated on the radar and labeled illustrative. Exact objective grouping needs a recorded goal. Legacy fields without evidence or plan remain unavailable; authoritative comparison entry is enterprise-only.

Operational phases and canonical 105-step ladder remain distinct from 11 measurement axes. Existing stage network and proposed L/G/B tensors remain intact. The relationship tensor T[a,b,k] is a **future** explicit dependency network research proposal; it is not asserted to be implemented or validated by this radar. Do not infer group relations from the radar shape.

## Verification

- Node unit and integration tests: existing integrity, Dynamics, enterprise auth/role/transaction tests plus field normalization, missing values, dates, scope, stale revisions, tenant isolation, append-only audit, source escaping and new HTTP endpoints.
- GitHub Actions: legacy root and enterprise mobile (400px) / desktop (1280px) workflows exercise theme, module navigation, radar, department mapping, measurements, existing task/evidence/analytics/assistant/closure controls. Research lab remains unchanged; known precision failures remain explicitly known failures, not passes.
- Existing certificates remain drafts only; no new certification, financial or personnel authorization.
