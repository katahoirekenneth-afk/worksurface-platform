# Worksurface v2.1 — enterprise GUX Desk Surface pilot

This is an additive, runnable Node 24 + SQLite application. The root platform retains its original engines and data model with an additive GUX shell and work-field radar. The enterprise UI serves from the v2 server at `/v2/`; the existing GitHub Pages site is not a Node server and cannot run this backend. No cloud service has been provisioned and no data is migrated automatically.

## Run locally

From the repository root, with Node 24 installed:

```sh
export WS_SETUP_TOKEN="$(node -p 'require("node:crypto").randomBytes(32).toString("hex")')"
printf 'Local initial setup token: %s\n' "$WS_SETUP_TOKEN"
node v2/server/start.cjs
```

Open http://127.0.0.1:8787/v2/. In Initial setup, choose a workspace code (e.g. rei-kampala), organization name, owner name, email and a strong password (12+ characters), then paste the server setup token. The setup endpoint works once on an empty database. Sign in. Treat the one-time token as a secret and remove the environment variable on subsequent server starts. Data persist in `v2/data/worksurface.sqlite` by default; this directory and secrets are excluded from Git.

Create team and project in **Frame**, create tasks in **Locate**, enter observations and source references in **Observe**, adjust task state in **Discover/Measure**, calculate Dynamics in **Analyze**, request a proposal in **Solve**, and preserve a human review in **Prepare**. The hub focuses on the selected task H. Click any sector without modifying task state. Navigation advances through Omega back to Alpha.

The owner can generate private single-use invitations for editor/viewer accounts, disable and restore access (disabling revokes sessions). A member enters the invitation under Accept invite and chooses their own password; sign-in uses the same workspace code, their email and password.

To provision a second organization from the trusted server operator terminal, use the isolated CLI:
```sh
# Supply WS_ORG_CODE, WS_ORG_NAME, WS_OWNER_NAME, WS_OWNER_EMAIL,
# and WS_OWNER_PASSWORD through a trusted terminal/secret manager.
node v2/server/provision.cjs
```
It uses the configured WS_DB, or the same default file. Do not put passwords or API keys in source, command history, screenshots or public issues.

## GUX and 11-dimensional radar

Choose System, Enterprise Light or Deep Twilight in the header. Canonical operational phase sectors remain on the Octohead; the functional view rail opens the same modules, never changes task state. In Frame, create departments and assign teams to departments; old teams remain unassigned until explicitly mapped. In Measure, the 11-dimensional work field compares task, project, team, department, whole organization or exact shared objective. Reported comparisons may be appended by an editor with explicit metric, unit, plan, actual, direction, Kampala day, reference and current task revision; missing dimensions remain unavailable. A task revision change supersedes earlier comparisons for the live diagnostic without deleting the audit history. No automatic execution or WVU certification is authorized. See [GUX specification](../docs/GUX_WORKFIELD_V21.md).

## Architecture

- `server/schema.sql`: organization-scoped SQLite schema; users, sessions, one-time invitations, teams, projects, tasks, append-only observations/evidence references/review records, hash-linked audit.
- `server/store.cjs`: parameterized statements, same-organization foreign keys and lookups, write transactions, optimistic task revisions, roles and closure guards. The same transaction commits the state change and its audit entry or rolls back both.
- `server/security.cjs`: input validation, salted scrypt hashes, hashed random session/invite tokens and canonical SHA-256.
- `server/http.cjs`: explicit API routes, session cookies (HTTP-only/SameSite Strict; Secure for HTTPS), CSRF and exact-origin checks, bounded JSON, restrictive CSP, rate limits and static asset allowlist.
- `server/assistant.cjs`: read-only local deterministic task interpretation and optional OpenAI Responses API provider.
- `web/`: responsive Octohead and eight work modules. No external script or font dependency.
- Prior `integrity-core.js` and `dynamics-core.js` reused directly; all original ladder, WVU, registry and browser tests remain intact.

### Access model

| Role | Capability |
| --- | --- |
| Owner | Full organization work editing, invitations, access disable/restore, and explicit consent for external AI |
| Editor | Create teams/projects/tasks, update work, append observation/evidence references and review decisions |
| Viewer | Read organization-shared task/evidence metadata, audit metadata and analytics; local read-only assistant |
| Server operator | Provision organizations, configure deployment and database backups; inherently trusted with file-level access |

All members see the organization's shared work references; do not enter confidential personal documents or medical/personnel data. Invitations are bearer credentials, share privately. No standalone public registration beyond operator-authorized first setup. No user directory or records are returned across organizations. Users cannot choose arbitrary organization IDs in API requests. A disabled member cannot authenticate, and their historical records and assignments remain.

Task updates require the current version and a reason, and Done requires stage 7, target output and cleared missing items. Selecting Ready for review requires these closure criteria and at least one referenced evidence record (not independently verified). It is a review record, not a certificate or legal/financial authorization.

Audit entries use canonical SHA-256 of the record plus prior hash. Audit and observation modifications are rejected by SQLite triggers for ordinary application writes; if the chain fails verification, the next audited transaction rolls back. This is tamper evidence, not external anchoring, identity proof or assurance that a privileged database operator cannot rewrite history. Work rows are not comprehensively reconciled against history yet.

