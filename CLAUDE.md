# Working on this repository

This repository mirrors the Claude artifact "Worksurface platform":
- slug: 6f825cf6-2dc7-434e-827e-6c249301bac6
- URL: https://claude.ai/artifact/Eme451mysgZTLaCkMigcGD

## Rule: every artifact update is committed here
After each update to the artifact (publish_files or publish_version), commit the same files to `main` and push:
1. Edit `index.html` (and `ladder-core.js` if needed) in this folder. These files are the source of truth.
2. Test with Playwright at 1280px and 400px. Check for no page errors and no horizontal overflow.
3. Update the artifact from these files.
4. Add a version note to `docs/BASE44_v2_additions.md`.
5. Commit on `main`. Put the artifact version id in the commit message, then push: `git push -u origin main`, retrying network errors with backoff.

The artifact and `main` should always hold the same `index.html` and `ladder-core.js`.

## Conventions
- Organization: Rapid Engineering Institute (REI), Kampala, Uganda. Money in UGX, dates as DD/MM/YYYY.
- `parts/` holds earlier blocks that were spliced into `index.html`. Do not treat them as current.
- When talking to the user, say the artifact was "updated", not "published".
