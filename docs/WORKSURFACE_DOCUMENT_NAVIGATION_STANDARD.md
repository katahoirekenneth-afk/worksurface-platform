# REI-WS-DNS — Worksurface Document and Navigation Standard
**Version 1.0 · Adopted 24/12/2026 · USER_FRAMEWORK**

**Owner:** Kenneth Musinguzi Katahoire / Rapid Engineering Institute (REI)
**Decision:** Owner adopted the numbered arrangement as the Worksurface document and
navigation standard. Applies to the public Worksurface portal and its named working
application entry points. It is an internal product/document control standard, not
external accreditation or a claim of production deployment.

## 1. Permanent register

| Page | Official document/capability | Canonical route |
|---:|---|---|
| 01 | Welcome and opening page | `welcome/index.html` |
| 02 | Master Index | `guide/index.html` |
| 03 | Introduction and architecture | `guide/intro/index.html` |
| 04 | Mission Control and integrated data flow | `guide/mission/index.html` |
| 05 | Organization, departments and teams | `guide/organization/index.html` |
| 06 | Standards of Operations and SOPs | `guide/standards/index.html` |
| 07 | Projects and task planning | `guide/projects/index.html` |
| 08 | People, capacity, tools and resources | `guide/people/index.html` |
| 09 | Cycles and priorities | `guide/cycles/index.html` |
| 10 | Stage → Studio → Theatre | `guide/operations/index.html` |
| 11 | Tools, files and evidence | `guide/library/index.html` |
| 12 | Evidence, data intake and neural learning | `integration/index.html` |
| 13 | Measurement and 11D radar | `guide/measurement/index.html` |
| 14 | Dynamics, regression and tensors | `guide/dynamics/index.html` |
| 15 | Work value, WVU and registry | `guide/value/index.html` |
| 16 | AI assistant and Guide engine | `guide/assistant/index.html` |
| 17 | Katahoire research laboratory | `guide/research/index.html` |
| 18 | Pilot programmes | `guide/pilot/index.html` |
| 19 | Help and user experience standards | `guide/help/index.html` |
| 20 | Working enterprise application | `index.html` |

The machine-readable authority is `portal/page-register.json`. Its immutable identity
tuple is page number, stable ID and canonical route. `portal/catalog.json` holds
editable content, search keywords, purpose, and input/output contracts. Guide
content is generated from the catalog and `portal/modules.json`. Cite a page as
**WS-04 · Mission Control**, for example. Page numbers are a minimum of two digits,
not mathematical step numbers, personnel ranks or order of authorization.

## 2. Navigation and search rules

- Default Master Index: increasing permanent page number, including all registered pages.
- Numeric search (e.g. 12, page 12) resolves the exact page within selected filters.
  Text search uses title, keywords and the page contract; the selected purpose
  filters or boosts relevant pages. Equal relevance uses permanent number as a tie-break.
- Always distinguish permanent **Page NN** from dynamic **Rank R**. Rankings do not
  alter page identity, task state, approvals, privileges, personnel rank or evidence.
- Use project-relative canonical links, previous/next and related capabilities,
  clear breadcrumb and a return to the Master Index. Links must work without JS;
  enhanced search and read-only session context require JS. Preserve keyboard,
  mobile, theme and accessibility behavior under the companion
  [brand and experience contract](PUBLIC_PORTAL_STANDARD.md).

## 3. Standard page contract

1. Identity: stable page number/title, capability, version/provenance and status.
2. Current mission H: scope, selected task when applicable, authoritative source
   identifier, and next valid action or missing evidence. No false current state.
3. Inputs: declared quantities/units, purpose, sources, prerequisites and responsibility.
4. Process: method/formula/version, constraints and link to the relevant working engine.
5. Outputs: results, units, uncertainty/coverage, evidence and next destination.
6. Standards: applicable rule version, authority, reviewer and evidence boundary.
7. Links: upstream input, downstream consumer, related capabilities and index.
8. Accessibility and privacy: same brand/theme; keep actual records private; separate
   synthetic, local draft, reviewed candidate and verified operational records.

Stage, Studio, Theatre describe environments; Input, Process, Output, Exchange describe
evidence gates. The document number is neither a gate nor a 105-step checkpoint.
Navigating never authorizes a task transition, certification or employment decision.

## 4. Change control (append-only)

- New standalone page: obtain owner approval, allocate the next unused number
  (21 onward), add a matching identity in the register/catalog, add declared links,
  operations contract, and route. Sections inside a page may be cited by its number
  and a stable heading/anchor rather than creating an unnecessary new page.
- Title, content and relevance metadata may evolve; do not reassign number, ID,
  or canonical route. A retired page keeps its registered number and visible
  retired/redirect explanation at the canonical URL. Additional aliases may point
  to it, but the canonical register entry stays intact. No silent reuse or deletion.
- Maintain the standard and integration document and regenerate pages. Test exact
  lookup, link resolution, accessibility, cross-page identity, and preservation
  of the previous valid state. Review CI before merging working application changes.
- The build validates register/catalog correspondence and initial 01–20 assignments.
  Integrity CI compares the proposed register against the prior Git base and rejects
  removing, reordering, renumbering, reassigning or changing existing routes. Changes to
  the standards guard itself require review; this is not cryptographic immutability.

## 5. Provenance and rollout
Owner adoption is a USER_FRAMEWORK decision dated 24/12/2026. The identifier
REI-WS-DNS, document citation format and change-control mechanics are ASSISTANT
IMPLEMENTATION of that decision, subject to owner correction. Prior valid main:
56b3c39a534b7ae1ff411f8dac935304fe64602e. Integration proposal:
PR #9, f280c0111cfa99c12c902d123303d93957db788d. All three GitHub workflows
passed that proposal; 46 local regression tests pass with the identity guard.
The latest revision must pass CI before release. Adoption does not authorize
live Supabase migration, real operational data entry, neural retraining, or any
certificate. See [integration design](PORTAL_INTEGRATION_V02.md).
