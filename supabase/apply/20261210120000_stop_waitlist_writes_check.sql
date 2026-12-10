-- Para — checks after applying stop_waitlist_writes.
--
-- Two parts. The first tries every write and read as a browser (anon), a signed-in phone
-- (authenticated) and the old function's role (service_role), proves each is refused, and rolls
-- back: it raises "FAILED: ..." on the first wrong result, and nothing it did remains. The second
-- part is read-only: one row per check, every ok should be t. Neither part reads an email.

-- Part one: the behaviour, rolled back.
begin;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', what; end if; end $$;
-- Runs `statement` as the caller and passes only when it is refused (42501: no privilege, or row
-- security).
create function pg_temp.refused(statement text) returns boolean language plpgsql as $$
begin
  execute statement;
  raise exception 'FAILED: this ran: %', statement;
exception when insufficient_privilege then
  return true;
end $$;
grant execute on function pg_temp.check(boolean, text) to anon, authenticated, service_role;
grant execute on function pg_temp.refused(text) to anon, authenticated, service_role;

create temporary table before_count as select count(*) as emails from public.waitlist;
grant select on before_count to anon, authenticated, service_role;

set local role anon;
select pg_temp.check(pg_temp.refused($q$insert into public.waitlist (email) values ('a@stop-check.invalid')$q$), 'anon cannot add');
select pg_temp.check(pg_temp.refused($q$select count(*) from public.waitlist$q$), 'anon cannot read');
reset role;
set local role authenticated;
select pg_temp.check(pg_temp.refused($q$insert into public.waitlist (email) values ('a@stop-check.invalid')$q$), 'authenticated cannot add');
select pg_temp.check(pg_temp.refused($q$select count(*) from public.waitlist$q$), 'authenticated cannot read');
select pg_temp.check(pg_temp.refused($q$delete from public.waitlist$q$), 'authenticated cannot delete');
reset role;
set local role service_role;
select pg_temp.check(pg_temp.refused($q$insert into public.waitlist (email) values ('a@stop-check.invalid')$q$), 'service_role cannot add');
select pg_temp.check(pg_temp.refused($q$select count(*) from public.waitlist$q$), 'service_role cannot read');
select pg_temp.check(pg_temp.refused($q$update public.waitlist set created_at = now()$q$), 'service_role cannot change');
select pg_temp.check(pg_temp.refused($q$delete from public.waitlist$q$), 'service_role cannot delete');
select pg_temp.check(pg_temp.refused($q$truncate public.waitlist$q$), 'service_role cannot empty');
reset role;
select pg_temp.check((select count(*) from public.waitlist) = (select emails from before_count),
  'every email is still on the list');
rollback;

-- Part two: read-only. 6 rows, every ok should be t.
select 1 as n, 'no API role holds a privilege on the list' as what,
  not exists (
    select 1 from unnest(array['anon', 'authenticated', 'service_role']) as r(api_role)
    where has_table_privilege(api_role, 'public.waitlist', 'select, insert, update, delete, truncate, references, trigger')
       or has_any_column_privilege(api_role, 'public.waitlist', 'select, insert, update, references')
  ) as ok
union all
select 2, 'no rule on the list', not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'waitlist')
union all
select 3, 'row security is on', (select relrowsecurity from pg_class where oid = 'public.waitlist'::regclass)
union all
select 4, 'no function names the list or leans on it', not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname not in ('pg_catalog', 'information_schema')
    and (p.prosrc ilike '%waitlist%'
         or exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid
                      and d.refobjid = 'public.waitlist'::regclass)))
union all
select 5, 'no view or rule uses the list', not exists (
  select 1 from pg_depend d join pg_rewrite r on r.oid = d.objid
  where d.classid = 'pg_rewrite'::regclass and d.refobjid = 'public.waitlist'::regclass)
union all
select 6, 'the ledger has stop_waitlist_writes once',
  (select count(*) = 1 from supabase_migrations.schema_migrations where name = 'stop_waitlist_writes')
order by 1;
