-- Para — check 20261223100000_box_bound_and_entry_points.sql on the live project, after its apply.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it. Part one adds a test editor
-- and five test boxes and rolls all of it back: it raises "FAILED: ..." on the first wrong result,
-- and ends with ROLLBACK and no error. It proves:
--   - a hotspot publish stores a bound and entry points, in order;
--   - a publish from the studio already out, which sends neither, leaves both as they are; one that
--     sends them empty clears them;
--   - a bound is taken on a road box and a Carousel station, refused on a train and a ferry station;
--   - entrances are held to their line's bounds, and refused on a box with no train or ferry line;
--     a refused publish changes nothing;
--   - unpublishing carries both into the draft, publishing that brings them back, and taking a box
--     down and putting it back keeps them;
--   - keeping a draft that changes the bound keeps the draft's links;
--   - anyone reads an approved station's entrances, a taken-down one's only editors, and no one
--     writes them directly.
-- Part two is read-only: 6 rows, every `ok` should be t.

-- Part one: the behaviour, rolled back.
begin;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', what; end if; end $$;
grant execute on function pg_temp.check(boolean, text) to anon, authenticated;
create function pg_temp.box(n text) returns uuid language sql as $$
  select ('7e7e7e91-0000-0000-0000-0000000000' || n)::uuid;
$$;
grant execute on function pg_temp.box(text) to anon, authenticated;
-- Publishes a box as an editor does: a draft on its current revision, then publish. `extra` goes in
-- the payload's stop, `entries` is its entry_points; null leaves the key out, as the old studio does.
create function pg_temp.publish(n text, line text, extra jsonb, entries jsonb) returns text language plpgsql as $$
declare
  d jsonb;
  answer text;
begin
  d := public.claim_draft('hotspot', pg_temp.box(n), false, (select revision from public.stop where id = pg_temp.box(n)),
    jsonb_build_object('version', 1, 'links', '[]'::jsonb,
      'stop', jsonb_build_object('name', 'Bound check ' || n, 'informal', null, 'aliases', '[]'::jsonb,
        'kind', 'hintuan', 'note', null, 'line', line, 'area', null,
        'point', '{"type":"Point","coordinates":[121.31,14.6]}'::jsonb) || coalesce(extra, '{}'::jsonb))
    || case when entries is null then '{}'::jsonb else jsonb_build_object('entry_points', entries) end);
  if d ->> 'code' <> 'ok' then
    return d ->> 'code';
  end if;
  answer := public.publish_draft((d -> 'draft' ->> 'id')::uuid, (d -> 'draft' ->> 'revision')::integer) ->> 'code';
  if answer <> 'approved' then
    perform public.discard_draft((d -> 'draft' ->> 'id')::uuid, (d -> 'draft' ->> 'revision')::integer);
  end if;
  return answer;
end $$;
grant execute on function pg_temp.publish(text, text, jsonb, jsonb) to authenticated;
-- One entrance as the payload writes it, and a box's entrances as stored: "Northbound,Both".
create function pg_temp.entry(bound text) returns jsonb language sql as $$
  select jsonb_build_object('bound', bound, 'point', '{"type":"Point","coordinates":[121.311,14.601]}'::jsonb);
$$;
grant execute on function pg_temp.entry(text) to authenticated;
create function pg_temp.entries(n text) returns text language sql as $$
  select coalesce(string_agg(bound, ',' order by position), '') from public.stop_entry_point where stop_id = pg_temp.box(n);
$$;
grant execute on function pg_temp.entries(text) to anon, authenticated;
create function pg_temp.bound(n text) returns text language sql as $$
  select bound from public.stop where id = pg_temp.box(n);
$$;
grant execute on function pg_temp.bound(text) to anon, authenticated;

-- Ids start 7e7e7e91 so nothing live shares them. a1 road, a2 LRT-1, a3 LRT-2, a4 ferry, a5 Carousel.
insert into auth.users (id, is_anonymous) values ('7e7e7e91-0000-0000-0000-0000000000e1', false);
insert into private.editor (user_id) values ('7e7e7e91-0000-0000-0000-0000000000e1');
insert into public.stop (id, owner_id, name, kind, line, point)
select pg_temp.box(n), '7e7e7e91-0000-0000-0000-0000000000e1', 'Bound check ' || n, 'hintuan', line,
  '{"type":"Point","coordinates":[121.31,14.6]}'
from (values ('a1', null), ('a2', 'LRT-1'), ('a3', 'LRT-2'), ('a4', 'PRFS'), ('a5', 'EDSA-C')) as b (n, line);
set role authenticated;
select set_config('request.jwt.claim.sub', '7e7e7e91-0000-0000-0000-0000000000e1', true);

