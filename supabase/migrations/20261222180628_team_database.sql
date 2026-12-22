-- Worksurface team database for the GitHub Pages site.
-- Mirrors the artifact's shared database: documents in named collections, readable by
-- every member of an organization, written according to the member's role.
--   owner  : everything, including rates and ledger settings (config), WVU and verification records
--   editor : tasks, ledger entries, catalogue items, evidence (backing)
--   viewer : read only
-- Ledger entries are append-only. Members are added by the owner after they create an account.

create table public.ws_orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 150),
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.ws_members (
  org_id uuid not null references public.ws_orgs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'editor', 'viewer')),
  display_name text not null default '' check (char_length(display_name) <= 120),
  added_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index ws_members_user on public.ws_members (user_id);

create table public.ws_docs (
  org_id uuid not null references public.ws_orgs (id) on delete cascade,
  collection text not null check (collection in ('tasks', 'ledger', 'cat', 'wvu', 'backing', 'verify', 'config')),
  doc_id text not null check (char_length(doc_id) between 1 and 200),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 262144),
  updated_by uuid not null default auth.uid() references auth.users (id),
  updated_at timestamptz not null default now(),
  primary key (org_id, collection, doc_id)
);

-- The caller's role in an organization, or null. Security definer so policies can read
-- ws_members without recursing into ws_members' own policy.
create function public.ws_role(o uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.role from public.ws_members m where m.org_id = o and m.user_id = (select auth.uid());
$$;

-- Who may write each collection.
create function public.ws_can_write(o uuid, coll text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when coll in ('config', 'wvu', 'verify') then public.ws_role(o) = 'owner'
    else public.ws_role(o) in ('owner', 'editor')
  end;
$$;

-- Stamp the writer and time on every change; nobody can forge them.
create function public.ws_docs_stamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_by := auth.uid();
  new.updated_at := now();
  if tg_op = 'UPDATE' and (new.org_id <> old.org_id or new.collection <> old.collection or new.doc_id <> old.doc_id) then
    raise exception 'Documents cannot be moved';
  end if;
  return new;
end;
$$;
create trigger ws_docs_stamp before insert or update on public.ws_docs
  for each row execute function public.ws_docs_stamp();

alter table public.ws_orgs enable row level security;
alter table public.ws_members enable row level security;
alter table public.ws_docs enable row level security;

create policy "Members read their organization" on public.ws_orgs
  for select to authenticated using (public.ws_role(id) is not null);

create policy "Members read their organization's roster" on public.ws_members
  for select to authenticated using (public.ws_role(org_id) is not null);

create policy "Members read shared documents" on public.ws_docs
  for select to authenticated using (public.ws_role(org_id) is not null);

create policy "Writers add documents" on public.ws_docs
  for insert to authenticated with check (public.ws_can_write(org_id, collection));

create policy "Writers change documents; ledger entries are append-only" on public.ws_docs
  for update to authenticated
  using (collection <> 'ledger' and public.ws_can_write(org_id, collection))
  with check (collection <> 'ledger' and public.ws_can_write(org_id, collection));

create policy "Writers remove documents; ledger entries are append-only" on public.ws_docs
  for delete to authenticated
  using (collection <> 'ledger' and public.ws_can_write(org_id, collection));

revoke all on public.ws_orgs, public.ws_members, public.ws_docs from anon, authenticated;
grant select on public.ws_orgs, public.ws_members to authenticated;
grant select, insert, update, delete on public.ws_docs to authenticated;

-- Create an organization; the caller becomes its owner. At most three per account.
create function public.ws_create_org(org_name text, my_name text default '')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  new_id uuid;
begin
  if me is null then raise exception 'Sign in first'; end if;
  if (select count(*) from public.ws_orgs where created_by = me) >= 3 then
    raise exception 'An account can create at most three organizations';
  end if;
  insert into public.ws_orgs (name, created_by) values (btrim(org_name), me) returning id into new_id;
  insert into public.ws_members (org_id, user_id, role, display_name) values (new_id, me, 'owner', left(btrim(coalesce(my_name, '')), 120));
  return new_id;
end;
$$;

-- Owner adds or changes a member by the email they signed up with.
create function public.ws_set_member(o uuid, member_email text, member_role text, member_name text default '')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid;
begin
  if public.ws_role(o) is distinct from 'owner' then raise exception 'Only the owner can manage members'; end if;
  if member_role not in ('editor', 'viewer') then raise exception 'Role must be editor or viewer'; end if;
  select u.id into uid from auth.users u where lower(u.email) = lower(btrim(member_email));
  if uid is null then raise exception 'No account uses that email yet. Ask them to create one on the site first.'; end if;
  if exists (select 1 from public.ws_members where org_id = o and user_id = uid and role = 'owner') then
    raise exception 'The owner''s role cannot be changed';
  end if;
  insert into public.ws_members (org_id, user_id, role, display_name)
    values (o, uid, member_role, left(btrim(coalesce(member_name, '')), 120))
    on conflict (org_id, user_id) do update set role = excluded.role,
      display_name = case when excluded.display_name = '' then public.ws_members.display_name else excluded.display_name end;
  return uid;
end;
$$;

-- Owner removes a member (not themselves).
create function public.ws_remove_member(o uuid, member uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.ws_role(o) is distinct from 'owner' then raise exception 'Only the owner can manage members'; end if;
  delete from public.ws_members where org_id = o and user_id = member and role <> 'owner';
end;
$$;

revoke execute on function public.ws_role(uuid), public.ws_can_write(uuid, text), public.ws_docs_stamp(),
  public.ws_create_org(text, text), public.ws_set_member(uuid, text, text, text), public.ws_remove_member(uuid, uuid)
  from public, anon;
grant execute on function public.ws_role(uuid), public.ws_can_write(uuid, text),
  public.ws_create_org(text, text), public.ws_set_member(uuid, text, text, text), public.ws_remove_member(uuid, uuid)
  to authenticated;
