# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.

## Worksurface team database

The GitHub Pages site can share tasks, the ledger, the catalogue and evidence with an organization through this Supabase project (`yhkaoxywudphtrxddnsr`). The Claude artifact keeps its own built-in database and never loads the Supabase files.

- `migrations/…_connection_check.sql`: a temporary `todos` table with one public row, read by the site's Team panel to prove the connection.
- `migrations/…_team_database.sql`: organizations, members (owner, editor, viewer) and shared documents, with row-level security:
  - members read everything in their organization; outsiders and signed-out visitors read nothing;
  - editors write tasks, ledger entries, catalogue items and evidence; only the owner writes rates and settings (`config`), WVU and verification records;
  - ledger entries are append-only; every change is stamped with its writer and time by the database;
  - the owner adds members by the email they signed up with (`ws_set_member`) and removes them (`ws_remove_member`).
- `config.jsonc`: email sign-in with confirmation, 12-character minimum passwords, the Pages address as the sign-in redirect.
- Browser side: `../supabase-config.js` (public URL and publishable key), `../vendor/supabase-js-2.121.0.umd.js` (pinned official library), `../supabase-team.js` (adapter and Team panel).

### Apply to the hosted project
Preview, then push, only after the owner agrees:
```sh
npx supabase link --project-ref yhkaoxywudphtrxddnsr
npx supabase db push --dry-run
npx supabase db push --yes
npx supabase config push --yes
```
Supabase's built-in email sender allows only a few emails an hour. Set up custom SMTP before inviting many members.

### Test locally (no Supabase account needed)
On a scratch Postgres 15+ database, as a superuser:
```sh
export PSQL="psql -h HOST -p PORT -U postgres"
$PSQL -f supabase/tests/auth-shim.sql
for f in supabase/migrations/*.sql; do $PSQL -f "$f"; done
bash supabase/tests/access-rules.sh            # 32 checks of the access rules; run on an empty database
```
For the browser test, empty the tables again, insert the three users the test signs in as (`owner@ex.ug`, `editor@ex.ug`, `viewer@ex.ug`, ids `1111…`, `2222…`, `3333…`) into `auth.users`, run PostgREST on port 3300 with `jwt-secret` matching `JWT_SECRET`, serve the repository on port 8768, then `node supabase/tests/team-e2e.cjs` (22 checks: owner, editor at 400px, viewer, sign-out, wrong password).