-- A box's bound.
select pg_temp.check(pg_temp.publish('a1', null, '{"bound":"Northbound"}', null) = 'approved'
    and pg_temp.bound('a1') = 'Northbound', 'a road box takes a bound');
select pg_temp.check(pg_temp.publish('a5', 'EDSA-C', '{"bound":"Southbound"}', null) = 'approved'
    and pg_temp.bound('a5') = 'Southbound', 'a Carousel station takes a bound');
select pg_temp.check(pg_temp.publish('a2', 'LRT-1', '{"bound":"Northbound"}', null) = 'refused'
    and pg_temp.publish('a4', 'PRFS', '{"bound":"Eastbound"}', null) = 'refused'
    and pg_temp.bound('a2') is null and pg_temp.bound('a4') is null, 'a train or ferry station takes none');
select pg_temp.check(pg_temp.publish('a1', null, '{"bound":"Upbound"}', null) = 'refused'
    and pg_temp.publish('a1', null, '{"bound":1}', null) = 'bad_payload', 'only the four bounds');
select pg_temp.check(pg_temp.publish('a1', null, null, null) = 'approved' and pg_temp.bound('a1') = 'Northbound',
  'the studio already out leaves the bound');
select pg_temp.check(pg_temp.publish('a1', null, '{"bound":null}', null) = 'approved' and pg_temp.bound('a1') is null,
  'null clears it');

-- Entry points.
select pg_temp.check(pg_temp.publish('a2', 'LRT-1', null,
    jsonb_build_array(pg_temp.entry('Southbound'), pg_temp.entry('Both'), pg_temp.entry('Northbound'))) = 'approved'
    and pg_temp.entries('a2') = 'Southbound,Both,Northbound', 'a station''s entrances are stored in order');
select pg_temp.check(pg_temp.publish('a2', 'LRT-1', null, null) = 'approved'
    and pg_temp.entries('a2') = 'Southbound,Both,Northbound', 'the studio already out leaves them');
select pg_temp.check(pg_temp.publish('a3', 'LRT-2', null, jsonb_build_array(pg_temp.entry('Eastbound'))) = 'approved'
    and pg_temp.publish('a3', 'LRT-2', null, jsonb_build_array(pg_temp.entry('Northbound'))) = 'refused'
    and pg_temp.entries('a3') = 'Eastbound', 'LRT-2 runs east and west; a refused publish changes nothing');
select pg_temp.check(pg_temp.publish('a4', 'PRFS', null, jsonb_build_array(pg_temp.entry('Northbound'))) = 'refused'
    and pg_temp.publish('a4', 'PRFS', null, jsonb_build_array(pg_temp.entry('Both'))) = 'approved',
  'a ferry station''s entrances serve both ways');
select pg_temp.check(pg_temp.publish('a1', null, null, jsonb_build_array(pg_temp.entry('Both'))) = 'refused'
    and pg_temp.publish('a5', 'EDSA-C', null, jsonb_build_array(pg_temp.entry('Both'))) = 'refused',
  'a box with no train or ferry line has no entrances');
select pg_temp.check(pg_temp.publish('a2', null, null, null) = 'refused' and pg_temp.entries('a2') <> '',
  'a station with entrances does not lose its line');
select pg_temp.check(pg_temp.publish('a2', 'LRT-1', null, '{}') = 'bad_payload'
    and pg_temp.publish('a2', 'LRT-1', null, '[{"bound":"Both"}]') = 'bad_payload'
    and pg_temp.publish('a2', 'LRT-1', null, '[{"bound":"Both","point":{"coordinates":[121.3,14.6]}}]') = 'refused',
  'an entrance needs a bound and a point');

-- Unpublish, publish again; take down, put back.
select pg_temp.check(u ->> 'code' = 'unpublished'
    and jsonb_array_length(u -> 'draft' -> 'payload' -> 'entry_points') = 3
    and (u -> 'draft' -> 'payload' -> 'stop') ? 'bound', 'unpublishing carries both into the draft')
  from public.unpublish('hotspot', pg_temp.box('a2')) u;
select pg_temp.check(pg_temp.entries('a2') <> '', 'an editor reads a taken-down station''s entrances');
set role anon;
select pg_temp.check(pg_temp.entries('a2') = '' and pg_temp.entries('a3') = 'Eastbound',
  'anyone reads an approved station''s entrances, and no taken-down one''s');
set role authenticated;
select pg_temp.check(public.publish_draft(d.id, d.revision) ->> 'code' = 'approved', 'published again')
  from public.draft d where d.subject_id = pg_temp.box('a2');
