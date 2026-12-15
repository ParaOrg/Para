-- Para — check 20261215090000_many_terminals_per_place.sql on the live project, after its apply.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it. Part one adds a test
-- editor and three terminals at one place, and rolls all of it back: it raises "FAILED: ..." on
-- the first wrong result, and ends with ROLLBACK and no error. It proves:
--   - a terminal stands at a place another approved terminal already holds, whether it is saved
--     directly or published from a draft by an editor (publish_draft answers approved);
--   - a terminal whose name is the place, with no informal name, stands beside them too;
--   - one of them taken down is put back over the others (put_back answers put_back).
-- Part two is read-only: 6 rows, every `ok` should be t.

-- Part one: three approved terminals at one place, rolled back.
begin;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', what; end if; end $$;
grant execute on function pg_temp.check(boolean, text) to authenticated;
create function pg_temp.draft_of(sid uuid) returns public.draft language sql as $$
  select * from public.draft where subject_id = sid;
$$;
grant execute on function pg_temp.draft_of(uuid) to authenticated;
create function pg_temp.at_place() returns bigint language sql as $$
  select count(*) from public.stop
  where kind = 'terminal' and status = 'approved'
    and lower(coalesce(nullif(btrim(informal), ''), name)) = 'many terminals check place';
$$;

-- Ids start 7e7e7e85 so nothing live shares them.
insert into auth.users (id, is_anonymous) values ('7e7e7e85-0000-0000-0000-0000000000e1', false);
insert into private.editor (user_id) values ('7e7e7e85-0000-0000-0000-0000000000e1');

-- The first terminal at the place, saved directly; the second, named for the place alone.
insert into public.stop (id, owner_id, name, informal, kind, point) values
  ('7e7e7e85-0000-0000-0000-0000000000a1', '7e7e7e85-0000-0000-0000-0000000000e1',
   'Many terminals check EJeep Terminal', 'Many terminals check place', 'terminal',
   '{"type":"Point","coordinates":[121.31,14.6]}');
do $$
begin
  insert into public.stop (id, owner_id, name, informal, kind, point) values
    ('7e7e7e85-0000-0000-0000-0000000000a2', '7e7e7e85-0000-0000-0000-0000000000e1',
     'Many terminals check place', null, 'terminal', '{"type":"Point","coordinates":[121.32,14.6]}');
exception when unique_violation then
  raise exception 'FAILED: a second approved terminal at one place was refused (%)', sqlerrm;
end $$;
select pg_temp.check(pg_temp.at_place() = 2, 'two approved terminals at one place');

-- The third, published from a draft as an editor publishes it.
set role authenticated;
select set_config('request.jwt.claim.sub', '7e7e7e85-0000-0000-0000-0000000000e1', true);
select public.claim_draft('hotspot', '7e7e7e85-0000-0000-0000-0000000000a3', true, null,
  jsonb_build_object('version', 1, 'stop', jsonb_build_object('name', 'Many terminals check Mercury',
    'informal', ' many terminals check PLACE ', 'aliases', '[]'::jsonb, 'kind', 'terminal', 'note', null,
    'line', null, 'point', '{"type":"Point","coordinates":[121.33,14.6]}'::jsonb, 'area', null),
    'links', '[]'::jsonb));
select pg_temp.check(public.publish_draft(d.id, d.revision) ->> 'code' = 'approved',
  'an editor publishes a third terminal at the place')
  from pg_temp.draft_of('7e7e7e85-0000-0000-0000-0000000000a3') d;
select pg_temp.check(public.take_down('hotspot', '7e7e7e85-0000-0000-0000-0000000000a1') ->> 'code' = 'taken_down',
  'the first is taken down');
select pg_temp.check(public.put_back('hotspot', '7e7e7e85-0000-0000-0000-0000000000a1') ->> 'code' = 'put_back',
  'and put back beside the other two');
reset role;
select pg_temp.check(pg_temp.at_place() = 3, 'three approved terminals at one place');

rollback;

-- Part two: read-only.
select * from (values
  (1, 'stop_terminal_place_unique is gone',
   to_regclass('public.stop_terminal_place_unique') is null),
  (2, 'stop has no unique index but its primary key',
   not exists (select 1 from pg_index
               where indrelid = 'public.stop'::regclass and indisunique and not indisprimary)),
  (3, 'refusal() maps nothing to terminal_place_taken',
   private.refusal('stop_terminal_place_unique') ->> 'code' = 'refused'
   and (select position('terminal_place_taken' in prosrc) = 0 from pg_proc
        where oid = 'private.refusal(text)'::regprocedure)),
  (4, 'refusal() still maps the other constraints',
   private.refusal('route_ends_unique') ->> 'code' = 'ends_taken'
   and private.refusal('route_loop_unique') ->> 'code' = 'loop_taken'
   and private.refusal('route_variant_one_per_direction') ->> 'code' = 'direction_clash'
   and private.refusal('route_approved_ends') ->> 'code' = 'blocked'
   and private.refusal('stop_takedown_guard') ->> 'code' = 'blocked'),
  (5, 'refusal() is run by no API role, immutable, its path pinned',
   not has_function_privilege('public', 'private.refusal(text)', 'execute')
   and not has_function_privilege('anon', 'private.refusal(text)', 'execute')
   and not has_function_privilege('authenticated', 'private.refusal(text)', 'execute')
   and exists (select 1 from pg_proc where oid = 'private.refusal(text)'::regprocedure
               and provolatile = 'i' and not prosecdef and proconfig = array['search_path=""'])),
  (6, 'the ledger has many_terminals_per_place once',
   (select count(*) = 1 from supabase_migrations.schema_migrations where name = 'many_terminals_per_place'))
) as c(n, what, ok) order by n;
