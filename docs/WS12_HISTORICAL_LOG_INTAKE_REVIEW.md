# WS-12 · Historical log intake and recalibration — implementation review v0.2
24/12/2026 · REI · USER_FRAMEWORK requirements / ASSISTANT IMPLEMENTATION.
Proposed review branch under the adopted REI-WS-DNS standard. Existing page IDs remain unchanged.

## Source and provenance
- User supplied REI Log Intake & Recalibration SDD v0.1 (prototype code and reported synthetic test).
- Supplied `onet_31_1_pack (2).json`, byte SHA-256
  `d35b2f1ff88625861079149dfd7053c0e126b85387a7683321306234230545f4`:
  1,016 occupation entries, 18,838 distinct composite task IDs. This is the supplied pack;
  no live O*NET download or external local-compliance verification performed.
- O*NET template pack (2), 8 hotel roles / 170 duties, 7 engineering roles / 152 duties.
  The bundled sector subset contains only the relevant 322 duty references; source and
  CC BY 4.0 attribution are embedded in it. USDOL/ETA is the source of the supplied
  occupational data. O*NET® is a trademark of USDOL/ETA. US ratings remain reference data.
- Supplied learning manifest: demo-engineering, SYNTHETIC, LAB_ONLY, 0 observations,
  0 calibrations, 0 exact Q labels. It is not an observed training dataset or proof of
  learning. Source-head hash alone cannot verify omitted event bytes.

## Crossbeam and regression of v0.1
| Finding | Correction |
|---|---|
| Distinct dates of all tasks counted as exposure for each task | Explicit comparable complete-day dates and closed days for every approved canonical task; absent dates missing |
| Missing quantity defaults to 1 | Reject malformed or missing mapped quantity; explicit one-entry-per-unit declaration required if column absent |
| Unknown outcome Boolean coerces to false | Known accepted counts; explicit all-units status semantics; unknown stays unknown |
| Missing duration contributes zero with all-unit denominator | Keep duration/timed units as paired measurements, calculate over timed units only |
| Row-level success rate, count-level Beta denominator | Use known attempted units and accepted units, not entries |
| Free-text personal details and raw file | Synthetic-only CSV in browser memory; exclude suspicious headers, flag likely task identifiers, review every alias; no raw rows/alias/name exported; discard draft and source after approval |
| Weak or confidently wrong O*NET candidate | Lexical suggestion only; every approved group requires exact canonical duty ID and reviewer-confirmed mapping; no assumed SOP sequence |
| Many-to-one alias groups repeat denominator | Combine by canonical ID only with identical unit and coverage; reject potential duplicate observations without distinct entry IDs |
| Normal interval for small counts | Numerical Gamma CDF equal-tailed credible interval; large shapes use labeled Wilson–Hilferty approximation |
| O*NET ratings treated as local frequency/rate priors | Retain provided ratings as reference; declared weak operational prior is separate |
| Unbound approval and mutable output | Hash-bind draft inputs, source template, decisions, canonical tensor and approved timestamp; revalidate tensor on calculation; hashes are not authenticity |

## Actual page and data flow
WS-12 section `#historical-intake` linked from WS-04, WS-06, WS-11, WS-13, WS-14 and WS-16.

A. User confirms synthetic test origin, loads example or CSV (1 MiB, <=5000 rows).
B. Explicit column mapping and date format (ISO or DD/MM/YYYY), duration units,
   per-row quantity / status / timing semantics, optional date period (<=366 days).
   Columns matching personal-data patterns cannot be mapped. Raw file stays in local
   memory. No data persisted in local/session Storage. No actual user logs permitted.
C. Review per alias: preview known denominator, elapsed median, weak match, skipped
   rows and warnings; choose valid exact O*NET SOC#task ID, unit, observed dates,
   closed dates, approve/reject and independently confirm. Each approved group requires
   all its entry dates be declared complete; dates not in observed or closed sets
   stay missing. If some rows are partial, reject that group or correct input. 
   Coverage means comparable eight-hour working days, not inferred attendance.
D. Build task×day×measure tensor and coverage mask; calculate only after explicit
   review. Export approved tensor and derived calibration results under
   `LAB_ONLY`. Clear raw source, file input, task aliases and review form from memory
   after approval; no personal-data assurances beyond this prototype's limited checks.
   Rejected groups only appear as generated group IDs/decisions. Cost UGX is separate
   from revenue and is retained only with cost-known-entry counts. No auto-replacement
   of ledger, standards, operational task states or neural weights.