## AI assistant

Local mode uses deterministic task-context rules (not an LLM). It works with no external account or API key. The external mode is optional and owner-only:

```sh
# Set OPENAI_API_KEY in a secret manager or trusted environment.
# Set WS_OPENAI_MODEL to the exact model ID enabled on your API account.
node v2/server/start.cjs
```

With both configured, the owner can choose OpenAI and explicitly consent per request. Only the question and selected task fields (name, goal, status/stage, quantity/unit, missing items, due date, identifier, and aggregate observation/evidence counts) are sent. No evidence contents, references, user emails, private member details or unrelated tasks are included. Do not include secrets in a task or question. The call uses the Responses API with `store:false`, fixed endpoint, bounded request/output, timeout and no model tools. This is not a guarantee of provider zero retention; evaluate your organization's data policy before enabling. The API returns provider truth; failures remain failures, not mislabeled model responses. The assistant logs provider-request metadata, not prompts/answers; suggestions do not execute tasks or authorize personnel, certification, safety, financial or legal decisions. Live external API was not called in development: tests use an injected mock plus the real local rules.

Documentation: https://developers.openai.com/api/docs/guides/text and https://nodejs.org/download/release/latest-v24.x/docs/api/sqlite.html

## Katahoire framework mapping (internal USER FRAMEWORK)

The application is a **Desk Surface**, not a ToolMate instrument. H is the current task (or workspace before selection).

| Sector | View |
| --- | --- |
| FRAME 0° | Organization, projects, teams, invitations |
| OBSERVE 45° | Process-event capture and source-referenced evidence |
| LOCATE 90° | Task, owner, dates, target, stage ladder |
| DISCOVER 135° | Missing items, status, blockers, task revision |
| MEASURE 180° | Explicit count versus target; no mixed units |
| ANALYZE 225° | Coverage-aware zP/zO, dispersion, conversion, stage network and proposed tensors |
| SOLVE 270° | Context-limited, read-only action proposal |
| PREPARE 315° | Human review decision, audit hash inspection, next Alpha |

Step 4 observes, Step 12 signals hold/restructure upon blocked/missing/audit contradiction, Step 36 compares progress against the plan. Step 16 is not an automatic authorization gate; Step 105 is displayed only as the existing 105-step task coordinate, not a cumulative theta–sigma analysis or official certificate. No physical or statistical certification is asserted. The UI uses the adopted Deep Twilight palette and accessible textual sector buttons, with a mobile reach bar for Previous/Next. It does not yet implement empirical P5/P50/P95 reach studies or all engineering-standard engines.
The Dynamics core retains explicit provisional L/G/B and backward-transfer definitions; the complete REI guide is needed for canonical validation. The ledger parameters in this pilot are frozen defaults (0.5, 0.05, 105), not synchronized from old browser settings. See ../docs/DYNAMICS_ENGINE.md.

## Deployment and limits

The server defaults to loopback HTTP, not an internet-exposed service. Use a single Node server with a persistent disk, HTTPS reverse proxy, and managed secrets. For remote access set `WS_HOST=0.0.0.0`, `WS_PUBLIC_ORIGIN=https://your-actual-host`, `WS_PORT`, and `WS_DB`. The exact public origin is required for mutation requests; the Secure cookie flag is enabled for HTTPS. Do not expose the cleartext backend port directly. Configure TLS and firewall at the hosting platform. The Dockerfile can be built using `docker build -f v2/Dockerfile -t worksurface-v2 .`. Mount persistent storage at /data, run behind the HTTPS proxy, and supply secrets through the platform; this is not a live deployment.

Before using real enterprise data: configure backup/restore and retention; test backup integrity and recovery; review authentication (password resets, MFA, corporate SSO), audit anchoring, migrations, data protection, rate limiting at ingress, pagination/capacity, and independent penetration tests. Current SQLite is a single-node pilot, not a distributed or HA database. The built-in API limiter is process-local, and reverse proxy users may share its IP bucket. Local tests are not a production security certification.

Existing v25 data are in browser-local/Claude artifact stores; no automatic migration, no verified historical data imported, no silent double-counting. Existing WVU pricing/rate tables, external ILO data, task templates, advanced progress regression, original ladder procedure UI and registry remain in the legacy application; the new shared database reuses the closure guard and process Dynamics engine, not full functional parity. Evidence is a reference registry, not file upload, document retrieval, or verified backing. Covered-day correction/reversal, organization-private project access, versioned ledger settings, enterprise file ingestion/search, password recovery, role changes, data export and backend certification need further product work. No live OpenAI key or external deployment is included.

## Test

```sh
node --test tests/*.test.cjs v2/tests/*.test.cjs
# Optional real Chromium browser flow:
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
node v2/tests/browser.cjs
```

GitHub Actions runs the independent enterprise API and browser workflows and the existing v25 regression. Browser tests use isolated in-memory data, 400px and 1280px, and no real data or credentials.
