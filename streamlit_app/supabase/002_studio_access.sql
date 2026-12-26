-- Apply AFTER integration/supabase/001_evidence_integration.sql in a DEV project.
-- No new rights to the evidence ledger. No operational writes or raw log storage.
begin;
create table public.rei_studio_workspace (
  org_id text primary key references public.rei_integration_orgs(id) on delete restrict,
  display_name text not null check (length(display_name) between 1 and 120),
  pilot_status text not null default 'SYNTHETIC_ONLY' check(pilot_status = 'SYNTHETIC_ONLY')
);
alter table public.rei_studio_workspace enable row level security;
revoke all on public.rei_studio_workspace from public, anon, authenticated, service_role;
grant select on public.rei_studio_workspace to authenticated;

-- Derive actor from verified JWT, never from request body or selected organization.
create function public.rei_studio_my_orgs()
returns table(org_id text, role text, origin text)
language sql stable security definer set search_path = '' as $$
  select m.org_id, m.role, o.origin
  from public.rei_integration_members m
  join public.rei_integration_orgs o on o.id=m.org_id
  where m.user_id = (select auth.uid())
$$;
revoke all on function public.rei_studio_my_orgs() from public, anon, authenticated, service_role;
grant execute on function public.rei_studio_my_orgs() to authenticated;

create policy studio_workspace_member_select on public.rei_studio_workspace
for select to authenticated
using (org_id in (select m.org_id from public.rei_studio_my_orgs() m));
commit;
