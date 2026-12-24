-- Run in a fresh Supabase dev project first. This is additive and deliberately not a live deployment.
begin;
create table public.rei_integration_orgs (
  id text primary key check (id ~ '^[A-Za-z0-9_.:-]{1,100}$'),
  origin text not null default 'OBSERVED' check(origin in ('OBSERVED','SYNTHETIC')),
  seq integer not null default 0 check(seq>=0),
  head text not null default repeat('0',64) check(head ~ '^[0-9a-f]{64}$')
);
create table public.rei_integration_members (
  org_id text references public.rei_integration_orgs(id) on delete restrict,
  user_id uuid references auth.users(id) on delete restrict,
  role text not null check(role in ('admin','operator','reviewer','learner')),
  primary key(org_id,user_id)
);
create table public.rei_integration_events (
  org_id text not null references public.rei_integration_orgs(id) on delete restrict,
  seq integer not null check(seq>0),
  command_id text not null,
  hash text not null check(hash ~ '^[0-9a-f]{64}$'),
  event jsonb not null,
  primary key(org_id,seq),
  unique(org_id,command_id),
  unique(org_id,hash)
);
alter table public.rei_integration_orgs enable row level security;
alter table public.rei_integration_members enable row level security;
alter table public.rei_integration_events enable row level security;
-- Deny all direct client access; the server authenticates user and checks membership on every route.
revoke all on public.rei_integration_orgs,public.rei_integration_members,public.rei_integration_events from public,anon,authenticated,service_role;
grant select on public.rei_integration_orgs,public.rei_integration_members,public.rei_integration_events to service_role;

create function public.rei_append_evidence_event(p_org text,p_actor uuid,p_expected text,p_event jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.rei_integration_orgs%rowtype; actor_role text; prior public.rei_integration_events%rowtype;
begin
 select * into o from public.rei_integration_orgs where id=p_org for update;
 if not found then raise exception 'Unknown organization'; end if;
 select role into actor_role from public.rei_integration_members where org_id=p_org and user_id=p_actor for share;
 if not found then raise exception 'Membership required'; end if;
 if p_event is null or p_event->>'orgId' is distinct from p_org or p_event->>'origin' is distinct from o.origin or
    p_event#>>'{actor,id}' is distinct from p_actor::text or p_event#>>'{actor,role}' is distinct from actor_role then
   raise exception 'Trusted actor, tenant or origin mismatch';
 end if;
 select * into prior from public.rei_integration_events where org_id=p_org and command_id=p_event->>'commandId';
 if found then
   if prior.event is distinct from p_event then raise exception 'Idempotency conflict'; end if;
   return prior.event;
 end if;
 if p_expected is distinct from o.head or p_event->>'previousHash' is distinct from o.head or (p_event->>'seq')::integer is distinct from o.seq+1 then
   raise exception 'Stale head';
 end if;
 if coalesce(p_event->>'hash','') !~ '^[0-9a-f]{64}$' or coalesce(p_event->>'commandId','') !~ '^[A-Za-z0-9_.:-]{1,100}$' then
   raise exception 'Malformed event';
 end if;
 -- Application server verifies canonical SHA-256 and executes full domain validation before calling this function.
 insert into public.rei_integration_events(org_id,seq,command_id,hash,event)
 values(p_org,o.seq+1,p_event->>'commandId',p_event->>'hash',p_event);
 update public.rei_integration_orgs set seq=o.seq+1,head=p_event->>'hash' where id=p_org;
 return p_event;
end $$;
revoke all on function public.rei_append_evidence_event(text,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.rei_append_evidence_event(text,uuid,text,jsonb) to service_role;
-- Storage: server uploads immutable bytes and downloads to verify before accepting a submission; no public bucket.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('rei-evidence-private','rei-evidence-private',false,1048576,array['application/octet-stream'])
on conflict (id) do nothing;
do $$begin
 if exists(select 1 from storage.buckets where id='rei-evidence-private' and public) then raise exception 'Evidence bucket must be private';end if;
end$$;
commit;
