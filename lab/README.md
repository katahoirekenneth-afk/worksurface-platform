# REI independent research laboratory · REI-LAB-1.0

An additive research workspace for Worksurface. Its purpose is to reproduce declared mathematical relationships, detect numerical regressions, and compare actual ChatGPT and Claude outputs under a common protocol. It is separate from the production app, existing WVU ledger and enterprise database. No organization data, private records, production credentials, or model output are required. Do not use this laboratory as a certification authority.

**First baseline:** 37 synthetic cases, 205 model-answer fields, 32 cases connected to actual platform engines and five research-only cases. 27 implementation cases match the oracle; five cases expose 11 known failed fields (including two full-row failures). The laboratory reports them as KNOWN_FAILURE, not PASS.

## Run the lab

Requirements: Python 3.12 and Node.js 24. No Python packages, Node packages, server, network call or API key are needed for the deterministic laboratory. The baseline was generated with Python 3.12.16 and Node 24.24.0; every run records actual versions and SHA-256 of the fixtures, prompt, claims, known failures and implementation sources. Use those exact versions for the closest reproduction. CI uses the specified major/minor runtime families and records patch versions.

From repository root:

```sh
python -m unittest discover -s lab/tests -v
python lab/run.py validate --out lab/runs/local-001 --revision "$(git rev-parse HEAD)"
```

Open `lab/runs/local-001/REPORT.md`. Full independent reference values, original platform results, field-by-field validation, row precision losses and source manifest are stored in JSON. Run directories are intentionally not overwritten. Numerical outputs are reproducible within declared error budgets; metadata varies with the source revision/runtime. See [baseline report](baseline/REPORT.md) for the first results.

The exit code 0 from `validate` means no **unexpected** failure or unexpected pass. A known precision failure remains a failed result. To challenge all unresolved implementation failures (expected to return exit code 1 on the first baseline):

```sh
python lab/run.py challenge --out lab/runs/challenge-001
```

Do not change tolerance or expected-failure entries merely to obtain a green run. An XPASS (a repaired known failure) is intentionally a CI failure until the register is reviewed and updated with evidence. This prevents silent acceptance of altered behavior.

## Architecture and authorities

| File | Role |
| --- | --- |
| `fixtures/claims.json` | Claim registry, source, provenance, open questions and validation boundaries |
| `fixtures/cases.json` | Fixed synthetic inputs and output fields; no target answers |
| `reference.py` | Independent 120-working-digit Decimal/Fraction oracle, standard library only |
| `platform-adapter.cjs` | Observes actual integrity-core.js, ladder-core.js, dynamics-core.js without changing them |
| `validate.py` | Reference/implementation cross-checks, full ladder row checks, full tensor arrays, failure register |
| `fixtures/known_failures.json` | Enumerated exact/narrow symptomatic failures; strict XPASS handling |
| `model_compare.py` | Identical prompt, manual trial capture, optional provider adapters and objective field scoring |
| `run.py` | Command-line workflow |
| `tests/` | Laboratory self-tests including provider mocks and malformed trial handling |
| `baseline/` | Versioned initial report and compact validation evidence |

GitHub Actions runs the lab separately from the product suites, publishes the Markdown report to the workflow summary, and uploads full JSON evidence for each run. It never calls an LLM. Both old platform and enterprise v2 sources remain unchanged.

## Compare ChatGPT and Claude (without API keys)

1. Open the **[exact benchmark prompt](fixtures/PROMPT.txt)**. Start a fresh ChatGPT conversation and a fresh Claude conversation with the same model settings/access conditions as far as possible. Copy the exact prompt unchanged, with no previous model responses, source code, answer file or web/file tools. The public repo is not a hidden holdout. Ask each to return only the requested JSON. Do not fix an answer after seeing the oracle. Record actual UI model labels, product mode, date, tool access, reasoning/temperature settings if shown, and any conditions not known.
2. Save the actual raw reply text as local files (e.g. `chatgpt.txt`, `claude.txt`). Preserve the text including mistakes or invalid JSON. The fixtures are synthetic; don't paste private project data.
3. Capture both replies. Use the actual model labels in place of the placeholders:

```sh
python lab/run.py capture --provider chatgpt --model "ACTUAL_CHATGPT_LABEL" --trial 1 --input chatgpt.txt --out lab/trial_records/gpt-1.json --attest-exact-prompt --settings "record actual conditions"
python lab/run.py capture --provider claude --model "ACTUAL_CLAUDE_LABEL" --trial 1 --input claude.txt --out lab/trial_records/claude-1.json --attest-exact-prompt --settings "record actual conditions"
python lab/run.py compare --left lab/trial_records/gpt-1.json --right lab/trial_records/claude-1.json --out lab/runs/comparison-001
```

