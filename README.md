# Worksurface platform

A team and organization work surface from the Rapid Engineering Institute (REI), Kampala. It is one page plus the step-ladder, integrity and dynamics cores. Money is in UGX and dates are DD/MM/YYYY.

## Worksurface document and navigation standard (REI-WS-DNS v1.0)
Owner-adopted 24/12/2026. The [opening page (01)](welcome/index.html), [master index (02)](guide/index.html) and [mission control (04)](guide/mission/index.html) use a permanent 01–20 page register; additional pages receive new numbers, never reused numbers. Search relevance is independent of page numbering. See the [formal standard](docs/WORKSURFACE_DOCUMENT_NAVIGATION_STANDARD.md), [machine-readable register](portal/page-register.json), [integration design](docs/PORTAL_INTEGRATION_V02.md) and [brand and navigation contract](docs/PUBLIC_PORTAL_STANDARD.md). Feature guides are generated from `portal/modules.json` and `portal/catalog.json`; `node scripts/check-page-register.cjs` verifies page identity, and `node scripts/build-portal.cjs` regenerates guides. System, Enterprise Light and Deep Twilight remain shared. The browser-local workspace is page 20; the synthetic evidence lab is page 12. No production backend or authorization is implied by document adoption.

## Worksurface v2.1 GUX and work field

The public site now groups legacy work views into eight functional modules, with Enterprise Light and Deep Twilight themes and an 11-dimensional task/project/team/department/organization/objective radar in Measure. The enterprise pilot retains the eight operational phases, adds GUX navigation, explicit department-to-team mapping and audited per-task measurement comparisons. See [GUX and work-field specification](docs/GUX_WORKFIELD_V21.md). Unsupported dimensions stay unavailable. The static site does not host the enterprise database.

## Notation and checkpoint evidence contract

Bare i, j and lambda payload symbols are replaced by i_input, j_output, lambda_flow, lambda_value and lambda_fold. Steps 12, 16 and 36 now have explicit fail-closed evidence gates; task progress cannot satisfy them. Tensor and 11-dimensional outputs remain available as USER FRAMEWORK — PROVISIONAL diagnostics and cannot authorize action. See [notation and checkpoint contract](docs/NOTATION_CHECKPOINT_CONTRACT.md).

## Worksurface v2 enterprise pilot

The additive [v2 enterprise application](v2/README.md) includes the Octohead workspace, persistent organization-scoped SQLite records, role-based access, process analytics and a controlled read-only assistant. Run the Node 24 server with `node v2/server/start.cjs` after configuring the initial setup token as documented. GitHub Pages continues to serve the existing v25 application; it does not host the v2 backend.

## Independent REI research laboratory

The [research laboratory](lab/README.md) adds a dependency-free Python reference, separate JavaScript adapter, versioned claim registry, numerical stress tests, and identical-prompt ChatGPT/Claude evaluation. Run `python lab/run.py validate --out lab/runs/local-001` (Python 3.12 + Node 24). The [initial baseline](lab/baseline/REPORT.md) preserves acknowledged precision failures, not certified passes. No actual provider trials are claimed.

## Streamlit app

[`streamlit_app/`](streamlit_app/README.md) offers the numbered Worksurface Studio (REI-WS-DNS 01–20), staffing and PERT forecasts, cycle priorities, synthetic historical intake and tensor recalibration, 11D diagnostics, shadow payroll and pricing, guarded Guide v0.3 and training diagnostics. Its shared JavaScript engines preserve parity with the web app. The public demo at https://worksurface-platform.streamlit.app/ tracks `main`. Private pilot access requires the separate Supabase migration and verified tenant-isolation tests; real intake remains locked. Run with `pip install -r streamlit_app/requirements.txt` then `streamlit run streamlit_app/app.py`.

## File guide (private file analysis)

[`analyzer/`](analyzer/README.md) reads files on your own computer with a private Qwen 3.5 model through Ollama, automatically as they arrive (uploads from the panel, the app's Library and Studio, and watched folders), hides passwords and keys from the model, stores summaries and quoted facts in SQLite there, links files to projects and tasks, and suggests form entries. Files are never uploaded or changed. Connect it from portal page 11, the app's Library view, or Studio page 11 run locally.

Plans: [docs/QWEN_HOSTING_PLAN.md](docs/QWEN_HOSTING_PLAN.md) (one Qwen server for the team; `analyzer/team_server.py` is built and tested, not deployed) and [docs/CO_SERIES_OPERATORS_SDD.md](docs/CO_SERIES_OPERATORS_SDD.md) (co-series operators; step 1 is in `calc-core.js`).

## Licence

MIT (see [LICENSE](LICENSE)). The O*NET subset keeps its CC BY 4.0 licence, and the Guide engine's DeepCubeA notice is kept: see [NOTICE.md](NOTICE.md).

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
