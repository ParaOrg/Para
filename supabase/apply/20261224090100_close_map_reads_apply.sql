-- Para — apply 20261224090100_close_map_reads.sql to the live project, in one run.
--
-- APPLY ONLY AFTER ONE PUBLISH HAS READ THE MAP AS publish_reader: the "Publish the map" step of a
-- green Publish map run on main says "Read as publish_reader: ...". Applied sooner, the nightly
-- publish stops. The order of steps is in .scratch/close-database-reads/spec.md.
--
-- Only then paste the whole file into the SQL editor (role: postgres), change 'no' to 'yes' on the
-- set_config line there (never in the repo's copy), and run it once. One transaction: if any check
-- fails it raises, and nothing at all is changed, ledger included. A second run stops at step 1 and
-- changes nothing. Afterwards: 20261224090100_close_map_reads_check.sql.
-- Undo: 20261224090100_close_map_reads_revert.sql.
--
-- "canceling statement due to lock timeout" means a table was busy for more than 5 seconds. Nothing
-- was changed: wait a minute and run the whole file again.
--
--   1. Checks the owner has seen the publish read as publish_reader, that publish_reader is in
--      place and reads the very rows the publishable key does, and that what is about to go is what
--      the undo puts back.
--   2. The migration: six grants and six policies go. It changes no row.
--   3. Checks the tables are closed, and that editors and publish_reader read as before.
--   4. The ledger row.

begin;
set local lock_timeout = '5s';

do $$ begin perform set_config('para.published_as_publish_reader', 'no', true); end $$;

-- 1. Before.
do $$
declare
  -- The publish's rows, as whoever asks sees them: how many of each, and one digest of them all.
  reads constant text := $q$
    with rows as (
      select 'route' as t, to_json(r)::text as x from (select id, revision, signboard, route_code, long_name, mode,
        fare_note, head_stop_id, tail_stop_id, via, is_loop from public.route) r
      union all select 'direction', to_json(v)::text from (select id, route_id, direction_name, origin_terminal,
        destination_terminal, shape, confidence, reversed, signboards from public.route_variant) v
      union all select 'hotspot', to_json(s)::text from (select id, revision, name, informal, aliases, kind, point,
        area, note, created_at, line, bound from public.stop) s
      union all select 'link', to_json(l)::text from (select route_variant_id, stop_id, stop_sequence
        from public.route_stop) l
      union all select 'entrance', to_json(e)::text from (select stop_id, position, bound, point
        from public.stop_entry_point) e
      union all select 'takedown', to_json(d)::text from (select kind, subject_id, put_back_at
        from public.takedown where put_back_at is null) d
    )
    select jsonb_build_object('digest', (select md5(string_agg(md5(x), '' order by t, md5(x))) from rows),
      'routes', count(*) filter (where t = 'route'), 'directions', count(*) filter (where t = 'direction'),
      'hotspots', count(*) filter (where t = 'hotspot'), 'links', count(*) filter (where t = 'link'))
    from rows $q$;
  as_reader jsonb;
  as_anon jsonb;
  changed text;
begin
  if exists (select 1 from supabase_migrations.schema_migrations where name = 'close_map_reads') then
    raise exception 'close_map_reads: already applied. Nothing was changed.';
  end if;
  if not exists (select 1 from supabase_migrations.schema_migrations where name = 'publish_reader')
     or not exists (select 1 from pg_roles where rolname = 'publish_reader' and rolcanlogin) then
    raise exception 'close_map_reads: publish_reader is not applied, so the publish would have no way to read the map. Nothing was changed.';
  end if;
  if current_setting('para.published_as_publish_reader', true) is distinct from 'yes' then
    raise exception 'close_map_reads: run only after a publish has read the map as publish_reader, with ''no'' changed to ''yes''. Nothing was changed.';
  end if;

  -- What is about to go is what the undo puts back.
  select string_agg(w.name, ', ') into changed from (values
    ('route', 'route_read_approved', '{anon,authenticated}', $q$(status = 'approved'::text)$q$),
    ('stop', 'stop_read_approved', '{anon,authenticated}', $q$(status = 'approved'::text)$q$),
    ('takedown', 'takedown_read_public', '{anon}', $q$true$q$),
    ('route_variant', 'route_variant_read_approved', '{anon,authenticated}', $q$(EXISTS ( SELECT 1 FROM route r WHERE ((r.id = route_variant.route_id) AND (r.status = 'approved'::text))))$q$),
    ('stop_entry_point', 'stop_entry_point_read_approved', '{anon,authenticated}', $q$(EXISTS ( SELECT 1 FROM stop s WHERE ((s.id = stop_entry_point.stop_id) AND (s.status = 'approved'::text))))$q$),
    ('route_stop', 'route_stop_read_approved', '{anon,authenticated}', $q$((EXISTS ( SELECT 1 FROM (route_variant v JOIN route r ON ((r.id = v.route_id))) WHERE ((v.id = route_stop.route_variant_id) AND (r.status = 'approved'::text)))) AND (EXISTS ( SELECT 1 FROM stop s WHERE ((s.id = route_stop.stop_id) AND (s.status = 'approved'::text)))))$q$)
  ) as w(tbl, name, roles, qual)
  where not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = w.tbl
    and p.policyname = w.name and p.cmd = 'SELECT' and p.permissive = 'PERMISSIVE'
    and p.roles::text = w.roles and regexp_replace(p.qual, '\s+', ' ', 'g') = w.qual);
  if changed is not null then
    raise exception 'close_map_reads: not as the undo would put it back: %. Nothing was changed.', changed;
  end if;
  if (select count(*) from pg_policies where schemaname = 'public' and cmd = 'SELECT' and roles = '{authenticated}'
      and policyname in ('route_read_editor', 'route_variant_read_editor', 'stop_read_editor', 'route_stop_read_editor',
        'stop_entry_point_read_editor', 'takedown_read_editor')) <> 6 then
    raise exception 'close_map_reads: an editors'' read policy is missing. Nothing was changed.';
  end if;

  -- Read as each, in a block that is undone at its end, so the right to act as publish_reader goes.
  begin
    execute format('grant publish_reader to %I with inherit false, set true', current_user);
    set local role publish_reader;
    execute reads into as_reader;
    reset role;
    set local role anon;
    execute reads into as_anon;
    raise exception using errcode = 'PR001';
  exception when sqlstate 'PR001' then null;
  end;
  if as_reader is distinct from as_anon then
    raise exception 'close_map_reads: publish_reader reads other rows than the publish does now (% against %). Nothing was changed.', as_reader, as_anon;
  end if;
  if (as_reader ->> 'directions')::int = 0 or (as_reader ->> 'hotspots')::int = 0 or (as_reader ->> 'links')::int = 0 then
    raise exception 'close_map_reads: publish_reader reads an empty map (%). Nothing was changed.', as_reader;
  end if;
  perform set_config('para.map_read', as_reader::text, true);
