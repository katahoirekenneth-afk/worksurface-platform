# Worksurface integrity repair — Step 12 (Restructure)
Review baseline: main commit 4cca25179610dd89f2008272051106a4373cee33; application blob unchanged from 405c626. Date: 20 December 2026. This is a proposed GitHub change, not a deployed artifact or a new framework adoption.

## Findings and corrections

- **Closure:** the old rounded step estimate could reach 105 at 97%; marking Done with a zero count also gave 105. The shared completion helper requires stage 6, Done, positive finite target, finite completed quantity at least the target, and an explicitly empty prerequisites list. Incomplete tasks cannot occupy a band's ending step. The status action rejects incomplete closure.
- **Authorization:** the previous offline-or-editor permission failed open. Identity, editor permission and write permission must all be explicitly available for shared editor operations. Local mode retains estimate configuration and evidence preparation, not official verification. Legacy local verifications are not trusted as shared authority.
- **Atomicity (blocked, not implemented):** the repository is a static artifact with client-side get/set operations; no verified transactional server contract is present. The previous check-and-set mint could race. Official mint, void and seal writes have been removed; the form now generates a visibly uncertified draft, including unmet checks. Existing shared ledger parameters are locked to prevent reinterpretation of prior steps. No client flag or invented API is used to simulate an atomic service. This is deliberately a breaking safety change, not an operational substitute for official issuance.
- **Evidence:** verification v2 binds record identity, author, description, amounts, task, timestamp and evidence fields. Legacy v1 signatures are retained but fail the new readiness check; authorized editors must review and re-verify. The registry hashes the canonical evidence snapshot and verification signature without embedding their sensitive raw values in registry exports. Historic sealed legacy records remain unchanged; new digest-bearing records can be shown as amendments. Evidence used by existing live certificates cannot be edited/deleted via the UI.
- **Registry:** the cache key now includes the full canonical transaction, certificate, organization, settings and sealed block payloads, not just counts and timestamps. Builds are serialized and use captured inputs; invalid mathematical domains or unavailable crypto clear the cached registry. SHA-256 is required, with no FNV fallback. Existing sealed blocks are rehashed, original transaction identity is checked even for previously late records, running state is replayed, and the certificate chain/mint/void counts are checked. Historic FNV certificates cannot pass SHA-256 validation. Merkle inclusion does not prove authority.
- **Numerical safeguards:** the real positive ledger branch is limited to z0 and beta >= 1e-6, whole steps 1–2000, z0+N*beta <= 100 (zero steps allowed only for a partial sum). Unsupported inputs are unavailable rather than substituted with defaults. These bounds are conservative implementation choices, not alterations to the theoretical Möbius identity. The ladder rejects invalid sigma² or target and unsupported singular intermediate states. The default numeric reference is preserved.
- **Observation provenance:** the Sphere no longer synthesizes historical counts; older unlabelled log rows are retained but not used for observed forecasting. Sample fits remain exploratory and are excluded from operational fit-based tips and team fits. Missing daily periods are not interpreted as zero production.

## Preservation / migration

There is no migration that rewrites certificates, voids, or sealed blocks. Historical records may fail the stricter checks; they are not deleted or silently reissued. Keep a backup of the organization database before updating the artifact. Re-verify evidence using the new snapshot signature; if a previously issued certificate is questionable, preserve it for review and resolve through an authorized corrective event once the service exists.

The artifact publication process must include the new integrity-core.js alongside index.html and ladder-core.js. Do not deploy only index.html. GitHub Pages uses the static files. An artifact deployment is a separate action; this PR does not publish or change live data.

## Validation

Run:

    node --test tests/integrity.test.cjs

The Node tests exercise the pure integrity module and the actual source functions from index.html via a controlled VM. 15/15 passed locally; the default ledger remains Σξ=1.163933153346 and Ση=0.537862582758; the ladder endpoint remains 0.5279.

Browser smoke (requires Playwright and Chromium):

    npm install --no-save --package-lock=false playwright@1.62.1
    npx playwright install chromium
    node tests/browser-smoke.cjs

The local executor lacks a Chromium binary. The optional 1280px/400px test covers all fourteen tabs, the draft path, absence of minted records, the seal lock and invalid input handling; it awaits a browser-enabled environment or CI. No live Claude permission policy, concurrent database transactions, or backend rules have been verified. The underlying existing client-side snapshot synchronization and 400-row log are not a durable transactional event store.

## Required trusted backend before unlocking issuance

This PR intentionally has no certification-enable switch. Implement and test a server-side service, not another client check, with all of the following:

1. Authenticate actor and organization and enforce tenant isolation and explicit issuer/verifier permissions (deny all direct certificate/void/seal writes to client roles).
2. In one serializable transaction read authoritative task state, the exact versioned evidence and verification, rates, reserve balances, existing active evidence/task claims, and chain tip. Validate completion, real evidence, finite amounts/units, approval and authorization; compute all values server-side.
3. Enforce unique task/evidence live issuance, unique serial, and idempotency key using durable constraints; assign the next serial, hash a versioned complete payload, append audit and certificate, update the tip and reserves atomically. Never accept client-computed authority, signatures or amounts.
4. Void and seal by append-only corrective events, compare-and-swap the tip, audit the human decision, and enforce immutable history in storage. Independently anchor seal hashes if stronger tamper evidence is required.
5. Record versioned mathematical settings with each STEP event; new settings apply prospectively. Revisions and failures must not reinterpret historic work.
6. Test two simultaneous mints, retries, authorization revocation, evidence edits, stale clients, failed transactions, duplicate evidence, cross-tenant access and migration of historic seals against a real database. A verified service integration is required to unlock certification.

## Provenance and framework checkpoint

- STANDARD: SHA-256; canonical encoding contract; transaction atomicity; hyperbolic identities on their admissible domain.
- USER FRAMEWORK: 105-step development ladder, WVU interpretation and process/outcome ledger mapping.
- OBSERVED: original audit failures reproduced; default numeric identities preserved; regression tests pass.
- ASSISTANT PROPOSAL: implementation bounds, explicit draft-only safety mode, and future atomic service contract.
- Step 12 RESTRUCTURE: code and validation corrections prepared. Step 16 transition remains pending browser tests and implementation/validation of the trusted service. Step 105 is not official certification merely because numerical progress is complete.
