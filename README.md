# Worksurface platform

A team and organization work surface from the Rapid Engineering Institute (REI), Kampala. It is one page plus the step-ladder, integrity and dynamics cores. Money is in UGX and dates are DD/MM/YYYY.

## Public portal (proposed additive release)
The [opening page](welcome/index.html) and [interlinked master index](guide/index.html) introduce the public features and clearly label demo, prototype and research capabilities. Feature guides are generated from `portal/modules.json` using `node scripts/build-portal.cjs`; the shared palette reuses the existing System, Enterprise Light and Deep Twilight preference. The current workspace remains at `index.html`; public guide links may select an existing view with `?view=...` without changing task state. No shared backend or new prototype engine is activated by this portal. See [brand and navigation standard](docs/PUBLIC_PORTAL_STANDARD.md).

## Worksurface v2.1 GUX and work field

The public site now groups legacy work views into eight functional modules, with Enterprise Light and Deep Twilight themes and an 11-dimensional task/project/team/department/organization/objective radar in Measure. The enterprise pilot retains the eight operational phases, adds GUX navigation, explicit department-to-team mapping and audited per-task measurement comparisons. See [GUX and work-field specification](docs/GUX_WORKFIELD_V21.md). Unsupported dimensions stay unavailable. The static site does not host the enterprise database.

## Notation and checkpoint evidence contract

Bare i, j and lambda payload symbols are replaced by i_input, j_output, lambda_flow, lambda_value and lambda_fold. Steps 12, 16 and 36 now have explicit fail-closed evidence gates; task progress cannot satisfy them. Tensor and 11-dimensional outputs remain available as USER FRAMEWORK — PROVISIONAL diagnostics and cannot authorize action. See [notation and checkpoint contract](docs/NOTATION_CHECKPOINT_CONTRACT.md).

## Worksurface v2 enterprise pilot

The additive [v2 enterprise application](v2/README.md) includes the Octohead workspace, persistent organization-scoped SQLite records, role-based access, process analytics and a controlled read-only assistant. Run the Node 24 server with `node v2/server/start.cjs` after configuring the initial setup token as documented. GitHub Pages continues to serve the existing v25 application; it does not host the v2 backend.

## Independent REI research laboratory

The [research laboratory](lab/README.md) adds a dependency-free Python reference, separate JavaScript adapter, versioned claim registry, numerical stress tests, and identical-prompt ChatGPT/Claude evaluation. Run `python lab/run.py validate --out lab/runs/local-001` (Python 3.12 + Node 24). The [initial baseline](lab/baseline/REPORT.md) preserves acknowledged precision failures, not certified passes. No actual provider trials are claimed.

## What it does
- **Start:** organization setup. It matches the sector (ISIC Rev.4), size and location to:
  - teams and departments, with core finance, HR and management modules;
  - members, roles, ranks and RACI;
  - task templates;
  - routine β or new-task operations.
- **Tasks, Editor & keyboard, Board, β Orbit, Ladder:** a single task set viewed five ways, with the next step suggested in plain words.
- **Switchboard:** the inequality chains i > Σ > j > k, Lmn links and modules, norms, Conway alignment, unit limits, ranks, a timer and a network dial.
- **Measure:** the work value calculator (WVU) by organization, project, team, task or person, with progress regression, a timer and a department dial.
- **Work value:** the WVU estimate and certificate draft form, recorded certificates, and a tamper-evident registry preview. Official issuance, voiding and sealing are disabled until a trusted transactional backend is connected.
- **Planner:** a DeepCubeA-style network with A* search to estimate the route to closure.
- **Standards:** ILOSTAT Uganda benchmarks, ISCO-08 templates, the Poisson regression (flat vs sech) and the Möbius csch/sech ledger closures.
- **Dynamics:** local process-event recording, coverage-aware process/outcome gauges, stage-flow heatmap and provisional L/G/B tensors; reported and simulated data are separated.
- **Sphere:** a tesseract infographic combining the work sphere, the timer, the network dial, the Möbius ledger band and the blockchain registry on its vertices.

## Run it
Serve the folder from localhost (or HTTPS for a shared deployment), so Web Crypto SHA-256 is available:

    python3 -m http.server 8000

Without the shared database, data stays in the browser (localStorage). As a Claude artifact it uses the artifact database (collections tasks, ledger, backing, verify, wvu, config) for the team.

## Files
- `index.html`: the whole application. It is the source of truth.
- `ladder-core.js`: the 105-step stage ladder model.
- `dynamics-core.js`: pure event/gauge/network/tensor engine; see [Dynamics engine](docs/DYNAMICS_ENGINE.md).
- `parts/`: earlier source blocks that were spliced into `index.html`. They are kept for reference and may be older than `index.html`.
- `docs/BASE44_v2_additions.md`: the change log and specification (v2 to v18) for porting to Base44.
- `docs/screenshots/`: reference screenshots.

## Related pages

`related/` holds copies of the earlier standalone pages (Worksurface Desk, Work Value Calculator), kept in step with their artifacts. The platform's own files are `index.html` and `ladder-core.js` at the top.

## Live site (GitHub Pages)

https://katahoirekenneth-afk.github.io/worksurface-platform/

Served from `main`, folder `/`. On GitHub Pages the platform runs in single-browser mode: each visitor's data is saved in their own browser. The shared team database works only inside the Claude artifact. Every push to `main` updates the live site within a minute or two.

The earlier pages are at `related/worksurface-desk/` and `related/work-value-calculator/` under the same address.

## Integrity regression

Run node --test tests/*.test.cjs with Node 24. Optional browser smoke: install Playwright 1.62.1 and Chromium, then run node tests/browser-smoke.cjs. The application now requires integrity-core.js and dynamics-core.js as well as index.html and ladder-core.js. Legacy verifications require re-verification; existing certificates and sealed blocks are preserved. Do not treat a passing local hash check as authorization or legal proof. See [repair notes](docs/INTEGRITY_REPAIR.md).
