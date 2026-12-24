# Guide engine v0.3

Plans the order of work across departments. Each task has four gates: Input, Process, Output and Exchange. A trained tensor network guides an A* search, and a proof search reports either "proven best" or a lower bound that no order can beat.

| File | What it is |
|---|---|
| `guideEngine.mjs` | The engine, byte for byte as supplied (Guide v0.3). Do not edit it: change it only by replacing it with a new checked version. |
| `standards.mjs` | Project templates (hotel shift, engineering permit package), cited rules and the zero-down form logic. All minutes are samples. |
| `samples.mjs` | The 8-task hotel sample board used in the design's acceptance tests. |
| `manifest.json` | SHA-256 of each file. The browser panel (`portal/guide-panel.mjs`) refuses to run a file whose bytes do not match. |

## Where it appears
- Page 09, Cycles & priorities (`guide/cycles/`), in the "Guide: order of work" panel.
- The working app, Planner view (`index.html?view=plan`).

## Checks
- `node --test tests/guide-engine.test.cjs` runs the design's acceptance tests: hotel cost 147, rule 149, finish 14 blocks, proven best; 9 missing items on an empty form; the permit package order; refusing a task that waits; the loop error; the self-accept error; a changed weight character; all accepted gives no plan.
- `node integration/guide-check.mjs guide-engine/guideEngine.mjs` runs it against the integration ledger, which still marks the engine's own "proven" claim as `UNVERIFIED_EXTERNAL_CLAIM`.

## Limits
- Trained on simulated boards only. Times are samples until a team lead confirms them. The rules each need a named, qualified checker before live use.
- At most 10 tasks and 6 departments a board.
- Advice only: the Guide never moves a task. Only evidence at a gate, or the receiver's acceptance, does that.
- The rule that another organization's tasks are refused belongs to the server and is not tested here (there is no server yet).

Method follows DeepCubeA (Agostinelli et al., 2019). Code MIT License, Copyright (c) 2024 Forest Agostinelli.
