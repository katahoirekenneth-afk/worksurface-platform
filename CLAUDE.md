# Working on this repository

This repository mirrors the Claude artifact "Worksurface platform":
- slug: 6f825cf6-2dc7-434e-827e-6c249301bac6
- URL: https://claude.ai/artifact/Eme451mysgZTLaCkMigcGD

## Rule: every artifact update is committed here
After each update to the artifact (publish_files or publish_version), commit the same files to `main` and push:
1. Edit `index.html` (and the scripts it loads, if needed) in this folder. These files are the source of truth.
2. Test with Playwright at 1280px and 400px. Check for no page errors and no horizontal overflow.
3. Update the artifact from these files.
4. Add a version note to `docs/BASE44_v2_additions.md`.
5. Commit on `main`. Put the artifact version id in the commit message, then push: `git push -u origin main`, retrying network errors with backoff.

The artifact and `main` should always hold the same copies of the files the page loads. Since 02/01/2027 (31 files) that is:
`index.html`, `calc-core.js`, `ladder-core.js`, `integrity-core.js`, `framework-contract.js`, `dynamics-core.js`, `gux-legacy.css`, `gux-legacy.js`, `axis-core.js`, `regression-core.js`, `org-report-core.js`, `linkage-core.js`, `v2/web/gux.css`, `v2/web/theme.js`, `v2/web/workfield.js`,
for the Library view's File guide panel `portal/file-guide-panel.mjs`,
and for the Planner view's Guide panel `portal/guide-panel.mjs` and `guide-engine/` (`manifest.json`, `guideEngine.mjs`, `standards.mjs`, `samples.mjs`, `guard.mjs`),
and for the Economy view and the bulletin page (page 21) `economy/` (`index.html`, `feed.json`, `rates.json`, `tenders.json`, `markets.json`, `economy-core.js`, `costs-core.js`, `costs-ui.js`, `costs.css`).
The monthly bulletin routine is in `docs/ECONOMIC_BULLETIN_SDD.md`: a new issue changes `economy/feed.json` (and `economy/rates.json` when rates change), which then go to the artifact too. `economy/tenders.json` is checked and refreshed the same way (see the SDD's tender section).
The app stops working without `calc-core.js`: every value formula lives there.
If a change on `main` adds a script or stylesheet to `index.html`, add that file to the artifact too.

## Conventions
- Organization: Rapid Engineering Institute (REI), Kampala, Uganda. Money in UGX, dates as DD/MM/YYYY.
- Formulas live only in `calc-core.js`. Pages call `window.WorksurfaceCalc`; `tests/calc-adoption.test.cjs` fails if a page copies a formula back in.
- The Streamlit app (`streamlit_app/`) gets every number through `streamlit_app/bridge.mjs` from `calc-core.js` and the guarded Guide engine. Do not port formulas to Python.
- `analyzer/` is the File Analyzer that runs on the user's own computer (Qwen through Ollama). Pages talk to it only through `portal/file-guide-panel.mjs` (browser) or `streamlit_app/file_guide.py` (loopback only), and must show file content as text, never HTML or Markdown.
- `analyzer/team_server.py` is the multi-user edition: Supabase sign-in, one folder and database per organization, roles from `rei_integration_members`. Never give it a secret key.
- Operations state (24 states, weekly records, regression, organization report): `axis-core.js`, `regression-core.js`, `org-report-core.js`; department links and breakers: `linkage-core.js`. Pure analysis modules like `dynamics-core.js`, labelled USER FRAMEWORK — PROVISIONAL and diagnostic only. The weekly record itself is `axisWeek` in `calc-core.js`. Design: `docs/OPERATIONS_STATE_HANDOFF.md`, `docs/FUSED_SWITCHBOARD_HANDOFF.md`, `docs/PLATFORM_AXIS_STATE_ACTIONS.md`. The Switchboard's "Value chain" (k = spare days) and "Operations state" (kλ = held work) are different measurements; never copy one into the other.
- Co-series operators: `operatorStatement` in `calc-core.js` (SDD `docs/CO_SERIES_OPERATORS_SDD.md`). Screens show the statement, reason and next step, never the angle or a combined score, and never about a named worker.
- Time and dates: one clock. Use the `calc-core.js` time functions (`workCalendar`, `deadlineCountdown`, `elapsedSince`, `finishEstimate`, `workingHoursBetween`, `workState`) with `CLK.now()` and `calNow()` in `index.html`; do not add another `new Date()` calculation. Kampala time, UTC+3. Estimated finishes come from `schedNow()` (`scheduleWork`); automatic messages go through `autoSay` into the in-app notifications only, once per key.
- The employee portal (`katahoirekenneth-afk/company-website-rholambdapsi`) ships this app and `calc-core.js` as one web package. After a change here lands on `main`, run `node scripts/sync-worksurface.mjs <this checkout>` in the portal and commit there; its `tests/worksurface-package.test.mjs` checks the copies.
- Licence: MIT (`LICENSE`); O*NET data stays CC BY 4.0 (`NOTICE.md`).
- `parts/` holds earlier blocks that were spliced into `index.html`. Do not treat them as current.
- When talking to the user, say the artifact was "updated", not "published".
