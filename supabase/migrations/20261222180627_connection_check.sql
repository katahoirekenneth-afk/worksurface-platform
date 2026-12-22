-- Connection check: one public, read-only row that the live site reads to prove it can reach the project.
-- Temporary. Drop it with a later migration once the team database is confirmed working.
create table public.todos (
  id bigint generated always as identity primary key,
  title text not null
);

alter table public.todos enable row level security;

create policy "Anyone can read the connection check"
  on public.todos for select
  to anon, authenticated
  using (true);

revoke insert, update, delete, truncate on public.todos from anon, authenticated;
grant select on public.todos to anon, authenticated;

insert into public.todos (title) values ('Worksurface is connected to Supabase');
