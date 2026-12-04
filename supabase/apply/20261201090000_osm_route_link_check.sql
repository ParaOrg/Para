-- Para — check 20261201090000_osm_route_link.sql on the live project, after its apply.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it. Part one adds two test
-- editors and a signed-in account that is no editor, proves who may read, add and remove a link,
-- and rolls all of it back: it raises "FAILED: ..." on the first wrong result, and ends with
-- ROLLBACK and no error. It proves:
--   - an editor adds a link, stamped as theirs, and is refused one stamped as another's or none;
--   - nobody changes a link in place;
--   - an editor removes another editor's link;
--   - an account that is no editor reads no link, adds none and removes none;
--   - anon reads none and adds none.
-- Part two is read-only: 6 rows, every `ok` should be t.

-- Part one: who may read, add and remove a link, rolled back.
begin;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', what; end if; end $$;
grant execute on function pg_temp.check(boolean, text) to authenticated;

-- Ids start 7e7e7e81 so nothing live shares them: e1 and e2 are editors, n1 is not.
insert into auth.users (id, is_anonymous) values
  ('7e7e7e81-0000-0000-0000-0000000000e1', false), ('7e7e7e81-0000-0000-0000-0000000000e2', false),
  ('7e7e7e81-0000-0000-0000-0000000000f1', false);
insert into private.editor (user_id) values
  ('7e7e7e81-0000-0000-0000-0000000000e1'), ('7e7e7e81-0000-0000-0000-0000000000e2');

do $$
declare
  e1 constant uuid := '7e7e7e81-0000-0000-0000-0000000000e1';
  e2 constant uuid := '7e7e7e81-0000-0000-0000-0000000000e2';
  n1 constant uuid := '7e7e7e81-0000-0000-0000-0000000000f1';
  route constant uuid := '7e7e7e81-0000-0000-0000-0000000000a1';
  removed integer;
begin
  -- e1 adds a link; the default stamps it as e1's.
  perform set_config('request.jwt.claim.sub', e1::text, true);
  set local role authenticated;
  insert into public.osm_route_link (osm_relation_id, route_id, osm_version) values (14820931, route, 14);
  perform pg_temp.check((select linked_by from public.osm_route_link where route_id = route) = e1,
                        'an editor adds a link, stamped as theirs');
  begin
    insert into public.osm_route_link (osm_relation_id, route_id, osm_version, linked_by)
    values (14820932, route, 3, e2);
    raise exception 'FAILED: an editor added a link stamped as another editor''s';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.osm_route_link (osm_relation_id, route_id, osm_version, linked_by)
    values (14820933, route, 3, null);
    raise exception 'FAILED: an editor added a link stamped as no one''s';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.osm_route_link set osm_version = 15 where route_id = route;
    raise exception 'FAILED: a link was changed in place';
  exception when insufficient_privilege then null;
  end;
  reset role;

  -- n1, signed in but no editor, reads nothing, adds nothing and removes nothing.
  perform set_config('request.jwt.claim.sub', n1::text, true);
  set local role authenticated;
  perform pg_temp.check(not exists (select 1 from public.osm_route_link where route_id = route),
                        'an account that is no editor reads no link');
  begin
    insert into public.osm_route_link (osm_relation_id, route_id, osm_version) values (14820934, route, 1);
    raise exception 'FAILED: an account that is no editor added a link';
  exception when insufficient_privilege then null;
  end;
  delete from public.osm_route_link where route_id = route;
  get diagnostics removed = row_count;
  perform pg_temp.check(removed = 0, 'an account that is no editor removes no link');
  reset role;
  perform pg_temp.check(exists (select 1 from public.osm_route_link where route_id = route),
                        'the link is still there after the account that is no editor tried');

  -- anon reads nothing and adds nothing.
  perform set_config('request.jwt.claim.sub', '', true);
  set local role anon;
  begin
    perform 1 from public.osm_route_link;
    raise exception 'FAILED: anon read the links';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.osm_route_link (osm_relation_id, route_id, osm_version) values (14820935, route, 1);
    raise exception 'FAILED: anon added a link';
  exception when insufficient_privilege then null;
  end;
  reset role;

  -- e2 removes e1's link.
  perform set_config('request.jwt.claim.sub', e2::text, true);
  set local role authenticated;
  delete from public.osm_route_link where route_id = route;
  get diagnostics removed = row_count;
  perform pg_temp.check(removed = 1, 'an editor removes another editor''s link');
  reset role;
  perform pg_temp.check(not exists (select 1 from public.osm_route_link where route_id = route),
                        'the link is gone');
end $$;
rollback;

-- Part two: read-only.
select 1 as n, 'the table is there, with row security on' as what,
       coalesce((select relrowsecurity from pg_class
                 where oid = to_regclass('public.osm_route_link')), false) as ok
union all
select 2, 'its three rules, for authenticated alone: select, insert and delete',
       (select array_agg(cmd::text order by cmd::text) from pg_policies
        where schemaname = 'public' and tablename = 'osm_route_link'
          and roles = array['authenticated']::name[]) = array['DELETE', 'INSERT', 'SELECT']
       and (select count(*) from pg_policies
            where schemaname = 'public' and tablename = 'osm_route_link') = 3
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
