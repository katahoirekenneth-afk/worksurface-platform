# Worksurface formal portal and integration spine v0.2

24/12/2026 · Numbered arrangement adopted by owner · USER_FRAMEWORK / ASSISTANT INTERPRETATION. Release status remains subject to CI. See [REI-WS-DNS v1.0](WORKSURFACE_DOCUMENT_NAVIGATION_STANDARD.md).

## Arrangement
The page register is the permanent identity authority; the catalog is the editable static document directory. Permanent page numbers identify
routes; a separate dynamic relevance rank uses exact page lookup, title and keywords,
purpose preference and stable page-number tie-breaking. Purpose without text filters by
the selected intention. Relevance is page retrieval, not a score of people or approval.
Future pages must receive new identifiers rather than reuse existing ones.

| Page | Capability |
|---|---|
| 01 | Welcome |
| 02 | Master index |
| 03 | Introduction |
| 04 | Mission control / data flow |
| 05 | Organization and teams |
| 06 | SOP and standards |
| 07 | Projects and tasks |
| 08 | People, capacity and resources |
| 09 | Cycles and priorities |
| 10 | Stage / Studio / Theatre |
| 11 | Tools, files, evidence |
| 12 | Synthetic evidence, intake and learning |
| 13 | Measurement / 11D |
| 14 | Dynamics / regression |
| 15 | WVU and value |
| 16 | Assistant and guidance |
| 17 | Research |
| 18 | Pilot |
| 19 | Help / experience |
| 20 | Working application (legacy) |

Each guide uses the shared GUX theme and page identity, scope H, input/calculation/output
contract, standards and evidence links, implementation boundary, preceding/following page
and related workflow. The working application and lab retain their specialized controls.

## Connected data and calculations
- One tab's synthetic event chain is stored under a project-specific session key and replayed
  from the originating scenario before it is used. Store only lab fixtures; never upload
  private real data. No state transition is caused by visiting a guide.
- Input: scenario, task ID, workflow ID, rule version, dependencies, declared block minutes,
  synthetic artifact references and reviewed intake with coverage.
- Process: the existing evidence reducer independently enforces rule approval, role and
  dependency gates. The projection reuses the validated replay, existing learning manifest
  and reviewed import summaries. It compares elapsed minutes only for the accepted gates
  with known durations, using planned minutes for that identical subset. Exchange evidence
  provides the accepted output, without mixing units.
- Output: task/gate readiness, accepted task and gate counts, rework, timing coverage,
  variance, unit-specific reviewed output, historical advisory plan status, reviewed intake
  rates, learning eligibility and event/evidence fingerprints. Unknown data stay unavailable.
  The last advisory plan is labelled historical after any later event.
- Actual legacy demo: existing task grid, measurement, 11D, regression, tensor, standards
  and work-value engines remain independent from synthetic lab data. An explicit user-confirmed
  local task snapshot shares selected task, counts, unit, status, ladder step and existing
  value-minus-cost calculation, legacy WVU estimates, 11D scores with unknown axes, scoped L/G/B and measured-coverage tensors with Mission Control in the current tab. The snapshot is time
  stamped, unverified, clearable and not live-synced. Connected databases are excluded.
  Never use it as proof or a learning label.
- WVU, monetary gain/loss, 11D and tensor computation are still performed by their existing
  engines; synthetic lab data does not have sufficient validated mappings or monetary/11D
  basis. No automatic cross-engine conversions or invented observations.
- Same-tab session data are not trusted identity, a production audit, or equivalent to durable
  server storage. Session restoration is tamper-evident, not authenticity proof. Restarting
  Alpha replaces that synthetic session; unreviewed changes are not silently carried into
  another scenario. Export before restarting if preservation is needed.

## Standards and checkpoints
The SOP guide distinguishes law, contract, external standard, internal SOP, and occupational
reference. Stage / Studio / Theatre describe work environments, while Input / Process /
Output / Exchange are distinct evidence gates. Human review and role restrictions govern
actual decisions. Internal Step 4/12/16/36 references in the lab are demonstration labels;
Step 105/certification remain unavailable without the authoritative backend and evidence. No
automatic employee rankings, dispatch, financial decisions, or certificates.

## Validation and pilot
Run:
```sh
node scripts/build-portal.cjs --check
node --test tests/*.test.cjs
python3 -m http.server 8080
# Open http://localhost:8080/guide/
```
Browser CI checks 400/1280 px, both themes, search/rank, exact page number, all generated
public pages, legacy opt-in fixture snapshot, synthetic task gates and cross-page/reload
replay. Local browser runtime lacks installed browser binary; GitHub integrity workflow for the initial numbered integration commit completed successfully. The adoption revision requires its own CI.
All 43 original local Node regression tests passed; 46 pass with the adopted identity guard. No live Supabase migration, tenant integration,
real organizational data or retraining has been performed. Production work still needs
entity ID mapping, migration and transactional handoffs, verified unit/reference data,
role provisioning, security regression and actual pilot validation.

## Regression / provenance
Prior valid state: main merge PR #8, 56b3c39a534b7ae1ff411f8dac935304fe64602e.
This change preserves engine outputs and identifies source head rather than merging unverified
and synthetic cohorts. Crossbeam comparison of declared and observed gate minutes is
implemented with coverage; CSCHZ/Γ–Λ reflection and 105-step formal certification are not
claimed to be proven. Page rank is not task priority or employee rank.
