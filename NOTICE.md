# Notices

Worksurface is released under the MIT License (see `LICENSE`), except for the material listed here, which keeps its own terms.

## O*NET data (CC BY 4.0, not MIT)

`integration/onet-sector-pack.json`, and the occupational task references shown from it, come from the O*NET 31.1 Database by the U.S. Department of Labor, Employment and Training Administration (USDOL/ETA), used under the Creative Commons Attribution 4.0 International License (https://creativecommons.org/licenses/by/4.0/).

Changes: REI selected hotel and engineering roles, added identifiers and omitted detailed work activities. Ratings are U.S. occupational references only, not local estimates or regulations. O*NET® is a trademark of USDOL/ETA; this project is not endorsed by USDOL/ETA.

Anyone reusing this file must keep this attribution and say what they changed.

## Guide engine method (DeepCubeA, MIT)

The Guide engine (`guide-engine/guideEngine.mjs`) follows the DeepCubeA method: Agostinelli, F., McAleer, S., Shmakov, A. and Baldi, P. (2019), "Solving the Rubik's cube with deep reinforcement learning and search", *Nature Machine Intelligence* 1, 356–363. DeepCubeA's code is under this notice, which is kept with the engine:

> MIT License. Copyright (c) 2024 Forest Agostinelli.
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.

## Standards and laws

`guide-engine/standards.mjs` names standards and laws (ISO, Codex, ILO, Ugandan Acts) and summarises them in plain words. It does not contain their text. The standards remain the property of their publishers; buy or consult the official editions before relying on them.

## Dependencies (not included in this repository)

| Package | Licence | Used by |
|---|---|---|
| Streamlit | Apache-2.0 | `streamlit_app/` |
| nodejs-wheel-binaries (Node.js) | MIT (Node.js licence) | `streamlit_app/` runs the shared JavaScript with it |
| Playwright | Apache-2.0 | browser tests only |

## Not a licence to anything else

The MIT License covers this code and documentation. It does not grant rights to the Rapid Engineering Institute name or logo, and it is not legal, payroll, tax or engineering advice: pay, equity, PAYE, NSSF and engineering sign-off still need the qualified review described in `docs/CONSOLIDATION_PLAN.md`.