select pg_temp.check(pg_temp.entries('a2') = 'Southbound,Both,Northbound', 'with its entrances');
select pg_temp.check(public.take_down('hotspot', pg_temp.box('a5')) ->> 'code' = 'taken_down'
    and public.put_back('hotspot', pg_temp.box('a5')) ->> 'code' = 'put_back'
    and pg_temp.bound('a5') = 'Southbound', 'a box put back has its bound');
select pg_temp.check(pg_temp.publish('a3', 'LRT-2', null, '[]') = 'approved' and pg_temp.entries('a3') = '',
  'an empty list clears them');

-- Keeping a draft: its links are the box's now, unless it changes the bound. The box has none.
select public.claim_draft('hotspot', pg_temp.box('a1'), false, 0, jsonb_build_object('version', 1,
  'links', jsonb_build_array(jsonb_build_object('route_variant_id', '7e7e7e91-0000-0000-0000-0000000000b1', 'stop_sequence', 1)),
  'stop', jsonb_build_object('name', 'Bound check a1', 'kind', 'hintuan', 'line', null, 'area', null, 'bound', 'Northbound')));
select pg_temp.check(jsonb_array_length(k -> 'draft' -> 'payload' -> 'links') = 1, 'a draft that changes the bound keeps its links')
  from public.draft d join public.stop s on s.id = d.subject_id,
    public.refresh_draft_base(d.id, d.revision, s.revision) k
  where d.subject_id = pg_temp.box('a1');
select public.save_draft(d.id, d.revision, jsonb_set(d.payload, '{stop,bound}', 'null'))
  from public.draft d where d.subject_id = pg_temp.box('a1');
select pg_temp.check(jsonb_array_length(k -> 'draft' -> 'payload' -> 'links') = 0, 'one that does not takes the box''s')
  from public.draft d join public.stop s on s.id = d.subject_id,
    public.refresh_draft_base(d.id, d.revision, s.revision) k
  where d.subject_id = pg_temp.box('a1');

-- Written no other way, by an editor either.
do $$
begin
  insert into public.stop_entry_point (stop_id, position, bound, point)
    values (pg_temp.box('a3'), 1, 'Both', '{"type":"Point","coordinates":[121.31,14.6]}');
  raise exception 'FAILED: an editor wrote an entry point directly';
exception when insufficient_privilege then null;
end $$;
reset role;
delete from public.draft where subject_id = pg_temp.box('a2');
delete from public.stop where id = pg_temp.box('a2');
select pg_temp.check(pg_temp.entries('a2') = '', 'a deleted station''s entrances go with it');

rollback;

-- Part two: read-only.
select * from (values
  (1, 'stop.bound is there, held to four names, and to road boxes and the Carousel',
   (select count(*) = 2 from pg_constraint where conrelid = 'public.stop'::regclass
      and conname in ('stop_bound_named', 'stop_bound_road') and convalidated)),
  (2, 'stop_entry_point: row security on, two read policies and no other',
   (select relrowsecurity from pg_class where oid = 'public.stop_entry_point'::regclass)
   and (select count(*) = 2 and bool_and(polcmd = 'r') from pg_policy
        where polrelid = 'public.stop_entry_point'::regclass)),
  (3, 'it is read by anyone and written by no API role',
   has_table_privilege('anon', 'public.stop_entry_point', 'select')
   and has_table_privilege('authenticated', 'public.stop_entry_point', 'select')
   and not has_table_privilege('anon', 'public.stop_entry_point', 'insert, update, delete, truncate')
   and not has_table_privilege('authenticated', 'public.stop_entry_point', 'insert, update, delete, truncate')
   and not has_table_privilege('service_role', 'public.stop_entry_point', 'select, insert, update, delete, truncate')),
  (4, 'entry_bound_fits: pinned path, run by no API role',
   (select proconfig = array['search_path=""'] and not has_function_privilege('anon', oid, 'execute')
       and not has_function_privilege('authenticated', oid, 'execute')
       and not has_function_privilege('service_role', oid, 'execute')
      from pg_proc where oid = 'private.entry_bound_fits(text, text)'::regprocedure)),
  (5, 'the four functions carry the new fields',
   (select count(*) = 4 from pg_proc
      where oid in ('private.payload_ok(text, jsonb)'::regprocedure, 'private.payload_of(text, uuid)'::regprocedure,
        'private.apply_draft(uuid)'::regprocedure, 'public.refresh_draft_base(uuid, integer, bigint)'::regprocedure)
        and position('bound' in prosrc) > 0)),
  (6, 'the ledger has box_bound_and_entry_points once',
   (select count(*) = 1 from supabase_migrations.schema_migrations where name = 'box_bound_and_entry_points'))
) as c(n, what, ok) order by n;