end $$;

-- 2. The migration.
-- >>> supabase/migrations/20261224090100_close_map_reads.sql, unchanged
-- Para — close_map_reads: the map tables stop answering anyone but editors and Para's own readers
--
-- route, route_variant, stop, route_stop, stop_entry_point and takedown answered the publishable
-- key, which is in the page and in the repository: working columns, approved work before it is
-- published, and the project's monthly egress were anyone's. Nothing but the nightly publish used
-- that, and it reads as publish_reader now (20261224090000_publish_reader).
--
--   anon           loses its grants on all six, so a read is refused, not answered empty.
--   authenticated  keeps its grants, which editors need, and loses the policies that showed it
--                  the approved rows. A signed-in person who is no editor, a phone's anonymous
--                  sign-in too, reads no row. An editor reads every row, as before, through each
--                  table's _read_editor policy.
--
-- publish_reader, backup_reader and service_role are untouched, and so is every write rule. The
-- functions that read these tables for a contributor (public.get_my_uses) or an editor run with
-- their owner's rights and answer as before.
--
-- Written, not applied: the owner applies it, as postgres, from
-- supabase/apply/20261224090100_close_map_reads_apply.sql, only after one nightly publish has read
-- as publish_reader (.scratch/close-database-reads/spec.md). Applied sooner, it stops the publish.
-- Undo: supabase/apply/20261224090100_close_map_reads_revert.sql.

