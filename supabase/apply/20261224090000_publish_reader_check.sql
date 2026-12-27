-- Para — check after applying the publish_reader migration.
--
-- Paste the whole file into the SQL editor (role: postgres). Part one adds test users, routes and
-- hotspots, reads them as publish_reader, and rolls all of it back: it raises "FAILED: ..." on the
-- first wrong result, and nothing it did remains. Part two is read-only: 5 rows, every ok should be t.

-- Part one: the behaviour, rolled back.
begin;
-- For this transaction only, so that it can act as the login.
grant publish_reader to current_user with inherit false, set true;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', what; end if; end $$;
-- Runs `statement` as the caller and passes only when it is refused for want of privilege.
create function pg_temp.refused(statement text) returns void language plpgsql as $$
begin
  execute statement;
  raise exception 'FAILED: ran: %', statement;
exception when insufficient_privilege then null;
end $$;
create function pg_temp.id(n text) returns uuid language sql as $$
  select ('7e7e7e92-0000-0000-0000-0000000000' || n)::uuid $$;
grant execute on all functions in schema pg_temp to publish_reader;

-- Ids start 7e7e7e92 so nothing live shares them. e1 is an editor, e2 signed in and no editor, e3 a
-- phone's anonymous sign-in. b1 is an approved route and b2 one taken down; a3 is an approved
-- station and a4 one taken down.
insert into auth.users (id, is_anonymous) values
  (pg_temp.id('e1'), false), (pg_temp.id('e2'), false), (pg_temp.id('e3'), true);
insert into private.editor (user_id) values (pg_temp.id('e1'));
insert into public.stop (id, owner_id, name, kind, line, point) values
  (pg_temp.id('a1'), pg_temp.id('e1'), 'Reader check T1', 'terminal', null, '{"type":"Point","coordinates":[121.25,14.6]}'),
  (pg_temp.id('a2'), pg_temp.id('e1'), 'Reader check T2', 'terminal', null, '{"type":"Point","coordinates":[121.27,14.6]}'),
  (pg_temp.id('a3'), pg_temp.id('e1'), 'Reader check S3', 'hintuan', 'LRT-1', '{"type":"Point","coordinates":[121.26,14.6]}'),
  (pg_temp.id('a4'), pg_temp.id('e1'), 'Reader check S4', 'hintuan', 'LRT-1', '{"type":"Point","coordinates":[121.26,14.7]}');
insert into public.stop_entry_point (stop_id, position, bound, point) values
  (pg_temp.id('a3'), 1, 'Both', '{"type":"Point","coordinates":[121.26,14.6]}'),
  (pg_temp.id('a4'), 1, 'Both', '{"type":"Point","coordinates":[121.26,14.7]}');
insert into public.route (id, owner_id, signboard, via, head_stop_id, tail_stop_id) values
  (pg_temp.id('b1'), pg_temp.id('e1'), 'Reader check 1', null, pg_temp.id('a1'), pg_temp.id('a2')),
  (pg_temp.id('b2'), pg_temp.id('e1'), 'Reader check 2', 'Verify', pg_temp.id('a1'), pg_temp.id('a2'));
insert into public.route_variant (id, route_id, owner_id, reversed, shape) values
  (pg_temp.id('c1'), pg_temp.id('b1'), pg_temp.id('e1'), false, '{"type":"LineString","coordinates":[[121.25,14.6],[121.27,14.6]]}'),
  (pg_temp.id('c2'), pg_temp.id('b2'), pg_temp.id('e1'), false, '{"type":"LineString","coordinates":[[121.25,14.6],[121.27,14.6]]}');
insert into public.route_stop (route_variant_id, stop_id, stop_sequence) values
  (pg_temp.id('c1'), pg_temp.id('a1'), 0), (pg_temp.id('c1'), pg_temp.id('a4'), 1), (pg_temp.id('c2'), pg_temp.id('a1'), 0);
update public.route set status = 'taken_down' where id = pg_temp.id('b2');
update public.stop set status = 'taken_down' where id = pg_temp.id('a4');
-- a3 was taken down once and put back, so its takedown is no longer in force.
update public.stop set status = 'taken_down' where id = pg_temp.id('a3');
update public.stop set status = 'approved' where id = pg_temp.id('a3');

-- What the owner counts as published, over the whole map, and what the login reads.
create temp table published on commit drop as select
  (select count(*) from public.route where status = 'approved') as routes,
  (select count(*) from public.route_variant v join public.route r on r.id = v.route_id where r.status = 'approved') as directions,
  (select count(*) from public.stop where status = 'approved') as hotspots,
  (select count(*) from public.route_stop l join public.route_variant v on v.id = l.route_variant_id
     join public.route r on r.id = v.route_id join public.stop s on s.id = l.stop_id
     where r.status = 'approved' and s.status = 'approved') as links,
  (select count(*) from public.stop_entry_point e join public.stop s on s.id = e.stop_id where s.status = 'approved') as entrances,
  (select count(*) from public.takedown where put_back_at is null) as takedowns;
grant select on published to publish_reader;

