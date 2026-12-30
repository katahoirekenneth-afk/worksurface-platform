# Plan: hosting Qwen for the whole team (file analysis, summaries and history)

30/12/2026 · Status: **plan, with the team server built and tested but not deployed.** Nothing here has reached the live Supabase project or any server.

## Why a server

The website (GitHub Pages) only serves fixed pages, and the public Streamlit server is small and has no GPU, so neither can run Qwen. Today each person runs the File Analyzer on their own computer (`analyzer/worksurface_analyzer.py`). That keeps files private but nothing is shared. The team server (`analyzer/team_server.py`) lets every signed-in member of an organization use one Qwen installation and one shared history.

| Option | Where Qwen runs | Files go to | Use it for |
|---|---|---|---|
| Own computer (now) | Ollama on each laptop | Nowhere | Private folders, trials |
| **REI team server (this plan)** | Ollama on one machine REI controls | That machine | Shared project work and history |
| In the browser | A small model downloaded into the tab | Nowhere | Not planned: large download, needs a strong graphics chip |
| Paid Qwen API | The provider's servers | The provider | Not planned: client and guest files would leave REI |

## The plan, in the Worksurface format

**Goal.** Every signed-in member can add a file to a project or task. Qwen summarises it and pulls out quoted facts. A reviewer confirms the file before its facts are offered or count as evidence. Everything stays on a machine REI controls.

**Inputs.** Files uploaded from portal page 11, the app's Library view or Studio page 11; projects and tasks; organization memberships and roles from Supabase (`rei_integration_members`, read through `rei_studio_my_orgs()`).

**Steps.**

1. **Choose the machine** (owner). An office desktop or a rented cloud machine, Linux, with a 12–16 GB graphics card for `qwen3.5:4b` or `9b`; 8 GB of memory runs `qwen3.5:2b` slowly on processor alone. Keep it in Uganda or with a provider you approve, because guest and client files are personal data under the Data Protection and Privacy Act 2019.
2. **Install** Ollama, `ollama pull qwen3.5:4b` and `ollama pull nomic-embed-text`, Python 3.9 or newer, and copy `analyzer/`.
3. **HTTPS in front.** The team server listens on 127.0.0.1 only. A web server such as Caddy gives it an `https://` address and certificate:
   ```
   files.example-rei-domain.ug {
       reverse_proxy 127.0.0.1:8766
       request_body { max_size 26MB }
   }
   ```
4. **Start the team server** with only public settings (no secret key is needed or accepted):
   ```
   WS_SUPABASE_URL=https://<your-project>.supabase.co \
   WS_SUPABASE_KEY=<publishable key from the dashboard> \
   WS_TEAM_HOME=/srv/worksurface WS_TEAM_ORIGIN=https://katahoirekenneth-afk.github.io \
   python3 analyzer/team_server.py
   ```
   It refuses a secret key. Run it as its own user with a service manager (systemd) so it restarts by itself.
5. **Supabase** (needs the owner's OK before anything is pushed): the membership tables and `rei_studio_my_orgs()` from `integration/supabase/001_evidence_integration.sql` and `streamlit_app/supabase/002_studio_access.sql` must exist in the live project, with REI's two organizations and each member's role.
6. **Connect the pages.** Add sign-in to the File guide panel and send `X-Org` with each call (next build step, below). The local mode stays for private folders.
7. **Pilot** with one hotel team and one engineering project for two weeks: 20–30 real files each, then review summary quality, waiting times and every limit.

**People needed.** The owner (approves the machine, the Supabase changes and the pilot); one person at REI who runs the machine (updates, backups, disk space); a reviewer in each department who confirms files.

**Checks.**
- One organization cannot read another's files, facts, projects or history (tested: `analyzer/test_team_server.py`).
- Roles: every member reads; admin, operator and reviewer add files; admin and operator add projects; admin and reviewer confirm or reject. Operators cannot confirm their own uploads.
- Passwords, keys, tokens and national ID numbers are hidden from the model and never stored; such files wait for a reviewer.
- Every upload, project and decision is recorded with the member's id in that organization's own history.
- Nightly backup of `/srv/worksurface`, kept encrypted, and a tested restore.
- Agree how long files and summaries are kept and who may delete them; write it into the SOP (page 06).

**Output.** Confirmed summaries and quoted facts linked to projects and tasks, form suggestions that show their source, and a per-organization history that later feeds the historical record (page 12).

## What the team server does (built 30/12/2026)

`analyzer/team_server.py`, standard library only, reusing the File Analyzer's own analysis.

| Part | How |
|---|---|
| Sign-in | Each request carries the member's own Supabase access token. The server asks Supabase who it is (`/auth/v1/user`) and which organizations they belong to (`rei_studio_my_orgs`). Answers are kept for 60 seconds. |
| Organization | Chosen with the `X-Org` header, and accepted only if the member belongs to it. Organization ids must be plain letters, digits, `-` or `_`. |
| Separation | Each organization has its own folder and database under `WS_TEAM_HOME/orgs/<org>/`. File paths on the server are never sent to the browser. |
| Analysis | Uploads go to the organization's inbox and are analysed one at a time, in arrival order. A file in the queue when the server restarts is picked up again. |
| Limits | 25 MB a file; 2,000 MB of uploads per organization (`WS_TEAM_MAX_MB`). |
| API | The same calls as the local File guide (`/status`, `/projects`, `/orbit`, `/suggest`, `/upload`) plus `/me`; all need the `X-Org` header except `/me`. |

Tests: `python3 analyzer/test_team_server.py` (stand-ins for Supabase and Ollama), run in CI on Python 3.12 and 3.9.

## Next build steps

1. **Sign-in in the File guide panel**: a "REI team server" mode that signs in with Supabase and picks the organization. Studio page 11 can use the sign-in it already has (`streamlit_app/private_access.py`).
2. **Historical database in Supabase**: copy confirmed facts and summaries (not files) into append-only tables with row-level security, so page 12 can search old and new records together. A migration file will be drafted and shown to the owner before any push.
3. **Co-series operators** (`docs/CO_SERIES_OPERATORS_SDD.md`): its `operator_measurements` table belongs in the same history.

## Questions for the owner

1. Office machine or rented cloud machine, and in which country?
2. Which address should the team server have (for example a subdomain of an REI domain)?
3. Who at REI runs the machine?
4. How long should files and summaries be kept?
5. The co-series SDD says coσ is "added to file upload worksurface analyzer for consistency test". Which measurements in an uploaded file should coσ use: for example a CSV column of task times, with the allowed limits (USL and LSL) entered by a reviewer?
