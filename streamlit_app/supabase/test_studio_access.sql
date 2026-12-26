-- Run manually in a disposable dev project after both migrations.
-- Requires two DIFFERENT existing Supabase Auth user UUIDs. Substitute using psql -v.
-- Rolls back synthetic fixtures. Neither user should have existing membership in these test orgs.
\set ON_ERROR_STOP on
begin;
insert into public.rei_integration_orgs(id,origin) values ('studio-isolation-test-a','SYNTHETIC'),('studio-isolation-test-b','SYNTHETIC');
insert into public.rei_studio_workspace(org_id,display_name) values ('studio-isolation-test-a','Synthetic A'),('studio-isolation-test-b','Synthetic B');
insert into public.rei_integration_members(org_id,user_id,role) values
 ('studio-isolation-test-a', :'user_a'::uuid,'operator'), ('studio-isolation-test-b', :'user_b'::uuid,'operator');
select set_config('request.jwt.claim.sub', :'user_a', true);
set local role authenticated;
do $$begin
 if not exists(select 1 from public.rei_studio_my_orgs() where org_id='studio-isolation-test-a') then raise exception 'A cannot see membership'; end if;
 if exists(select 1 from public.rei_studio_my_orgs() where org_id='studio-isolation-test-b') then raise exception 'B membership leaked'; end if;
 if (select count(*) from public.rei_studio_workspace where org_id like 'studio-isolation-test-%')<>1 then raise exception 'RLS isolation failed'; end if;
 if exists(select 1 from public.rei_studio_workspace where org_id='studio-isolation-test-b') then raise exception 'Cross-tenant query leaked'; end if;
 if has_table_privilege(current_user,'public.rei_studio_workspace','INSERT') or has_table_privilege(current_user,'public.rei_studio_workspace','UPDATE') then raise exception 'Unexpected write grant'; end if;
end$$;
reset role;
select set_config('request.jwt.claim.sub', :'user_b', true);
set local role authenticated;
do $$begin
 if not exists(select 1 from public.rei_studio_workspace where org_id='studio-isolation-test-b') or exists(select 1 from public.rei_studio_workspace where org_id='studio-isolation-test-a') then raise exception 'B isolation failed'; end if;
end$$;
reset role;
delete from public.rei_integration_members where org_id='studio-isolation-test-b';
set local role authenticated;
do $$begin
 if exists(select 1 from public.rei_studio_workspace where org_id='studio-isolation-test-b') then raise exception 'Revoked member retained access'; end if;
end$$;
reset role;
set local role anon;
do $$begin
 if has_table_privilege(current_user,'public.rei_studio_workspace','SELECT') or has_function_privilege(current_user,'public.rei_studio_my_orgs()','EXECUTE') then raise exception 'Anonymous access granted'; end if;
end$$;
rollback;
