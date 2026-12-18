# Review: REI Möbius csch/sech Ledger guide v1.1 integration

Reviewed 18/12/2026 against artifact version 1797620877-2065. The guide paste was cut off in section 10.6 (`assess()`), so that section was reviewed only as far as it went.

## Integrated correctly

- Sections 2.1–2.3: the csch/sech terms, the telescoping closed forms (Σξ = coth z₀ − coth z_N, Ση = tanh z_N − tanh z₀) and the conversion ratio R = Ση ÷ Σξ.
- Sections 2.6 and 2.7: the Möbius step map and the contraction e^(−2β) per step.
- Section 6: back-solving K from a target.
- Section 9: task typing (routine or new, and skill level), through `procLevel`.
- Sections 10.2–10.5: ledger, closure and validation helpers.
- Section 8: 8 of the 11 checks are implemented and pass live in Standards (Σξ = 1.163933153346, Ση = 0.537862582758, R = 0.462108, e^(−2β) = 0.904837, Möbius step 1.997921, cycle sign −1 at 105 and +1 at 210, Chernoff bound 0.0039).
- E bands (116.4 ± 21.1 process, 53.8 ± 14.4 outcome at K = 100) are shown as readouts.

Independent checks of the guide's own numbers: network example ρ = 0.2774 and flows 102.18 / 47.21 / 21.81 are correct; E bands 21.15 and 14.37 are correct.

## Problems found

| # | Severity | Problem | Fix |
|---|---|---|---|
| 1 | High | The ledger-expected output uses the real-β outcome share, which is front-loaded: with the defaults it reaches 32% by step 5 and 99.3% by step 52. Almost every task looks "behind" early and "ahead" late. | Shape the expectation by process level. Routine (flat) tasks expect n/N. New (sech) tasks expect a centred sech bell, cumulative (tanh z_n − tanh z₀) ÷ (tanh z_N − tanh z₀) with z₀ = −3, β = 6/N. Keep the guide's Σξ/Ση readouts. |
| 2 | High | Registry hashes depend on the Standards inputs, which live only in each member's browser. Two members with different inputs get different chains. | Shared, editor-only `config/ledger` settings. Standards inputs stay for exploring; editors publish them. |
| 3 | Medium | The chain is rebuilt every time from the activity log, which is capped at 400 entries, so old STEP entries can drop out and history can be rewritten. Not truly append-only. | Editors seal closed days into editor-only `config/chain`. Members verify the sealed blocks and derive only the days after them, carrying each task's last step from the sealed entries. |
| 4 | Low | Block days are cut at UTC midnight, which is 03:00 in Kampala. | Day keys at UTC+3. |
| 5 | Low | The band caption says the real-β ledger "closes with sign −1 at 105". The sign −1 half-twist is the rotation case β = iθ (θ = π/105), not the real-β ledger. | Reword the caption and the org note. |
| 6 | Note | `procLevel().zLim` is unused. It belongs to the unbuilt gauges. | Use it when the gauges are built. |

## Not integrated yet

- Gauges (zP, zO, dispersion, χ², binary queries). There are no process-event counts to feed them yet.
- The stage network ρ and flows. The current link values (Lmn) are correlations, not the guide's network.
- The heatmap.
- A cycle panel with a θ input.
- The negative binomial switch.
- The tensors L, G, B.
- σ_r / σ_g (not needed for the platform).

## Nits in the guide itself

- `gauges()` divides by OP with no zero guard.
- The `conversionBelowExpected` comparison needs a tolerance.

## Suggested order

1, then 2 and 3, then the gauges, then the network.

## Status

Fixes 1–5 are implemented in the update after artifact version 1797620877-2065 (see docs/BASE44_v2_additions.md, v21).
