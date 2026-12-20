# REI independent research laboratory — validation report

Protocol: `REI-LAB-1.0` · Source revision: `53e8923c4699d64a30bafb02efac751006ce9ac5`
Python 3.12.16 · Node v24.24.0 · Decimal 120 digits

**Evidence boundary:** synthetic fixtures and numerical checks; no empirical, physical, financial, or certification authority.

| Platform-mapped case status | Count |
|---|---:|
| PASS | 27 |
| KNOWN_FAILURE | 5 |
| FAIL | 0 |
| RESEARCH_ONLY | 5 |

Known failed fields: **11**. Unexpected failed fields: **0**. Unexpected passes: **0**.

## Reproduced reference constants

| Definition | Independent result |
|---|---:|
| ζ(3)/ζ(2) | 0.7307629694 |
| λ = √7/3 | 0.8819171037 |
| sech(λ) | 0.7068350229 |
| Γ(1−λ) | 7.996994276 |
| ψ⁽⁵⁾(λ) | 258.0035512 |
| ζ(3)/ζ(8) | 1.197175592 |
| λ ζ(3)/ζ(8) | 1.055809631 |
| Default Σ process | 1.163933153 |
| Default Σ outcome | 0.5378625828 |
| Default R | 0.4621077948 |

## Known failures — Step 12 / restructure

| Case | Field | Reference | Platform |
|---|---|---:|---:|
| ledger-cancel-20 | process_closed | 8.496474541e-18 | 0 |
| ledger-cancel-20 | outcome_closed | 8.496474541e-18 | 0 |
| ledger-cancel-20 | conversion | 1.000000000 | unavailable |
| ledger-cancel-90 | process_closed | 1.161103651e-78 | 0 |
| ledger-cancel-90 | outcome_closed | 1.161103651e-78 | 0 |
| ledger-cancel-90 | conversion | 1.000000000 | unavailable |
| ladder-default | lap105 | 4.693891396e-31 | 0 |
| ladder-default | row 55:inc | 5.284851887e-16 | 5.285726635e-16 |
| ladder-zero-sigma | lap105 | 3.653514991e-31 | 0 |
| ladder-variant | lap105 | 2.995557824e-31 | 0 |
| ladder-variant | row 55:inc | 3.372698276e-16 | 3.374447772e-16 |

A known failure is not a pass. The large-z endpoint subtraction loses small nonzero values; a stable exponential-difference form is the proposed repair. The ladder can lose a mathematically nonzero terminal Laplacian increment when adjacent coordinates round to the same binary64 value. The theoretical zero at θ=π/2 also contaminates small increments when evaluated with binary64 cosine. Full row checks use parent-coordinate error budgets for subtractions; lost nonzero-to-zero values are separately recorded in validation.json. Do not treat tiny absolute residuals as evidence of relative closure.

## Case register

| Case | Engine | Status | Full row checks | Nonzero Laplacian lost to zero |
|---|---|---|---:|---:|
| ledger-default | ledger | PASS | 0 | 0 |
| ledger-near-pole | ledger | PASS | 0 | 0 |
| ledger-short | ledger | PASS | 0 | 0 |
| ledger-cancel-20 | ledger | KNOWN_FAILURE | 0 | 0 |
| ledger-cancel-90 | ledger | KNOWN_FAILURE | 0 | 0 |
| ledger-zero-steps | ledger | PASS | 0 | 0 |
| ledger-large-N | ledger | PASS | 0 | 0 |
| ledger-pole | ledger | PASS | 0 | 0 |
| ledger-negative-beta | ledger | PASS | 0 | 0 |
| ledger-fractional-N | ledger | PASS | 0 | 0 |
| ledger-outside-domain | ledger | PASS | 0 | 0 |
| constants-kkt | constants | RESEARCH_ONLY | 0 | 0 |
| phase-orthocenter | phase | RESEARCH_ONLY | 0 | 0 |
| phase-off-center | phase | RESEARCH_ONLY | 0 | 0 |
| phase-boundary | phase | RESEARCH_ONLY | 0 | 0 |
| rotation-half-twist | rotation | RESEARCH_ONLY | 0 | 0 |
| ladder-default | ladder | KNOWN_FAILURE | 1515 | 1 |
| ladder-zero-sigma | ladder | KNOWN_FAILURE | 1515 | 49 |
| ladder-variant | ladder | KNOWN_FAILURE | 1515 | 1 |
| ladder-reject-target | ladder | PASS | 0 | 0 |
| ladder-reject-sigma | ladder | PASS | 0 | 0 |
| dispersion-basic | dispersion | PASS | 0 | 0 |
| dispersion-over | dispersion | PASS | 0 | 0 |
| dispersion-zero | dispersion | PASS | 0 | 0 |
| dispersion-unmatched | dispersion | PASS | 0 | 0 |
| dispersion-small | dispersion | PASS | 0 | 0 |
| gauge-covered | gauges | PASS | 0 | 0 |
| gauge-zero | gauges | PASS | 0 | 0 |
| gauge-incomplete | gauges | PASS | 0 | 0 |
| gauge-no-plan | gauges | PASS | 0 | 0 |
| network-flow | network | PASS | 0 | 0 |
| network-empty | network | PASS | 0 | 0 |
| closure-complete | closure | PASS | 0 | 0 |
| closure-missing | closure | PASS | 0 | 0 |
| closure-active | closure | PASS | 0 | 0 |
| closure-early-stage | closure | PASS | 0 | 0 |
| closure-zero-target | closure | PASS | 0 | 0 |

## Model comparison

No ChatGPT or Claude trial was executed for this baseline. Use the identical generated prompt and capture/evaluate actual replies. OpenAI API and Claude API are separate from product-interface trials. Never fabricate provider results.

## Provenance

The machine-readable reference.json, platform.json and validation.json in the run directory preserve exact values, per-field outcomes and source SHA-256 hashes. The claims registry lists unresolved canonical guide definitions and hypotheses. Research-only cases have no platform adapter; they are not platform passes.
