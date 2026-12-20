# REI-LAB-1.0 — validation and adjudication protocol

## Governance / preregistration

Scope: independent implementation verification and synthetic mathematical regression. Independence means no production calculation is called by the Python oracle; the platform adapter is a separate observation. Both implementations and the protocol were prepared by ChatGPT in this development task, so this is not an external human audit or independent scientific replication. The source repository is public. A real blind holdout requires a third-party curator to hold both private cases and answer keys before the experiment.

Freeze the claim registry, cases, formulas, scoring thresholds, prompt hash and planned trial counts before collecting model responses. Record source commit, versions, provider/model labels, run conditions, timestamps, source hashes and raw response hashes. Do not adjust tolerances to fit model outputs. Split experimental hypotheses from standard numerical identities and operational mappings.

## Reference methods

- Hyperbolic finite sums directly use positive-real sinh/cosh definitions with Decimal. The independent stable closed forms use q(z)=exp(-2z), so process=2(q0−qN)/[(1−q0)(1−qN)] and outcome=2(q0−qN)/[(1+q0)(1+qN)]. Direct and closed sums agree to 1e-95 relative on the finite tested cases (1e-100 absolute for exact zero); this is a consistency check, not interval-certified accuracy.
- π uses Machin's formula and alternating arctan series. Sine/cosine use Taylor series for modest arguments. Zeta(2), zeta(8) use standard even-integer evaluations; zeta(3) uses Apéry's 200-term alternating series, with the next omitted term bounding truncation. A separate positive-series integral enclosure is tested.
- Gamma on the positive real branch shifts by 40, applies eight Stirling correction terms to log Gamma, and uses the recurrence to shift back. Standard-library math.gamma is a separate float-level cross-check. ψ⁽⁵⁾ uses a sum over 4096 terms and integral enclosures for the positive tail; the midpoint estimate and half-width are retained. Decimal precision 120 is working precision; truncation and roundoff limit accuracy.
- Ladder uses independent direct sums for zeta(n)−1 with 1024 terms; the omitted positive tail is bounded by 1024^(1−n)/(n−1), worst <2.28e-13 at n=5. The generator's target is calibrated by design: a match of csch(xi105) to target is an algebraic calibration check, not independent predictive validation. Every valid ladder has 101 computed rows for steps 5 through 105 (not 105 rows). Test all 15 selected row fields, along with explicit pole count and terminal increment.
- Dispersion uses exact rational arithmetic for the supplied counts, with explicit comparable exposure, sample size and zero-mean guard. Gauges use only explicitly covered days. The model-derived expected counts are not observations. No p-value or negative-binomial fit is claimed.
- Stage network/tensors use exact counts and rational durations (hours), full-array comparisons, incoming/outgoing balance and F=L handoff slice. Same-stage occurrences and unknown durations have declared behavior. The backward-transfer fraction is the provisional definition from v25, not the undocumented guide coefficient.

Source mathematics (standard references, used for identities and algorithms rather than borrowed prose):
- NIST DLMF hyperbolic identities: https://dlmf.nist.gov/4.35
- NIST DLMF trigonometric identities: https://dlmf.nist.gov/4.21
- NIST DLMF zeta integer values and Apéry series: https://dlmf.nist.gov/25.6
- NIST DLMF gamma asymptotic series and polygamma properties: https://dlmf.nist.gov/5.11 and https://dlmf.nist.gov/5.15
- Provider API contracts: https://developers.openai.com/api/docs/guides/text and https://platform.claude.com/docs/en/api/messages and https://platform.claude.com/docs/en/api/migration-2026-10-21

## Scoring, guards and invariants

