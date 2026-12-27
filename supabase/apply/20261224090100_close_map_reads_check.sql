-- Para — check after applying the close_map_reads migration.
--
-- Paste the whole file into the SQL editor (role: postgres). Part one adds test users, routes and
-- hotspots, reads them as each kind of caller, and rolls all of it back: it raises "FAILED: ..." on
-- the first wrong result, and nothing it did remains. Part two is read-only: 6 rows, every ok
-- should be t.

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
  select ('7e7e7e93-0000-0000-0000-0000000000' || n)::uuid $$;
grant execute on all functions in schema pg_temp to anon, authenticated, publish_reader;

-- Ids start 7e7e7e93 so nothing live shares them. e1 is an editor, e2 signed in and no editor, e3 a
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

-- One text for the six counts, as whoever calls it sees them.
create function pg_temp.counts() returns jsonb language sql as $$
  select (select jsonb_build_object('route', (select count(*) from public.route), 'route_variant', (select count(*) from public.route_variant),
    'stop', (select count(*) from public.stop), 'route_stop', (select count(*) from public.route_stop),
    'stop_entry_point', (select count(*) from public.stop_entry_point), 'takedown', (select count(*) from public.takedown))) $$;
grant execute on function pg_temp.counts() to authenticated;
create temp table owner_counts on commit drop as select pg_temp.counts() as all_rows;
grant select on owner_counts to authenticated;

-- With the publishable key alone: refused, on every table and every column that was open.
set local role anon;
select pg_temp.refused('select ' || w) from unnest(array[
  '* from public.route', 'id from public.route', 'count(*) from public.route', 'id from public.route_variant',
  'control_points from public.route_variant', 'count(*) from public.route_variant', 'id from public.stop',
  'count(*) from public.stop', 'stop_id from public.route_stop', 'count(*) from public.route_stop',
  'stop_id from public.stop_entry_point', 'count(*) from public.stop_entry_point', 'kind from public.takedown',
  'subject_id from public.takedown', 'taken_down_at from public.takedown', 'put_back_at from public.takedown',
  'count(*) from public.takedown']) w;
reset role;

-- Signed in and no editor, and a phone's anonymous sign-in: no row of any table.
set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.id('e2')::text, true);
select pg_temp.check(pg_temp.counts() = '{"route":0,"route_variant":0,"stop":0,"route_stop":0,"stop_entry_point":0,"takedown":0}',
  'someone signed in who is no editor reads a row: ' || pg_temp.counts()::text);
select set_config('request.jwt.claim.sub', pg_temp.id('e3')::text, true);
select pg_temp.check(pg_temp.counts() = '{"route":0,"route_variant":0,"stop":0,"route_stop":0,"stop_entry_point":0,"takedown":0}',
  'a phone''s anonymous sign-in reads a row: ' || pg_temp.counts()::text);
-- Signed in with no account behind it.
select set_config('request.jwt.claim.sub', '', true);
select pg_temp.check(pg_temp.counts() = '{"route":0,"route_variant":0,"stop":0,"route_stop":0,"stop_entry_point":0,"takedown":0}',
  'a caller with no account reads a row: ' || pg_temp.counts()::text);

-- An editor: every row there is, taken down or not, and every column, as before.
select set_config('request.jwt.claim.sub', pg_temp.id('e1')::text, true);
select pg_temp.check(pg_temp.counts() = (select all_rows from owner_counts), 'an editor reads every row');
select pg_temp.check((select count(*) = 2 from (select * from public.route) r where id::text like '7e7e7e93-%'), 'an editor reads both routes');
select pg_temp.check((select count(control_points) = 2 from public.route_variant where id::text like '7e7e7e93-%'), 'and their control points');
select pg_temp.check((select count(*) = 3 from (select * from public.takedown) d where subject_id::text like '7e7e7e93-%'), 'and every takedown');
-- And still changes the map through the draft functions.
select pg_temp.check(public.unpublish('route', pg_temp.id('b1')) ->> 'code' = 'unpublished', 'an editor unpublishes a route');
select pg_temp.check(public.publish_draft(d.id, d.revision) ->> 'code' = 'approved', 'and publishes it back')
  from public.draft d where d.subject_id = pg_temp.id('b1');
reset role;

-- The publish: the published rows, as before.
set local role publish_reader;
select pg_temp.check((select array_agg(id) from public.route where id::text like '7e7e7e93-%') = array[pg_temp.id('b1')], 'approved routes only');
select pg_temp.check((select array_agg(id) from public.route_variant where id::text like '7e7e7e93-%') = array[pg_temp.id('c1')], 'their directions only');
select pg_temp.check((select array_agg(id order by id) from public.stop where id::text like '7e7e7e93-%')
  = array[pg_temp.id('a1'), pg_temp.id('a2'), pg_temp.id('a3')], 'approved hotspots only');
select pg_temp.check((select array_agg(stop_id) from public.route_stop where route_variant_id::text like '7e7e7e93-%') = array[pg_temp.id('a1')],
  'links between an approved route and an approved hotspot only');
select pg_temp.check((select array_agg(stop_id) from public.stop_entry_point where stop_id::text like '7e7e7e93-%') = array[pg_temp.id('a3')],
  'an approved station''s entrances only');
select pg_temp.check((select array_agg(subject_id order by subject_id) from public.takedown where subject_id::text like '7e7e7e93-%')
  = array[pg_temp.id('a4'), pg_temp.id('b2')], 'the takedowns in force only');
reset role;
rollback;

-- Part two: read-only.
select * from (values
  (1, 'anon has no right on any column of the six tables',
   (select count(*) from pg_attribute a where a.attnum > 0 and not a.attisdropped
      and a.attrelid in (select oid from pg_class where relnamespace = 'public'::regnamespace and relname in ('route', 'route_variant', 'stop', 'route_stop', 'stop_entry_point', 'takedown'))
      and has_column_privilege('anon', a.attrelid, a.attnum, 'select, insert, update, references')) = 0),
  (2, 'what is left for signed-in people is the editors'' policy on each table',
   (select count(*) = 6 and bool_and(policyname = tablename || '_read_editor' and cmd = 'SELECT' and qual ~ 'private\.is_editor\(\)')
      from pg_policies where schemaname = 'public'
        and tablename in ('route', 'route_variant', 'stop', 'route_stop', 'stop_entry_point', 'takedown')
        and roles && '{anon,authenticated,public}')),
  (3, 'row level security is on for all six',
   (select count(*) = 6 from pg_class where relnamespace = 'public'::regnamespace and relrowsecurity
      and relname in ('route', 'route_variant', 'stop', 'route_stop', 'stop_entry_point', 'takedown'))),
  (4, 'editors keep the grant their policy needs, and write none of them directly',
   (select bool_and(has_table_privilege('authenticated', 'public.' || t, 'select')
       and not has_table_privilege('authenticated', 'public.' || t, 'insert, update, delete, truncate'))
      from unnest(array['route', 'route_variant', 'stop', 'route_stop', 'stop_entry_point', 'takedown']) t)),
  (5, 'publish_reader keeps its policy on each',
   (select count(*) = 6 from pg_policies where schemaname = 'public' and policyname = 'publish_reader_read')),
  (6, 'the ledger has publish_reader and close_map_reads once each',
   (select count(*) = 2 from supabase_migrations.schema_migrations where name in ('publish_reader', 'close_map_reads')))
) as c(n, what, ok) order by n;
