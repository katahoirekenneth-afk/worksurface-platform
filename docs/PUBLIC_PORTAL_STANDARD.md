# Worksurface public portal — brand and experience contract
**Original v2.1 public guide extension · 23/12/2026 · Rapid Engineering Institute**

**Successor, 24/12/2026:** The owner adopted [REI-WS-DNS v1.0](WORKSURFACE_DOCUMENT_NAVIGATION_STANDARD.md) as the controlling page numbering, navigation and change-control standard. The brand, accessibility and theme requirements below remain in force; earlier route counts and navigation descriptions are historical.

## Audience and scope
The public guide explains existing functionality and the proposed pilot architecture; it does not expose organization files, authenticate users, activate Claude's unintegrated calculators, provision Supabase or authorize work. The existing browser-local application stays at root `index.html` and retains all 16 tabs and its original storage keys. Only a two-link navigation row and a strictly allowlisted navigation-only query parameter were added there.

## One brand, one experience
- Shared identity: Worksurface / Rapid Engineering Institute, restrained circular H mark, system sans-serif type, clear hierarchy, stable primary navigation: Home, Introduction, Master index, Pilots, Open demo.
- Existing GUX preference key `worksurface-gux-theme-v1` and `v2/web/theme.js`. System follows the device; Enterprise Light uses grey/white/orange, Deep Twilight uses #05070C, slate surfaces and cyan #00D1FF. Amber = caution/provisional, emerald = verified/available as explicitly labeled, slate = secondary/unavailable. Color is not the sole indicator. No new theme storage.
- Layout: identity/header and theme; breadcrumb; desktop module directory or mobile disclosure; central H focus; feature breakdown; recommended workflow; implementation/evidence boundary; related pages; previous/next/return to Alpha. Use `portal/portal.css` and manifest generator on new public pages. No additional third-party frontend dependencies or web fonts.
- Home Octohead has eight named 45° phase positions, Alpha/Frame and Omega/Prepare. It explains the framework without acting as a progress control. Navigation, work states, gates, recurrence and research ladder are distinct. Public guide H is the current learning/feature focus, not a real task.
- Keyboard-visible focus, skip link, labeled controls, 44px minimum targets, mobile reading order, no mandatory animation, reduced motion, real links and readable pages without JavaScript. Search is enhancement only; no hidden data or permission reliance.
- Shared status language: Available demo, Guide, Demo + prototype, Design in review, Draft mode, Research · provisional, Proposed pilots. Never call a planned capability deployed or verified. Real field ergonomics and accessibility require pilot tests; no WCAG certification claim.

## Routes and maintenance
`welcome/index.html` is the opening page; `guide/index.html` is the master index; 14 individual guides are named in `portal/modules.json`. All URLs are project-relative, so they work on GitHub Pages under the repository path. All demo links use known existing tabs; invalid view parameters are ignored. A theme change is presentation-only. No change to task IDs, events, approvals, math engines or local-storage work schema.
Edit the manifest and shared generator/CSS instead of hand-editing generated pages:
```sh
node scripts/build-portal.cjs
node scripts/build-portal.cjs --check
node --test tests/*.test.cjs
# after installing Playwright and Chromium as in CI:
node tests/browser-portal.cjs
```
The browser test serves the real project at a subpath, checks 16 routes in dark/light at desktop/mobile widths, search, related navigation, theme persistence, legacy demo links and static no-JavaScript fallback. Public pages are generated and committed so Pages requires no build step. No deploy to main from this review branch. The Claude artifact has not been updated; synchronize separately if approved.

## Rollout and regression
Authoritative repo predecessor remains main at review creation. This is an additive branch/PR, not an official release. Review the opening page, index and representative guides, confirm existing browser regression including real-record tests, verify all generated files and review statuses. Merge only after owner review and passing CI; GitHub Pages then serves the new paths. Production enterprise authentication and shared Supabase foundation are a separate milestone. No employee ranking or certification.