-- On takedown this takes back the four columns 0018 granted one by one.
revoke select on table public.route, public.route_variant, public.stop, public.route_stop,
  public.stop_entry_point, public.takedown from anon;

drop policy route_read_approved on public.route;
drop policy route_variant_read_approved on public.route_variant;
drop policy stop_read_approved on public.stop;
drop policy route_stop_read_approved on public.route_stop;
drop policy stop_entry_point_read_approved on public.stop_entry_point;
drop policy takedown_read_public on public.takedown;
-- <<< supabase/migrations/20261224090100_close_map_reads.sql

-- 3. After.
do $$
declare
  -- The publish's rows, as whoever asks sees them: how many of each, and one digest of them all.
  reads constant text := $q$
    with rows as (
      select 'route' as t, to_json(r)::text as x from (select id, revision, signboard, route_code, long_name, mode,
        fare_note, head_stop_id, tail_stop_id, via, is_loop from public.route) r
      union all select 'direction', to_json(v)::text from (select id, route_id, direction_name, origin_terminal,
        destination_terminal, shape, confidence, reversed, signboards from public.route_variant) v
      union all select 'hotspot', to_json(s)::text from (select id, revision, name, informal, aliases, kind, point,
        area, note, created_at, line, bound from public.stop) s
      union all select 'link', to_json(l)::text from (select route_variant_id, stop_id, stop_sequence
        from public.route_stop) l
      union all select 'entrance', to_json(e)::text from (select stop_id, position, bound, point
        from public.stop_entry_point) e
      union all select 'takedown', to_json(d)::text from (select kind, subject_id, put_back_at
        from public.takedown where put_back_at is null) d
    )
    select jsonb_build_object('digest', (select md5(string_agg(md5(x), '' order by t, md5(x))) from rows),
      'routes', count(*) filter (where t = 'route'), 'directions', count(*) filter (where t = 'direction'),
      'hotspots', count(*) filter (where t = 'hotspot'), 'links', count(*) filter (where t = 'link'))
    from rows $q$;
  as_reader jsonb;
begin
  if (select count(*) from pg_attribute a where a.attnum > 0 and not a.attisdropped
      and a.attrelid in (select oid from pg_class where relnamespace = 'public'::regnamespace and relname in ('route', 'route_variant', 'stop', 'route_stop', 'stop_entry_point', 'takedown'))
      and has_column_privilege('anon', a.attrelid, a.attnum, 'select, insert, update, references')) > 0 then
    raise exception 'close_map_reads: the publishable key can still read a map table. Nothing was changed.';
  end if;
  if (select count(*) from pg_policies where schemaname = 'public'
      and tablename in ('route', 'route_variant', 'stop', 'route_stop', 'stop_entry_point', 'takedown')
      and roles && '{anon,authenticated,public}') <> 6 then
    raise exception 'close_map_reads: a policy other than the editors'' is left on a map table. Nothing was changed.';
  end if;
  if exists (select 1 from unnest(array['route', 'route_variant', 'stop', 'route_stop', 'stop_entry_point', 'takedown']) t
      where not has_table_privilege('authenticated', 'public.' || t, 'select')) then
    raise exception 'close_map_reads: editors lost a read. Nothing was changed.';
  end if;
  begin
    execute format('grant publish_reader to %I with inherit false, set true', current_user);
    set local role publish_reader;
    execute reads into as_reader;
    raise exception using errcode = 'PR001';
  exception when sqlstate 'PR001' then null;
  end;
  if as_reader is distinct from current_setting('para.map_read')::jsonb then
    raise exception 'close_map_reads: publish_reader reads other rows than before. Nothing was changed.';
  end if;
end $$;

-- 4. The ledger row, under the file's name.
insert into supabase_migrations.schema_migrations (version, name, statements)
select greatest(to_char(now() at time zone 'utc', 'YYYYMMDDHH24MISS'),
                (select (max(version)::bigint + 1)::text from supabase_migrations.schema_migrations
                 where version ~ '^[0-9]{14}$')),
       'close_map_reads', '{}'
where not exists (select 1 from supabase_migrations.schema_migrations where name = 'close_map_reads');

commit;
