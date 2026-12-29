# Worksurface Studio · Streamlit

Live public demo: https://worksurface-platform.streamlit.app/ (tracks `main`, entry point `streamlit_app/app.py`). A review branch is not deployed automatically.

## Numbered Studio

The Streamlit sidebar and ranked master index use the canonical REI-WS-DNS 1.0 page register (01–20) and the original shared ranking engine. Other registered pages link to the web portal. The dark theme, mission H, Alpha/Omega and checkpoints are descriptive, not state transitions.

Page 11 (Tools, files & evidence) connects to the File guide (`analyzer/`) when Studio runs on the same computer: it calls `127.0.0.1` from Python and refuses any other host. On the public site it explains this instead, because Streamlit's server holds none of your files.

| Page | Studio function |
|---|---|
| 02 | Ranked master index, direct navigation and web links |
| 07 | PERT expected effort, precedence Gantt, resource overlap warnings |
| 08 | Peak staffing scenario, hours and capacity gap |
| 09 | Cycle priority, blocked items and cumulative five-day queue |
| 12 | Synthetic CSV map → review → approved tensor → local calibration |
| 13 | 11D diagnostic by task, project, team, department, organization or objective; shared reviewed tensor if available |
| 15 | Job score, shadow payroll, work pricing |
| 16 | Guarded Guide planner and what-if |
| 17 | Runtime fingerprint and benchmark, prior training audit diagnostics |
| 18 | Private pilot readiness and access status |

All calculations call existing JavaScript (including `portal/pilot-core.mjs`, `integration/logforms.mjs`, `v2/web/workfield.js` and `calc-core.js`); no operational work, payroll, certification or model weights are changed. Synthetic hotel/engineering scenario names are not claims about either organization. Public intake uses only generated CSV; private synthetic file intake supports UTF-8 CSV, not XLSX (convert first). Approve each group and confirm actual sample coverage; missing days remain null, not zero. Approved output has eight measures and explicit denominators. No real intake or online learning.

Job pay: gross compensation compared to hypothetical cash paid; points withheld for a shortfall even if simulated reconciliation is selected. Also require an explicit simulated reconciliation tied to the current inputs before displaying hypothetical points when no shortfall exists. No real payment, legal compliance, equity issuance or wage reconciliation indicated. Work pricing WVU units remain distinct from payroll WVU currency.

## Local / CI

```sh
pip install -r streamlit_app/requirements.txt
streamlit run streamlit_app/app.py
python -m unittest discover -s streamlit_app/tests -v
node --test tests/*.test.cjs
```

AppTest cases require Streamlit. CI imports Streamlit before running tests. Existing Streamlit deployment may use `.streamlit/config.toml` at the repository root. No secrets should be checked in.

## Separate private dev deployment — REQUIRED before real pilots

This implementation intentionally permits only synthetic evaluations, even in private mode. An authenticated workspace is **not** a confirmed production data boundary until tested in the actual project. Do not put real data in the current public app, synthetic uploads, payroll preview, or Guide forms.

1. Create a separate Supabase **dev** project. Apply `integration/supabase/001_evidence_integration.sql` then `streamlit_app/supabase/002_studio_access.sql` once. Do not rerun existing migrations blindly; inspect migration history first. The second migration is additive and grants authenticated users SELECT only on tenant-filtered workspace metadata; existing evidence tables retain their server-only grants. Authenticated users cannot modify membership, workspaces or evidence.
2. In Supabase Auth, disable public registration, invite two test users (one for each organization), and use their actual Auth user IDs to provision memberships. As the database owner in dev only, insert distinct synthetic organizations in `rei_integration_orgs`, membership rows in `rei_integration_members`, and matching rows in `rei_studio_workspace`. Example (use real test UUIDs, not these placeholders):

```sql
insert into public.rei_integration_orgs(id, origin)
values ('hotel-buffalo-dev','SYNTHETIC'), ('multikonsults-dev','SYNTHETIC');
insert into public.rei_studio_workspace(org_id,display_name)
values ('hotel-buffalo-dev','Hotel Buffalo — synthetic dev'),
       ('multikonsults-dev','Multikonsults — synthetic dev');
-- Insert memberships with actual invited Auth UUIDs, roles admin/operator/reviewer/learner.
```

3. Run isolation tests against that **disposable** dev project: `psql "$DEV_DATABASE_URL" -v user_a=<test UUID A> -v user_b=<test UUID B> -f streamlit_app/supabase/test_studio_access.sql`. Do not share credentials in chat or commit them. Confirm anonymous denial, each tenant sees its own workspace, cross-tenant filters deny, revoked membership denies, and no authenticated writes.
4. Launch a **separate private Streamlit deployment**, with access restricted at the hosting layer as well. In its protected Streamlit secrets (or local ignored `.streamlit/secrets.toml`), configure:
```toml
[rei_private]
enabled = true
url = "https://YOURPROJECT.supabase.co"
publishable_key = "YOUR_PUBLISHABLE_KEY"
```
Use the publishable key (legacy anon key also accepted), **never** a service-role/secret key. Set `REI_PRIVATE_MODE=true` in the deployment environment if supported, to ensure missing secrets lock the deployment. With no section and no environment flag, the application serves only public synthetic examples. An incomplete or disabled configured private mode locks access.
5. Test both invited accounts and an uninvited account, repeated requests, expiry, revocation, organization switch, sign-out, direct API RLS access, browser/mobile access and private host sharing settings. Session access token is held only in server-side session memory, with no refresh, no shared private cache; verified user and memberships checked before every render and scoped workspace read. Signing out drops local session, not an immediate global revocation of already-issued access tokens. Switching org clears session widget/draft state. Credentials are never logged intentionally. No real business data is stored; custom synthetic CSV may transiently reside in the Streamlit runtime. Review hosting retention and logs.
6. Before enabling real records in a separate reviewed release: approve Uganda-specific data processing/retention and privacy controls, organization membership and role policy, protected upload processing, real evidence write transactions via the existing authenticated service, access audit and backup/restore; independently test cross-tenant reads **and writes**, mobile/browser regression and sign-offs. No switch in this release enables real intake.

Internal authorization remains advisory only: Steps 12/16/36 cannot be advanced by previews, Step 105 certification cannot be minted, Guide diagnostic output never becomes a training label.

## Deploy the public demo

Repository owner can sign in to Streamlit Community Cloud (https://share.streamlit.io), deploy from `main`, main file `streamlit_app/app.py`, Python 3.12. Test a review branch separately and merge only after CI and review. Public demo must have no private secrets and no real records.