set local role publish_reader;
select pg_temp.check((select array_agg(id) from public.route where id::text like '7e7e7e92-%') = array[pg_temp.id('b1')], 'approved routes only');
select pg_temp.check((select array_agg(id) from public.route_variant where id::text like '7e7e7e92-%') = array[pg_temp.id('c1')], 'their directions only');
select pg_temp.check((select array_agg(id order by id) from public.stop where id::text like '7e7e7e92-%')
  = array[pg_temp.id('a1'), pg_temp.id('a2'), pg_temp.id('a3')], 'approved hotspots only');
select pg_temp.check((select array_agg(stop_id) from public.route_stop where route_variant_id::text like '7e7e7e92-%') = array[pg_temp.id('a1')],
  'links between an approved route and an approved hotspot only');
select pg_temp.check((select array_agg(stop_id) from public.stop_entry_point where stop_id::text like '7e7e7e92-%') = array[pg_temp.id('a3')],
  'an approved station''s entrances only');
select pg_temp.check((select array_agg(subject_id order by subject_id) from public.takedown where subject_id::text like '7e7e7e92-%')
  = array[pg_temp.id('a4'), pg_temp.id('b2')], 'the takedowns in force only');
select pg_temp.check((select (routes, directions, hotspots, links, entrances, takedowns) from published)
  = ((select count(id) from public.route), (select count(id) from public.route_variant), (select count(id) from public.stop),
     (select count(stop_id) from public.route_stop), (select count(stop_id) from public.stop_entry_point),
     (select count(subject_id) from public.takedown)), 'every published row, and no other');
select pg_temp.refused('select ' || w) from unnest(array[
  '* from public.route', 'owner_id from public.route', 'published_by from public.route', 'last_saved_by from public.route',
  'status from public.route', '* from public.route_variant', 'control_points from public.route_variant',
  'segments from public.route_variant', '* from public.stop', 'owner_id from public.stop', '* from public.takedown',
  'editor_id from public.takedown', '* from public.draft', '* from public.editor_name', '* from public.contributor',
  '* from public.contributor_consent', '* from public.contribution', '* from public.point_batch', '* from public.hinto',
  '* from public.contribution_use', '* from public.osm_route_link', '* from private.editor', '* from auth.users',
  'private.is_editor()']) w;
select pg_temp.refused(w) from unnest(array[
  'update public.route set via = null', 'delete from public.route', 'insert into public.route (signboard, is_loop) values (''x'', true)',
  'update public.route_variant set shape = null', 'delete from public.route_variant', 'update public.stop set note = null',
  'delete from public.stop', 'delete from public.route_stop', 'delete from public.stop_entry_point', 'delete from public.takedown',
  'truncate public.takedown', 'create table public.mine (n int)']) w;
reset role;
rollback;

-- Part two: read-only.
select * from (values
  (1, 'the login: no superuser, no way past row security, member of nothing, 5 connections',
   (select rolcanlogin and not rolsuper and not rolbypassrls and not rolcreaterole and not rolcreatedb
      and not rolreplication and not rolinherit and rolconnlimit = 5
      from pg_roles where rolname = 'publish_reader')
   and not exists (select 1 from pg_auth_members where member = 'publish_reader'::regrole)),
  (2, 'it reads the published map''s columns and no other in the whole database',
   (select array_agg(x order by x collate "C") from unnest((select coalesce(array_agg(case n.nspname when 'public' then '' else n.nspname || '.' end
           || c.relname || '.' || a.attname), '{}')
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
        join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
        where c.relkind in ('r', 'p', 'v', 'm', 'f') and n.nspname not in ('pg_catalog', 'information_schema')
          and n.nspname !~ '^pg_(toast|temp)' and has_schema_privilege('publish_reader', n.oid, 'usage')
          and has_column_privilege('publish_reader', c.oid, a.attnum, 'select'))) x)
   = (select array_agg(w order by w collate "C") from regexp_split_to_table('route.fare_note route.head_stop_id route.id route.is_loop route.long_name route.mode
      route.revision route.route_code route.signboard route.tail_stop_id route.via
      route_stop.route_variant_id route_stop.stop_id route_stop.stop_sequence
      route_variant.confidence route_variant.destination_terminal route_variant.direction_name
      route_variant.id route_variant.origin_terminal route_variant.reversed route_variant.route_id
      route_variant.shape route_variant.signboards
      stop.aliases stop.area stop.bound stop.created_at stop.id stop.informal stop.kind stop.line
      stop.name stop.note stop.point stop.revision
      stop_entry_point.bound stop_entry_point.point stop_entry_point.position stop_entry_point.stop_id
      takedown.kind takedown.put_back_at takedown.subject_id', '\s+') w)),
  (3, 'it writes nothing',
   not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where c.relkind in ('r', 'p', 'v', 'm', 'f') and n.nspname not in ('pg_catalog', 'information_schema')
        and has_schema_privilege('publish_reader', n.oid, 'usage')
        and (has_table_privilege('publish_reader', c.oid, 'insert, update, delete, truncate, references, trigger, maintain')
          or has_any_column_privilege('publish_reader', c.oid, 'insert, update, references')))),
  (4, 'one read policy for it on each of the six tables',
   (select count(*) = 6 and bool_and(cmd = 'SELECT' and roles = '{publish_reader}') from pg_policies
      where schemaname = 'public' and policyname = 'publish_reader_read')),
  (5, 'the ledger has publish_reader once',
   (select count(*) = 1 from supabase_migrations.schema_migrations where name = 'publish_reader'))
) as c(n, what, ok) order by n;
