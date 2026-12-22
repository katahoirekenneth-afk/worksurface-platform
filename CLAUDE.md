# Working on this repository

This repository mirrors the Claude artifact "Worksurface platform":
- slug: 6f825cf6-2dc7-434e-827e-6c249301bac6
- URL: https://claude.ai/artifact/Eme451mysgZTLaCkMigcGD

## Rule: every artifact update is committed here
After each update to the artifact (publish_files or publish_version), commit the same files to `main` and push:
1. Edit `index.html` (and the scripts it loads, if needed) in this folder. These files are the source of truth.
2. Test with Playwright at 1280px and 400px. Check for no page errors and no horizontal overflow.
3. Update the artifact from these files.
4. Add a version note to `docs/BASE44_v2_additions.md`.
5. Commit on `main`. Put the artifact version id in the commit message, then push: `git push -u origin main`, retrying network errors with backoff.

The artifact and `main` should always hold the same copies of the files the page loads. Since v2.1 that is nine files:
`index.html`, `ladder-core.js`, `integrity-core.js`, `dynamics-core.js`, `gux-legacy.css`, `gux-legacy.js`, `v2/web/gux.css`, `v2/web/theme.js`, `v2/web/workfield.js`.
If a change on `main` adds a script or stylesheet to `index.html`, add that file to the artifact too.
Exception: `supabase-config.js`, `vendor/supabase-js-2.121.0.umd.js` and `supabase-team.js` load only on the GitHub Pages site (when `window.claude` is absent). They are not part of the artifact.

## Supabase
The Pages site's team database is Supabase project `yhkaoxywudphtrxddnsr`. Schema changes go in `supabase/migrations` (`npx supabase migration new <name>`). Explain each change in plain terms and get the owner's OK before `npx supabase db push` or `config push`. See `supabase/README.md`.

## Conventions
- Organization: Rapid Engineering Institute (REI), Kampala, Uganda. Money in UGX, dates as DD/MM/YYYY.
- `parts/` holds earlier blocks that were spliced into `index.html`. Do not treat them as current.
- When talking to the user, say the artifact was "updated", not "published".
