-- Para — check 20261201090000_osm_route_link.sql on the live project, after its apply.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it. Part one acts as an
-- editor and as a signed-in account that is no editor, and rolls all of it back: it raises
-- "FAILED: ..." on the first wrong result, and ends with ROLLBACK and no error. Part two is
-- read-only: 6 rows, every `ok` should be t.

-- Part one: who may read, add and remove a link, rolled back.
begin;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', what; end if; end $$;
grant execute on function pg_temp.check(boolean, text) to authenticated;
do $$
declare
  editor uuid := (select user_id from private.editor limit 1);
  route uuid := gen_random_uuid();
begin
  if editor is null then
    raise notice 'osm_route_link check: no editor to act as; part one skipped.';
    return;
  end if;
  perform set_config('request.jwt.claim.sub', editor::text, true);
  set local role authenticated;
  insert into public.osm_route_link (osm_relation_id, route_id, osm_version) values (14820931, route, 14);
  perform pg_temp.check((select linked_by from public.osm_route_link where route_id = route) = editor,
                        'an editor adds a link, stamped as theirs');
  begin
    insert into public.osm_route_link (osm_relation_id, route_id, osm_version, linked_by)
    values (14820932, route, 3, gen_random_uuid());
    raise exception 'FAILED: an editor added a link stamped as someone else''s';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.osm_route_link set osm_version = 15 where route_id = route;
    raise exception 'FAILED: a link was changed in place';
  exception when insufficient_privilege then null;
  end;
  delete from public.osm_route_link where route_id = route;
  perform pg_temp.check(not exists (select 1 from public.osm_route_link where route_id = route),
                        'an editor removes a link');
  reset role;
  insert into public.osm_route_link (osm_relation_id, route_id, osm_version, linked_by)
  values (14820931, route, 14, editor);
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  set local role authenticated;
  perform pg_temp.check(not exists (select 1 from public.osm_route_link),
                        'an account that is no editor reads no link');
  reset role;
  set local role anon;
  begin
    perform 1 from public.osm_route_link;
    raise exception 'FAILED: anon read the links';
  exception when insufficient_privilege then null;
  end;
  reset role;
end $$;
rollback;

-- Part two: read-only.
select 1 as n, 'the table is there, with row security on' as what,
       coalesce((select relrowsecurity from pg_class
                 where oid = to_regclass('public.osm_route_link')), false) as ok
union all
select 2, 'its three rules: select, insert and delete',
       (select array_agg(cmd::text order by cmd::text) from pg_policies
        where schemaname = 'public' and tablename = 'osm_route_link') = array['DELETE', 'INSERT', 'SELECT']
union all
select 3, 'anon and service_role hold no privilege on it',
       not exists (select 1 from unnest(array['anon', 'service_role']) as r(role),
                     unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references',
                                  'trigger']) as p(privilege)
                   where has_table_privilege(r.role, 'public.osm_route_link', p.privilege))
union all
select 4, 'authenticated selects, inserts and deletes, and nothing else',
       has_table_privilege('authenticated', 'public.osm_route_link', 'select')
       and has_table_privilege('authenticated', 'public.osm_route_link', 'insert')
       and has_table_privilege('authenticated', 'public.osm_route_link', 'delete')
       and not exists (select 1 from unnest(array['update', 'truncate', 'references', 'trigger'])
                         as p(privilege)
                       where has_table_privilege('authenticated', 'public.osm_route_link', p.privilege))
union all
select 5, 'a link is one relation and one route',
       exists (select 1 from pg_constraint
               where conrelid = 'public.osm_route_link'::regclass and contype = 'p')
union all
select 6, 'the ledger has osm_route_link once',
       (select count(*) from supabase_migrations.schema_migrations where name = 'osm_route_link') = 1
order by n;