The stable eight measure layers are attempted, accepted, knownAttempts, minutes,
timedUnits, entries, costUGX, costKnownEntries. Missing/closed days remain all null;
an explicitly covered observed day with no entries has count 0. Outcome and timing
numerators of zero are interpreted only with their known denominators. Cost is null
when not known. Aliases may aggregate into one canonical task only with identical
unit and coverage; potential identical duplicate rows require unique entry IDs.
The JSON export has `approvedTensor` (hash-bound) and `calibrations` (derived);
recalculate rather than trust a separately modified derived report.

## Mathematical basis
- Standard: for independent Poisson counts over comparable complete workdays and
  Gamma prior using shape/rate (not scale), posterior shape a=1+sum count and rate
  b=0.2+observedDays. Posterior mean a/b; 95% equal-tailed credible interval from
  numerical Gamma CDF, large shape labeled approximation. This is not a frequentist
  CI and not a generalized model of irregular exposure.
- Standard: Beta(1,1) update with known attempted units and accepted units. If no
  known outcome denominator, unavailable. No claim of independence/representativeness
  beyond the simulated model; observed trial correlation and selection bias need review.
- Weighted elapsed minutes / measured timed units; per-entry median of elapsed/time
  units shown separately before approval. Do not treat aggregate shift effort as one
  unit or mix duration and waiting.
- Frequency category is a REI heuristic using observed average per declared comparable
  eight-hour workday. It is not the O*NET US respondent frequency rating.
- Sample dispersion variance/mean only on >=3 comparable observed days with positive
  mean; not a formal model-selection test or automatic negative-binomial switch.
- One site / one sector / one homogeneous output-unit scope per CSV. Real sites,
  overlapping periods, time-varying exposure, duplicate cross-batch uploads, stage/gate
  mapping and approved priors require private tenant-backed implementation.

## Independent observed lab results
Separate seeded synthetic benchmark (seed 731, 2026-11-01–30, 91 entries including
one invalid row). Verified 90 valid rows, one excluded personal-data header,
canonical tensor shape 3×30×8; source assertions from generated fixtures only.

| Canonical O*NET ID | True simulated λ | Posterior λ/day | 95% credible interval | Minutes/timed unit | Posterior success | Dispersion |
|---|---:|---:|---|---:|---:|---:|
| 37-2012.00#9561 | 18 | 19.106 | 17.579–20.696 | 31.0 | 0.962 | 1.111 |
| 43-4081.00#2610 | 12 | 12.152 | 10.941–13.427 | 9.5 | 0.976 | 0.935 |
| 43-4081.00#2620 | 6 | 6.060 | 5.213–6.968 | 5.5 | 0.788 | 0.761 |

All three generating rates within intervals in this seed; not a coverage study,
not actual Hotel Buffalo data and not a reproduction of Claude's unavailable raw
test CSV. Unit tests exercise missing vs observed-zero, zero-count quantile,
known denominators, duplicate aliases, invalid status/quantity/date, privacy,
failed approval and hash tamper. 52 local regression cases passed. Browser test
extended to cover forms on desktop/mobile; local Chromium executable unavailable,
GitHub CI required before release.

## Pilot release conditions (not implemented in this lab)
- Private authenticated tenant backend (Supabase or Base44 chosen by owner); actual
  operator/reviewer identity and independent authorization; controlled encrypted
  staging, retention/deletion and data access rules approved by organizational
  privacy and security owners; no unsupported compliance representation.
- XLSX single-sheet ingestion: CSV only implemented in this browser prototype;
  export spreadsheet to CSV before use, or validate a pinned workbook parser with
  limits against malformed files, malicious formulas and privacy requirements.
- Separate validated mapping of canonical occupational ID → organization task ID →
  gate, site, unit, exposure, rule edition, evidence source, and approved baseline version.
  Prevent duplicate/overlap across uploads transactionally. Store immutable approved
  summary and masked tensor; publish versioned calibration candidate after domain review.
- Compare new calibration against prior valid baseline at Step 12/16/36 and challenge
  coverage, measurement, assumptions and negative gain. No automatic advancement of
  real operational checkpoints. Evaluate holdouts and compare reference search versus
  Guide; no exact-Q label inferred from an aggregate or accepted outcome.
- Recalibrated values are parameters proposed for planning/measurement. Validate
  site-specific rates and dependency/resource constraints before incorporating into
  a Guide or ledger model. US ratings do not become Ugandan observed estimates.
