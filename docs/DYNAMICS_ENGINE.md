# Worksurface process dynamics v1 (proposed platform v25)

## Scope and integration

The Dynamics tab adds process observations, process/outcome gauges, the empirical stage network, a flow heatmap and three candidate tensors. It uses the existing selected task, stage order, process level, output unit and published Möbius ledger parameters. It does not modify the 105-step ladder, task counts, rates, WVU evidence, mint or chain sealing; the integrity repair remains the baseline.

The full v1.1 REI ledger guide is not in this repository. The integration review supplies the closure identities, example bands, and names of the missing gauges/network/tensors, but not the complete equations. The observed flow and L/G/B definitions here are **ASSISTANT PROPOSAL**, not a reproduction or validation of the guide's network example (ρ = 0.2774, flows 102.18 / 47.21 / 21.81). Replace/version these definitions once the complete authoritative guide is provided. No invented guide coefficients.

## Data contract and workflow

1. Select the task and source (reported, unverified / simulation). Sample tasks only accept simulations. A reference is mandatory for reported events; a reference is not verification.
2. Record one occurrence of work, rework, hand-off or delay, with Kampala date and stage. Duration is optional, in minutes, from 0 to 1440. A hand-off has distinct origin/destination; other kinds use a diagonal cell. Output records represent disjoint quantities (whole nonnegative counts in the task's output unit). Do not enter a cumulative total twice.
3. When all events and output for that task/unit/day/source have been accounted for, append a coverage marker. This explicitly states that event and output coverage is complete; no later events can be appended to that covered cohort. A marked day with no process/output records is an attested zero, not an inferred zero. Unknown days remain missing. Corrections to a covered day require a future versioned correction workflow (do not silently rewrite stored records).
4. Choose the observation window and enter an independently planned positive K for all **covered** days within the window. A changed task, source or date filter invalidates K. Compare the plan and observations. Only enable comparable exposure if the daily observation windows have genuinely comparable duration/opportunity.
5. Explore either the focus task or all locally recorded tasks in the current registration epoch; gauges always remain task/unit/source scoped. Export JSON to preserve the underlying events, filter, gauge event IDs, gauge assumptions and tensor/network outputs.

Existing timer/regression task counts remain visible as a separate reference in Dynamics, not copied into the new event register; the historic series can be undated, cumulative, sample-derived, locally dated, or have gaps. Automatic conversion would risk double counting or invented exposure. Record only the actual disjoint output count with its source. The current register is not synchronized with the team database, nor an official registry/evidence source. Browser storage (key `ws-dynamics-v1`) is local and editable by the browser owner; exports are not cryptographic proof. A registration timestamp namespaces records, so a new registration epoch will not expose old organization's records. Export before changing registration/clearing browser data. No automatic deletion, no capped-log truncation: validation, capacity and storage failures reject new writes. Web Locks serialize same-origin local appends; unsupported browsers fail closed. Scope-filtered exports may contain user-entered references and notes; share only with appropriate parties.

Schema: `{version:1,id,orgId,taskId,taskName,unit,day,recordedAt,kind,source,from,to,minutes,quantity,reference,note}`. Stage indices are zero-based in data, displayed 1–7. Coverage key is (orgId,taskId,unit,source,day). IDs must be unique. No private account information or automatic upload; event references may identify evidence but are not fetched or verified. Data are not trusted simply because a file parses.

## Gauge definitions

**USER FRAMEWORK**: csch/sech closure, task process levels (routine |z| limit 2, dispersion 1.5; new |z| limit 2.5, dispersion 2.5). **STANDARD / assistant interpretation**: Poisson standardized residuals and descriptive Pearson dispersion defined below.

For covered days in one task/unit/source, P = count of process event occurrences (work/rework/delay/handoff), O = sum of separately recorded output quantities. Coverage markers contribute neither. Given independent planned K and the active positive-real ledger (z0, β, N):

- E(P) = K Σ ξ_n; E(O) = K Σ η_n.
- zP = (P − E(P))/sqrt(E(P)); zO = (O − E(O))/sqrt(E(O)).
- R_obs = O/P only when P > 0; R_expected = E(O)/E(P). Conversion below expected uses a relative/absolute tolerance of 1e−9 times max(1, |observed|, |expected|), not raw floating comparison.
- At K=100, default ledger gives E(P)=116.3933153 and E(O)=53.7862583. This is a guide reference expectation, not an observation.
- For each channel independently, with ≥3 covered days and an explicitly confirmed comparable-exposure assumption: mean m = sum(counts)/n; χ² = sum((x_d−m)²/m); df = n−1; dispersion = χ²/df. When m=0 or assumptions fail, return unavailable. If m<5 mark small mean. This is descriptive, no p-value or formal test of goodness of fit. Do not infer a Poisson model is empirically validated.
- Binary queries return yes/no/unavailable. z limits and dispersion limits use the existing process type. Conversion is direction-specific. Zero observations are different from unavailable observations; no divide-by-zero.

Missing K, no covered days, invalid ledger branch, or unknown duration do not yield fabricated data. No automatic switch to a negative binomial model: variance/exposure and a validated likelihood fit are needed first. The existing progress regression remains separate.

## Empirical stage network (ASSISTANT PROPOSAL)

F[i,j] = number of reported (or simulated, separately) hand-offs from stage i to j. For network scope, out[i]=Σ_j F[i,j], in[j]=Σ_i F[i,j], balance[i]=in[i]−out[i]. The total balance is zero (flow accounting), not evidence of completed work. Routing Q[i,j]=F[i,j]/out[i], undefined when out[i]=0. ρ_back=Σ_{j<i}F[i,j]/ΣF, undefined with no transfers. The heatmap shows F and observed row shares; these are actual registered event counts, **not** model forecasts or the guide's exact ρ. Stage order is the existing 7-stage Worksurface order, not a claim all work must progress monotonically.

## Tensor integration (ASSISTANT PROPOSAL)

Use a 7×7×5 tensor with origin, destination and event kind (work, rework, handoff, delay, output). Given the chosen scope:
- L[i,j,k] = count of events mapped to that cell (output events are occurrences, not quantities).
- G[i,j,k] = sum of known minutes / 60, in hours.
- B[i,j,k] = sum of known minutes / 60 for delay and rework kinds only.
- measured[i,j,k] = number of known duration values (including zero). Show no observation differently from measured zero; report duration coverage in each cell. Partial measurements are partial sums, not estimates of total effort. No sum across unlike units of output, no employee score.
- F[i,j] = L[i,j,handoff]. This cross-check and network balance are the proposed crossbeam between register, stage graph and tensors. Coverage records are not tensor events.

## Katahoire checkpoint and boundary

Existing Desk Surface shell and next-step card remain intact; the Dynamics focus task is H (orthocenter), and event register is the provenance basis. Step 4 observes; Step 12 holds/restructures when limits or evidence fail; Step 36 compares counts with the plan. Step 16 operational authorization and Step 105 cumulative theta–sigma/official certification are not implemented by this engine. Existing eight-sector hub/sphere is not redesigned. These are internal framework mappings, not statistical accreditation. Alpha = choose task/source; Omega = preserve/export the observation set and review the next cycle. Local drafts are not tamper-evident audit history.

## Validation and next work

Run `node --test tests/*.test.cjs`. The browser regression (`node tests/browser-smoke.cjs`, Playwright + Chromium installed) covers all tabs at 400 and 1280 px, record/close/compute, tensor selection, storage reload, source isolation and the earlier certification locks.

Remaining: authoritative guide conformance vectors for the network and tensors; cycle θ panel; negative binomial model selection, shared transactional per-event storage with access control and server timestamps, correction/reversal events, durable audit linkage, and safe synchronization. No official certificate issuance or authorization from analytical gauges.