For a single response, `python lab/run.py score --input RECORD.json --out SCORE.json`. The comparison reports exact matched fields and fully correct cases, missing fields, schema violations and failed trials. It validates the raw-response hash and fixture/prompt hashes; manual provenance is the operator's attestation, not proof a provider produced it. Repeat paired trial numbers (at least three independent fresh conversations per provider is a suggested exploratory minimum) and include **all** responses, including failed transports or malformed outputs. Pass multiple record paths after --left/--right. The scorer is deterministic, not a model judging itself. Review reasoning using [HUMAN_REVIEW.md](HUMAN_REVIEW.md).

**No real ChatGPT/Claude trials have been captured for this baseline.** The test suite's response strings are synthetic test fixtures only, not model results. No claimed winner.

## Optional API comparison

The API runner sends exactly the same public synthetic prompt to an OpenAI Responses API model and an Anthropic Messages API model. It sends no repository files or customer records. These are API-model comparisons, not ChatGPT/Claude product-interface comparisons. Both providers require authorized credentials and may charge for requests. Configure provider API keys in your trusted environment/secret manager; do not commit them. Specify actual supported model IDs rather than guessing aliases. The runner uses a fixed 9,000 output token cap, provider default sampling/settings, no tools, a bounded timeout, and no redirects. OpenAI uses store=false; the laboratory does not guarantee provider zero retention. Anthropic sends version 2026-10-21, explicitly recorded in the trial settings. Provider response IDs, resolved models, usage, raw text, transport status and hashes are preserved. Failed requests remain failed trials; no paid calls are retried automatically.

```sh
# Set OPENAI_API_KEY and ANTHROPIC_API_KEY securely, and replace exact model IDs.
python lab/run.py collect --provider openai-api --model ACTUAL_OPENAI_MODEL_ID --trial 1 --allow-external --out lab/trial_records/openai-1.json
python lab/run.py collect --provider anthropic-api --model ACTUAL_ANTHROPIC_MODEL_ID --trial 1 --allow-external --out lab/trial_records/anthropic-1.json
python lab/run.py compare --left lab/trial_records/openai-1.json --right lab/trial_records/anthropic-1.json --out lab/runs/api-comparison-001
```

No call is made without --allow-external and a provider key. Provider adapters are contract-tested with injected mocks; neither live API has been called in this baseline. Do not pool different model versions, mix product-UI and API runs, suppress failed trials, or interpret descriptive accuracy on one public set as general model superiority. Manual capture conditions are self-reported, and disabling tools is an operator instruction, not cryptographic enforcement.

## Research protocol and current findings

Read [PROTOCOL.md](PROTOCOL.md). The initial independent oracle uses 120 **working** decimal digits, not 120 certified digits for every algorithm: truncated zeta sums, Stirling remainder, and polygamma tail bounds constrain achievable accuracy. The frozen scoring threshold is relative 1e-8 for nonzero quantities and absolute 1e-10 for mathematical zero; integer counts, booleans and nulls are exact. For row-derived subtraction residuals, parent-scale tolerance and lost-nonzero-to-zero diagnostics are reported separately. Known failures use exact symptoms or narrow observed intervals; tolerances were not relaxed to turn failures into passes.

Three research findings need a separate repair PR:

- Large positive z: endpoint coth/tanh subtraction yields zero where direct sums remain positive, erasing R. Use stable exp(-2z) differences and expm1 near poles rather than subtracting saturated values.
- The step-105 Laplacian can round to zero while its underlying increment is nonzero. Compute directly from the increments (terminal = inc_105; interior = inc_n − inc_(n+1)).
- At step 55, cos(pi/2) evaluated in binary64 is nonzero, contaminating tiny increments. Use the exact symbolic zero for the known midpoint, not broad zeroing of small genuine values.

The laboratory does not repair the production math itself. Preserve the failed baseline, propose and implement the repair separately, then remove only genuinely resolved known failures after independent validation. The complete REI Möbius guide's canonical rho/stage flows and L/G/B definitions are still absent; provisional candidate definitions are tested as such. The Gamma-Lambda lifecycle, G105 and other incompletely specified framework or physical claims remain unresolved.

## Reproducibility / deployment boundary

For an optional disposable local container, build `docker build -f lab/Dockerfile -t rei-research-lab .` and run `docker run --rm -v "$PWD/lab/runs:/runs" rei-research-lab validate --out /runs/container-001`. This uses Node 24/Python 3.12 runtime-family images; tags are mutable, use pinned digests for an archival run. The Docker build is supplied but has not been executed here. No laboratory server or cloud-hosting resources were provisioned.

Raw trial records, output runs, transient data and secrets are ignored by git. Review and publish only deliberately approved benchmark evidence.
