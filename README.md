# Worksurface platform

A team and organization work surface from the Rapid Engineering Institute (REI), Kampala. It is one self-contained page (`index.html`) plus the step-ladder core (`ladder-core.js`). Money is in UGX and dates are DD/MM/YYYY.

## What it does
- **Start:** organization setup. It matches the sector (ISIC Rev.4), size and location to:
  - teams and departments, with core finance, HR and management modules;
  - members, roles, ranks and RACI;
  - task templates;
  - routine β or new-task operations.
- **Tasks, Editor & keyboard, Board, β Orbit, Ladder:** a single task set viewed five ways, with the next step suggested in plain words.
- **Switchboard:** the inequality chains i > Σ > j > k, Lmn links and modules, norms, Conway alignment, unit limits, ranks, a timer and a network dial.
- **Measure:** the work value calculator (WVU) by organization, project, team, task or person, with progress regression, a timer and a department dial.
- **Work value:** the WVU ledger (certificates minted at step 105 with verified evidence) and the WVU blockchain registry.
- **Planner:** a DeepCubeA-style network with A* search to estimate the route to closure.
- **Standards:** ILOSTAT Uganda benchmarks, ISCO-08 templates, the Poisson regression (flat vs sech) and the Möbius csch/sech ledger closures.
- **Sphere:** a tesseract infographic combining the work sphere, the timer, the network dial, the Möbius ledger band and the blockchain registry on its vertices.

## Run it
Open `index.html` in a browser, or serve the folder:

    python3 -m http.server 8000

Without the shared database, data stays in the browser (localStorage). As a Claude artifact it uses the artifact database (collections tasks, ledger, backing, verify, wvu, config) for the team.

## Files
- `index.html`: the whole application. It is the source of truth.
- `ladder-core.js`: the 105-step stage ladder model.
- `parts/`: earlier source blocks that were spliced into `index.html`. They are kept for reference and may be older than `index.html`.
- `docs/BASE44_v2_additions.md`: the change log and specification (v2 to v18) for porting to Base44.
- `docs/screenshots/`: reference screenshots.

## Related pages

`related/` holds copies of the earlier standalone pages (Worksurface Desk, Work Value Calculator), kept in step with their artifacts. The platform's own files are `index.html` and `ladder-core.js` at the top.

## Live site (GitHub Pages)

https://katahoirekenneth-afk.github.io/worksurface-platform/

Served from `main`, folder `/`. On GitHub Pages the platform runs in single-browser mode: each visitor's data is saved in their own browser. The shared team database works only inside the Claude artifact. Every push to `main` updates the live site within a minute or two.

The earlier pages are at `related/worksurface-desk/` and `related/work-value-calculator/` under the same address.
