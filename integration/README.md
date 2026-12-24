# REI Worksurface — evidence / standards integration (v0.1)

Review candidate, not a production deployment. This layer joins the Guide board to
independently reviewed evidence, a versioned standards register and a provenance-aware
learning manifest. Guide suggestions have no completion, approval or certification power.

## Try the synthetic lab
From the repository root with Node 24:
```sh
node --test tests/*.test.cjs
python3 -m http.server 8080
# Open http://127.0.0.1:8080/integration/
```
Choose Hotel Buffalo or Multikonsults (both fictional demonstration records), approve the
demo rule/workflow, obtain a reference schedule, start/submit/review all four gates,
generate or load a synthetic JSON intake, and export the reviewed manifest. Demo state
is retained in the same browser tab and replayed across guide navigation, distinct from real evidence; it is never eligible for production training.

The four Guide gates (Input, Process, Output, Exchange) are a task lifecycle; they do not
replace the Operations SDD's Stage/Studio/Theatre envelopes, beta handoffs or 105-step
certification. Stage captures; Studio validates/calibrates; Theatre coordinates and
reviews within applicable permissions. Mapping those gates to actual Operations entities,
11D/tensor records, WVU and the registry needs a separate integration migration.

## Guide model bridge
With a locally authorized, trusted Guide module that exports `plan(tasks, options)`
(use a .mjs extension or an appropriate ESM package):
```sh
node integration/guide-check.mjs /path/to/guideEngine.mjs
```
The adapter builds a snapshot-bound board, checks every required gate, task/department
dependency, lane overlap, duration and weighted completion cost independently, and logs
a plan advisory. It does **not** validate an optimality certificate or attest that a
particular model actually performed inference. Do not execute untrusted modules.
Run against the supplied Guide v0.3 in local review: both 6-task synthetic boards were
feasible; hotel cost 117 / finish 16 blocks, engineering cost 176 / finish 24 blocks.
Engine-reported proof is treated as an external claim. No model weights or private
source records have been committed, and no retraining is performed.

## Data contract and boundaries
- Immutable rule version ID, authority category, reference/edition, HTTPS source,
  scope, independent approved review artifact. O*NET duty identifiers are references
  for task description only, not proof of classification accuracy or compliance.
- Workflow version: 1–10 tasks, up to 6 departments, DAG, four gates, gate rule IDs,
  measure unit, assigned owner and independent receiver, priorities and block lengths.
- Each start/submission/review produces a canonical SHA-256-chained event. Rejection
  produces a new attempt; it never advances the gate. Completion means all four gate
  decisions were accepted, not a claim that a quantitative business target was met.
- An import is a staged JSON file containing origin, rows and coverage. Coverage
  distinguishes observed zero, missing, and closed; null outcomes and times remain
  unknown. Source bytes are uploaded before review, and canonical parsed row/coverage
  hashes must match the command. Overlapping coverage and duplicate rows are rejected.
- A learning manifest contains accepted/rejected attempts on fully reviewed tasks and
  independently reviewed aggregates; retired standards exclude affected records.
  Synthetic = LAB_ONLY, observed = REVIEWED_CANDIDATE_REQUIRES_DATASET_APPROVAL.
  No exact Q labels are inferred from logs. Group/time holdouts, privacy screening,
  label quality, dataset approvals, baseline comparison and model release remain
  external gates. SHA-256 proves consistency, not real-world truth; reviewers must
  inspect sources, and preserve external checkpoints/backups for tamper detection.

## Supabase development pilot (not applied automatically)
1. Create a fresh development project. Run `supabase/001_evidence_integration.sql`
   using the SQL editor or a migration owner. Check RLS and ensure no pre-existing
   broad Storage policies allow clients to read/write the private bucket. Do not
   run against operational data until the migration and policies are verified.
2. Create auth users and provision tenant memberships using a trusted database admin.
   Example (replace placeholders with real UUIDs, never demo IDs):
```sql
insert into public.rei_integration_orgs(id, origin) values ('hotel-buffalo-dev','OBSERVED');
insert into public.rei_integration_members(org_id,user_id,role)
values ('hotel-buffalo-dev','<operator uuid>','operator');
```
   Provision separate admin, operator, reviewer and learner accounts; provision
   engineering in a different organization ID. Do not assign learners raw state access.
3. Configure server-held secrets through your deployment environment:
   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY, optionally PORT=8787.
   Run `node integration/server.mjs` behind a private HTTPS reverse proxy with access
   controls, request limits, and logs excluding PII. Never put the service role key
   into HTML, frontend configuration or Git. This is a reference API, not a live
   authenticated frontend; the public lab deliberately does not connect to it.
4. API base: `/api/integration/:orgId/`. Supply the Supabase user bearer token
   on every request. Routes:
   - GET state — operator, reviewer, admin; replay and current head.
   - POST artifact — operator, reviewer, admin; JSON {ref, base64}; immutable file
     (1 MiB maximum). Returns byte SHA-256. GET artifact?owner=UUID&ref=REF returns
     private base64 data and SHA-256 to reviewers/admin or the owning operator.
   - POST command — {id, type, payload, expectedHead}; the server obtains actor from
     Supabase, validates, verifies artifacts and commits through an atomic CAS RPC.
     Conflicted head must be reloaded; same command ID/payload is idempotent.
   - GET learning — learner/admin; reviewed candidate manifest, not full raw state.
5. Test two unrelated tenants, bearer expiry, role removal, cross-tenant access,
   artifact overwrite/read denial, stale head, duplicate and concurrent commands,
   missing/tampered artifact, rejected evidence and malformed intake, review
   independence, and SQL rollback. Then pilot one de-identified real workflow each.
   Review retention and deletion obligations before uploading any personal data.
   The database migration has not been executed in this review; the local service
   regression uses a mock adapter. Verify storage/API behavior with live development
   Supabase before enabling access. The event log caps at a small pilot volume;
   production needs pagination snapshots, backup and auditable retention policies.

## Release gates
Local regression must pass; mobile/desktop CI must pass; the actual Supabase dev
integration must pass; a domain reviewer must approve applicable standards and pilot
templates; observed learning data must be de-identified and approved with held-out
validation. Only then consider a controlled production trial. No automated certification.


## WS-12 historical CSV intake (review candidate v0.2)

Open `integration/index.html#historical-intake`. Review the synthetic-only historical
log workflow, sector subset, explicit coverage mask, canonical task mapping and
approval-bound tensor. See [full SDD review](../docs/WS12_HISTORICAL_LOG_INTAKE_REVIEW.md).
Run `node integration/log-intake-benchmark.mjs` for a reproducible independent
30-day synthetic fixture. Export uses separate `approvedTensor` and derived calibrations;
no real data, no XLSX parser, no auto-updated standards or model, no exact-Q labels.