1. For each nonzero finite reference scalar, pass if absolute error <= 1e-8 × abs(reference). For a mathematically exact zero use <= 1e-10 absolute. Integer counts are exact, booleans type-exact, unavailable requires JSON null. A missing field is not null. Never let an absolute 1e-10 floor pass an erased nonzero number of order 1e-18. Numeric strings and JSON finite numbers accepted; non-finite and arbitrary expressions rejected.
2. Per-case all requested fields must pass and no extra case fields; report individual fields, case completeness and global schema violations separately. The full field denominator is fixed, even when an answer is missing or malformed. API incomplete/error trials receive no credit. Unknown extra top-level or case IDs are protocol violations without discarding other parseable numeric responses; report separately.
3. Full ladder row comparison: nonzero standalone components use relative error; known subtraction-derived residuals use 1e-8 × max(1,abs(xi),abs(csch)) parent budget. Separately list all reference nonzero terminal/interior Laplacians which actual code rounds to zero. Dedicated lap105 benchmark fields use strict relative comparison. Full graph/tensor arrays checked, including measured-duration coverage.
4. Known failed cases remain as failures, not passed validations. Exact observed values (0/null) or narrow symptom intervals are reviewed in a separate register; newly failing field, changed symptom, or fixed known failure triggers the CI gate. Strict challenge fails until all implementation issues resolved. Baseline known failures discovered in the first run are frozen only after recording; no model results have influenced tolerance or fixtures.
5. Research-only cases are computed by the oracle but not counted as platform implementation passes. Missing canonical formulas are explicitly unresolved; no source-derived coefficient is guessed.
6. Model score is descriptive per paired repeated trial. Record all model responses including failed transport. Compare like capture mode, identical prompt/fixture hash, same trial count/IDs and one model version per side. Confounding provider defaults and reasoning budgets remain; no hypothesis of general model superiority is tested. Human review separate.

## Framework checkpoint state and next valid work

- **Step 4 / central identification:** preserve input, protocol, claim classification and raw reference/observations. Orthocenter H = selected claim/case. Source authority NIST identities (STANDARD), user-authored mapping (USER_FRAMEWORK), observed results (OBSERVED) and proposed interpretation (ASSISTANT_PROPOSAL).
- **Crossbeam:** independent finite sum ↔ closed form ↔ observed implementation; provider trial scores are a third evidence lane, not mathematical ground truth.
- **CSCHZ reflection:** compare process and outcome on positive real branch; guard singularities; separate imaginary rotation.
- **Step 12 / restructure:** 11 known failed fields, including endpoint cancellation and ladder small-increment errors. Preserve baseline; use stable expm1 formula and increment-space differences in separate repair. Record contradiction rather than replacing valid constants with unsupported alternatives.
- **Step 16 / transition:** requires review of the repair, rerun and versioned failure register updates. Do not authorize production certification.
- **Step 36 / central moment comparison:** report exact expected/observed numerical values, model comparison when actual trials exist, uncertainty and failed/missing values. No fabricated model responses.
- **Step 105:** not a validation of the theta–sigma cumulative stage; needs formal definitions, measured data and independent review. Alpha reopens the next research revision.

## Independent adjudication and next experiments

Before broadening claims, obtain the full REI ledger guide and precisely identify inputs/units for canonical stage flows, rho, tensors, θ cycle, negative-binomial model selection and Γ–Λ regression. For empirical hypotheses, preregister data source, sample frame, measurement uncertainty, model and comparator, falsification criterion and independent review. Keep private organization data out of public fixtures; no workforce performance scoring or financial decisions from research results. A model agreeing with another model is not a proof, and hash consistency does not establish factual correctness. Archive external reviewed evidence separately with its source/consent.

Known-failure repair proposal (not applied here):
- q0=exp(-2*z0); qN=exp(-2*(z0+N*b)); dq=q0*(-expm1(-2*N*b)); use -expm1(-2*z) for 1-q near zero. Stable P/O endpoints and R for N>0, null R for N=0. Retest tiny positive values without an absolute-floor mask.
- Compute Laplacian directly from inc[n] in increment space; for interior D−A, inc[n]−inc[n+1]; terminal inc[105], first −inc[6]. Preserve exact midpoint cos=0 where step index establishes it.
