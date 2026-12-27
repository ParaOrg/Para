-- Para — apply 20261223100000_box_bound_and_entry_points.sql to the live project, in one run.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it once. One transaction: if
-- any check fails it raises, and nothing at all is changed, ledger included. A second run stops at
-- step 1 and changes nothing. Afterwards: 20261223100000_box_bound_and_entry_points_check.sql.
-- Undo: 20261223100000_box_bound_and_entry_points_revert.sql.
--
-- "canceling statement due to lock timeout" means a table was busy for more than 5 seconds. Nothing
-- was changed: wait a minute and run the whole file again.
--
--   1. Checks the project is as this expects.
--   2. The migration: one empty column, one empty table, functions. It changes no row.
--   3. Checks the result.
--   4. The ledger row.

begin;
-- Stops rather than keep the map waiting behind a busy table.
set local lock_timeout = '5s';

-- 1. Before: this has not run, and every function it replaces is the one it was written from.
do $$
declare
  f record;
begin
  if exists (select 1 from supabase_migrations.schema_migrations where name = 'box_bound_and_entry_points') then
    raise exception 'box_bound_and_entry_points: already applied. Nothing was changed.';
  end if;
  if to_regclass('public.stop_entry_point') is not null then
    raise exception 'box_bound_and_entry_points: the table is already there. Nothing was changed.';
  end if;
  for f in select * from (values
    ('private.payload_ok(text, jsonb)', '7d1774de13d6b343c67bdfee54d3245a'),
    ('private.payload_of(text, uuid)', 'fd1789041c3394e91dedf3f0e1d58474'),
    ('private.apply_draft(uuid)', '225f52d4daffa32e7ab7e232de0e6c71'),
    ('public.refresh_draft_base(uuid, integer, bigint)', '72c1253b73835fdc023e99562cd35f87')
  ) as t (signature, text_md5) loop
    if (select md5(replace(prosrc, E'\r', '')) from pg_proc where oid = to_regprocedure(f.signature))
       is distinct from f.text_md5 then
      raise exception 'box_bound_and_entry_points: % is not as the schema snapshot has it. Nothing was changed.', f.signature;
    end if;
  end loop;
end $$;

-- 2. The migration.
-- >>> supabase/migrations/20261223100000_box_bound_and_entry_points.sql, unchanged
-- Para — box_bound_and_entry_points: a road box's bound, and where a station's entrances are
--
-- Plan "station entry points and a bound on a hotspot's box", ticket 02.
--
--   stop.bound     which way a box serves: Northbound, Southbound, Eastbound or Westbound; null,
--                  every way, as all are today. Road boxes and EDSA Carousel stations only: a train
--                  or ferry station is one box serving both ways.
--   stop_entry_point
--                  a station's entrances, in order: where each is, and which bound it serves. North,
--                  South or Both on LRT-1 and MRT-3; East, West or Both on LRT-2; Both on PRFS.
--                  Any other box has none.
--
-- Both are written with their hotspot, by private.apply_draft from a draft's payload, and no other
-- way: payload.stop.bound and payload.entry_points ([{bound, point}]). A key left out leaves what is
-- stored as it is, so the studio already out, which sends neither, cannot clear them. An entrance
-- that does not fit its station's line answers `refused`, as any unmapped constraint does.
--
-- Safe with the studio and the publish already out: the publish names the columns it reads, the
-- studio reads all of stop's but keeps only those it knows, and every function keeps its name,
-- arguments and answers. Every box is as it was: no row changes.
--
-- Written, not applied: the owner applies it, as postgres, from supabase/apply/20261223100000_box_bound_and_entry_points_apply.sql.
-- Undo: supabase/apply/20261223100000_box_bound_and_entry_points_revert.sql.

-- -------------------------------------------------------------- the box's bound

alter table public.stop add column bound text;
alter table public.stop
  add constraint stop_bound_named
    check (bound in ('Northbound', 'Southbound', 'Eastbound', 'Westbound')),
  add constraint stop_bound_road
    check (bound is null or line is null or line = 'EDSA-C');
comment on column public.stop.bound is
  'The one way a road box or EDSA Carousel station serves; null serves every way.';

-- -------------------------------------------------------- a station's entrances

create table public.stop_entry_point (
  stop_id uuid not null references public.stop (id) on delete cascade,
  position smallint not null check (position between 1 and 40),
  bound text not null
    check (bound in ('Northbound', 'Southbound', 'Eastbound', 'Westbound', 'Both')),
  point jsonb not null
    check (coalesce(point ->> 'type' = 'Point'
                    and jsonb_typeof(point -> 'coordinates') = 'array', false)),
  primary key (stop_id, position)
);
comment on table public.stop_entry_point is
  'A station''s entrances: where each is and which bound it serves. Written only by private.apply_draft.';

alter table public.stop_entry_point enable row level security;
-- Every API role is named: the project's defaults still give service_role everything on a new table.
revoke all on table public.stop_entry_point from public, anon, authenticated, service_role;
grant select on table public.stop_entry_point to anon, authenticated;

-- As stop: anyone reads an approved station's, editors read all.
create policy stop_entry_point_read_approved on public.stop_entry_point
  for select to anon, authenticated
  using (exists (select 1 from public.stop s
                 where s.id = stop_entry_point.stop_id and s.status = 'approved'));
create policy stop_entry_point_read_editor on public.stop_entry_point
  for select to authenticated
  using ((select private.is_editor()));

-- Which bounds a line's entrances may have.
create function private.entry_bound_fits(p_line text, p_bound text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(case
    when p_line in ('LRT-1', 'MRT-3') then p_bound in ('Northbound', 'Southbound', 'Both')
    when p_line = 'LRT-2' then p_bound in ('Eastbound', 'Westbound', 'Both')
    when p_line = 'PRFS' then p_bound = 'Both'
    else false end, false);
$$;
revoke all on function private.entry_bound_fits(text, text) from public, anon, authenticated, service_role;

-- ------------------------------------------------- functions already there, edited
-- Each is whole, as schema/snapshot.sql has it but for the edit named. Grants are kept.

-- The two keys' shape, when they are there.
create or replace function private.payload_ok(p_kind text, p jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare
  e jsonb;
  l jsonb;
begin
  if jsonb_typeof(p) is distinct from 'object' or (p -> 'version') is distinct from '1'::jsonb then
    return false;
  end if;
  if p_kind = 'route' then
    if jsonb_typeof(p -> 'route') is distinct from 'object'
       or jsonb_typeof(p -> 'directions') is distinct from 'array' then
      return false;
    end if;
    for e in select * from jsonb_array_elements(p -> 'directions') loop
      if jsonb_typeof(e) is distinct from 'object' or not private.uuid_ok(e -> 'id')
         or jsonb_typeof(e -> 'links') is distinct from 'array' then
        return false;
      end if;
      for l in select * from jsonb_array_elements(e -> 'links') loop
        if not private.link_ok(l, 'stop_id') then
          return false;
        end if;
      end loop;
    end loop;
  elsif p_kind = 'hotspot' then
    if jsonb_typeof(p -> 'stop') is distinct from 'object'
       or jsonb_typeof(p -> 'links') is distinct from 'array' then
      return false;
    end if;
    for l in select * from jsonb_array_elements(p -> 'links') loop
      if not private.link_ok(l, 'route_variant_id') then
        return false;
      end if;
    end loop;
    -- Both optional: a studio from before them sends neither.
    if (p -> 'stop') ? 'bound'
       and jsonb_typeof(p -> 'stop' -> 'bound') not in ('string', 'null') then
      return false;
    end if;
    if p ? 'entry_points' then
      if jsonb_typeof(p -> 'entry_points') is distinct from 'array' then
        return false;
      end if;
      for e in select * from jsonb_array_elements(p -> 'entry_points') loop
        if jsonb_typeof(e) is distinct from 'object'
           or jsonb_typeof(e -> 'bound') is distinct from 'string'
           or jsonb_typeof(e -> 'point' -> 'coordinates' -> 0) is distinct from 'number'
           or jsonb_typeof(e -> 'point' -> 'coordinates' -> 1) is distinct from 'number' then
          return false;
        end if;
      end loop;
    end if;
  else
    return false;
  end if;
  return true;
end;
$$;

-- Both, as unpublishing and the studio's conflict check read a published box.
create or replace function private.payload_of(p_kind text, p_subject_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case p_kind
    when 'route' then (
      select jsonb_build_object(
        'version', 1,
        'route', jsonb_build_object(
          'signboard', r.signboard, 'mode', r.mode, 'fare_note', r.fare_note, 'via', r.via,
          'head_stop_id', r.head_stop_id, 'tail_stop_id', r.tail_stop_id, 'is_loop', r.is_loop),
        'route_code', r.route_code,
        'directions', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', v.id, 'reversed', v.reversed, 'direction_name', v.direction_name,
            'origin_terminal', v.origin_terminal, 'destination_terminal', v.destination_terminal,
            'control_points', v.control_points, 'segments', v.segments, 'shape', v.shape,
            'overview', v.overview, 'confidence', v.confidence, 'borrowed_from', v.borrowed_from,
            'borrowed_part', v.borrowed_part, 'borrowed_m', v.borrowed_m,
            'signboards', to_jsonb(v.signboards),
            'links', coalesce((
              select jsonb_agg(jsonb_build_object('stop_id', l.stop_id, 'stop_sequence', l.stop_sequence)
                               order by l.stop_id)
              from public.route_stop l where l.route_variant_id = v.id), '[]'::jsonb))
            order by v.reversed, v.id)
          from public.route_variant v where v.route_id = r.id), '[]'::jsonb))
      from public.route r where r.id = p_subject_id)
    when 'hotspot' then (
      select jsonb_build_object(
        'version', 1,
        'stop', jsonb_build_object(
          'name', s.name, 'informal', s.informal, 'aliases', to_jsonb(s.aliases), 'kind', s.kind,
          'note', s.note, 'area', s.area, 'point', s.point, 'line', s.line, 'bound', s.bound),
        'entry_points', coalesce((
          select jsonb_agg(jsonb_build_object('bound', e.bound, 'point', e.point) order by e.position)
          from public.stop_entry_point e where e.stop_id = s.id), '[]'::jsonb),
        'links', coalesce((
          select jsonb_agg(jsonb_build_object('route_variant_id', l.route_variant_id,
                                              'stop_sequence', l.stop_sequence)
                           order by l.route_variant_id)
          from public.route_stop l where l.stop_id = s.id), '[]'::jsonb))
      from public.stop s where s.id = p_subject_id)
  end;
$$;

-- Writes both with the hotspot.
create or replace function private.apply_draft(p_draft uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d public.draft;
  r jsonb;
  dir jsonb;
  link jsonb;
  current_revision bigint;
  existing uuid[];
  dir_ids uuid[];
  written uuid[];
  c text;
  -- Who the published columns name: the draft's maker, else (a draft whose
  -- maker's account is gone) the editor publishing it; and whoever saved it last.
  publisher uuid;
  saver uuid;
begin
  perform private.require_editor();

  select * into d from public.draft where id = p_draft for update;
  if not found then
    -- Approved or discarded already: a retry after a lost answer lands here.
    return jsonb_build_object('code', 'no_draft');
  end if;
  if not private.payload_ok(d.kind, d.payload) then
    return jsonb_build_object('code', 'bad_payload');
  end if;
  publisher := coalesce(d.editor_id, (select auth.uid()));
  saver := coalesce(d.last_saved_by, d.editor_id);

  -- Every row this approval writes or its triggers touch, locked in the
  -- header's order before anything is written. The subject's lock is the
  -- conflict check's: a take-down or another approval of it waits for this
  -- transaction, or this for it.
  if d.kind = 'route' then
    select array_agg((e ->> 'id')::uuid) into dir_ids
    from jsonb_array_elements(d.payload -> 'directions') e;
    -- The route, and the routes whose directions borrow from its own (an
    -- emptied direction clears their borrow, bumping their revision).
    perform private.lock_rows(
      array[d.subject_id] || array(
        select distinct v.route_id from public.route_variant v
        where v.borrowed_from = any(coalesce(dir_ids, '{}'::uuid[]))),
      null);
    -- Then its hotspots: linked now, linked by the payload, its ends.
    perform private.lock_rows(null, array(
      select l.stop_id from public.route_stop l
      join public.route_variant v on v.id = l.route_variant_id
      where v.route_id = d.subject_id
      union
      select (l ->> 'stop_id')::uuid
      from jsonb_array_elements(d.payload -> 'directions') e, jsonb_array_elements(e -> 'links') l
      union
      select unnest(array[r0.head_stop_id, r0.tail_stop_id]) from public.route r0 where r0.id = d.subject_id
      union
      select (d.payload -> 'route' ->> k)::uuid from unnest(array['head_stop_id', 'tail_stop_id']) k
      where jsonb_typeof(d.payload -> 'route' -> k) = 'string'));
  else
    -- The routes of its links now and in the payload, then the hotspot.
    perform private.lock_rows(
      array(
        select v.route_id from public.route_stop l
        join public.route_variant v on v.id = l.route_variant_id
        where l.stop_id = d.subject_id
        union
        select v.route_id from public.route_variant v
        where v.id in (select (l ->> 'route_variant_id')::uuid from jsonb_array_elements(d.payload -> 'links') l)),
      array[d.subject_id]);
  end if;

  if d.is_new then
    if d.kind = 'route' then
      if exists (select 1 from public.route where id = d.subject_id) then
        return jsonb_build_object('code', 'subject_exists');
      end if;
    else
      if exists (select 1 from public.stop where id = d.subject_id) then
        return jsonb_build_object('code', 'subject_exists');
      end if;
    end if;
  elsif d.kind = 'route' then
    select revision into current_revision from public.route where id = d.subject_id;
    if not found then
      return jsonb_build_object('code', 'subject_gone');
    end if;
    if current_revision is distinct from d.base_revision then
      return jsonb_build_object('code', 'conflict', 'current_revision', current_revision);
    end if;
  else
    select revision into current_revision from public.stop where id = d.subject_id;
    if not found then
      return jsonb_build_object('code', 'subject_gone');
    end if;
    if current_revision is distinct from d.base_revision then
      return jsonb_build_object('code', 'conflict', 'current_revision', current_revision);
    end if;
  end if;

  if d.kind = 'route' then
    r := d.payload -> 'route';
    if r is null or jsonb_typeof(d.payload -> 'directions') <> 'array' then
      return jsonb_build_object('code', 'bad_payload');
    end if;

    -- The payload is the whole route: every direction row it has must be in
    -- it. The base check means the set is what the drafter saw, so a missing
    -- id is a malformed draft, not a delete request.
    select array_agg(id) into existing from public.route_variant where route_id = d.subject_id;
    if coalesce(existing, '{}'::uuid[]) <> coalesce(dir_ids, '{}'::uuid[])
       and not coalesce(existing, '{}'::uuid[]) <@ coalesce(dir_ids, '{}'::uuid[]) then
      return jsonb_build_object('code', 'payload_incomplete');
    end if;
    if exists (
      select 1 from public.route_variant v
      where v.id = any(coalesce(dir_ids, '{}'::uuid[])) and v.route_id <> d.subject_id
    ) then
      return jsonb_build_object('code', 'direction_elsewhere');
    end if;

    if d.is_new then
      insert into public.route (
        id, owner_id, signboard, mode, fare_note, via, head_stop_id, tail_stop_id, is_loop, status,
        published_at, published_by, last_saved_at, last_saved_by
      )
      values (
        d.subject_id,
        (select auth.uid()),
        r ->> 'signboard',
        (r ->> 'mode')::public.transport_mode,
        r ->> 'fare_note',
        r ->> 'via',
        (r ->> 'head_stop_id')::uuid,
        (r ->> 'tail_stop_id')::uuid,
        coalesce((r ->> 'is_loop')::boolean, false),
        'approved',
        now(), publisher, d.updated_at, saver
      );
    else
      update public.route set
        signboard = r ->> 'signboard',
        mode = (r ->> 'mode')::public.transport_mode,
        fare_note = r ->> 'fare_note',
        via = r ->> 'via',
        head_stop_id = case when (r ->> 'is_loop')::boolean then null else (r ->> 'head_stop_id')::uuid end,
        tail_stop_id = case when (r ->> 'is_loop')::boolean then null else (r ->> 'tail_stop_id')::uuid end,
        status = 'approved',
        published_at = now(),
        published_by = publisher,
        last_saved_at = d.updated_at,
        last_saved_by = saver
      where id = d.subject_id;
    end if;

    for dir in select * from jsonb_array_elements(d.payload -> 'directions') loop
      insert into public.route_variant (
        id, route_id, owner_id, direction_name, origin_terminal, destination_terminal,
        control_points, segments, shape, overview, confidence, reversed,
        borrowed_from, borrowed_part, borrowed_m, signboards
      ) values (
        (dir ->> 'id')::uuid,
        d.subject_id,
        (select auth.uid()),
        dir ->> 'direction_name',
        dir ->> 'origin_terminal',
        dir ->> 'destination_terminal',
        coalesce(dir -> 'control_points', '[]'::jsonb),
        coalesce(dir -> 'segments', '[]'::jsonb),
        -- jsonb 'null' is not SQL null: an emptied slot is SQL NULL as the
        -- live writes store it.
        nullif(dir -> 'shape', 'null'::jsonb),
        nullif(dir -> 'overview', 'null'::jsonb),
        coalesce(dir ->> 'confidence', 'drawn')::public.route_confidence,
        coalesce((dir ->> 'reversed')::boolean, false),
        (dir ->> 'borrowed_from')::uuid,
        dir ->> 'borrowed_part',
        (dir ->> 'borrowed_m')::float8,
        private.text_list(dir -> 'signboards')
      )
      on conflict (id) do update set
        direction_name = excluded.direction_name,
        origin_terminal = excluded.origin_terminal,
        destination_terminal = excluded.destination_terminal,
        control_points = excluded.control_points,
        segments = excluded.segments,
        shape = excluded.shape,
        overview = excluded.overview,
        confidence = excluded.confidence,
        reversed = excluded.reversed,
        borrowed_from = excluded.borrowed_from,
        borrowed_part = excluded.borrowed_part,
        borrowed_m = excluded.borrowed_m,
        signboards = excluded.signboards;

      -- Only the links that differ are written: each link write bumps its
      -- hotspot's revision, so rewriting an unchanged one would make every
      -- draft of that hotspot answer conflict for nothing. A hotspot listed
      -- twice is refused, as the primary key refused it when every link was
      -- rewritten; raised, so the handler undoes what was already written.
      if exists (
        select 1 from jsonb_array_elements(dir -> 'links') l
        group by (l ->> 'stop_id')::uuid having count(*) > 1
      ) then
        raise exception 'A hotspot is listed twice in one direction.'
          using errcode = 'unique_violation', constraint = 'route_stop_pkey';
      end if;
      delete from public.route_stop s
      where s.route_variant_id = (dir ->> 'id')::uuid
        and not exists (
          select 1 from jsonb_array_elements(dir -> 'links') l
          where (l ->> 'stop_id')::uuid = s.stop_id
            and (l ->> 'stop_sequence')::integer = s.stop_sequence);
      insert into public.route_stop (route_variant_id, stop_id, stop_sequence)
      select (dir ->> 'id')::uuid, (l ->> 'stop_id')::uuid, (l ->> 'stop_sequence')::integer
      from jsonb_array_elements(dir -> 'links') l
      where not exists (
        select 1 from public.route_stop s
        where s.route_variant_id = (dir ->> 'id')::uuid
          and s.stop_id = (l ->> 'stop_id')::uuid
          and s.stop_sequence = (l ->> 'stop_sequence')::integer);

      -- An emptied direction forgets who borrowed it, as deleteDirection does.
      if coalesce(dir -> 'shape', 'null'::jsonb) = 'null'::jsonb then
        update public.route_variant
        set borrowed_from = null, borrowed_part = null, borrowed_m = null
        where borrowed_from = (dir ->> 'id')::uuid;
      end if;
    end loop;

    -- Every direction emptied is how the editor deletes the route's last
    -- line: as deleteDirection does, the route comes down — taken_down, so
    -- the log records it and its ends stop counting — not approved empty.
    if not exists (
      select 1 from public.route_variant
      where route_id = d.subject_id and shape is not null
    ) then
      update public.route set status = 'taken_down' where id = d.subject_id;
    end if;

  else  -- hotspot
    r := d.payload -> 'stop';
    if r is null or jsonb_typeof(d.payload -> 'links') is distinct from 'array' then
      return jsonb_build_object('code', 'bad_payload');
    end if;

    if d.is_new then
      insert into public.stop (
        id, owner_id, name, point, kind, area, note, informal, aliases, line, bound, status,
        published_at, published_by, last_saved_at, last_saved_by
      )
      values (
        d.subject_id,
        (select auth.uid()),
        r ->> 'name',
        nullif(r -> 'point', 'null'::jsonb),
        coalesce(r ->> 'kind', 'hintuan')::public.stop_kind,
        nullif(r -> 'area', 'null'::jsonb),
        r ->> 'note',
        r ->> 'informal',
        private.text_list(r -> 'aliases'),
        r ->> 'line',
        r ->> 'bound',
        'approved',
        now(), publisher, d.updated_at, saver
      );
    else
      update public.stop set
        name = r ->> 'name',
        point = nullif(r -> 'point', 'null'::jsonb),
        kind = coalesce(r ->> 'kind', 'hintuan')::public.stop_kind,
        area = nullif(r -> 'area', 'null'::jsonb),
        note = r ->> 'note',
        informal = r ->> 'informal',
        aliases = private.text_list(r -> 'aliases'),
        line = r ->> 'line',
        -- Left out, it stays: a studio from before bounds must not clear one.
        bound = case when r ? 'bound' then r ->> 'bound' else bound end,
        status = 'approved',
        published_at = now(),
        published_by = publisher,
        last_saved_at = d.updated_at,
        last_saved_by = saver
      where id = d.subject_id;
    end if;

    -- Left out, they stay, as the bound does.
    if d.payload ? 'entry_points' then
      delete from public.stop_entry_point where stop_id = d.subject_id;
      insert into public.stop_entry_point (stop_id, position, bound, point)
      select d.subject_id, e.n::smallint, e.v ->> 'bound', e.v -> 'point'
      from jsonb_array_elements(d.payload -> 'entry_points') with ordinality e(v, n);
    end if;
    -- Asked whether they were sent or not: the line may be what changed.
    if exists (
      select 1 from public.stop_entry_point e join public.stop s on s.id = e.stop_id
      where s.id = d.subject_id and not private.entry_bound_fits(s.line, e.bound)
    ) then
      raise exception 'An entry point does not fit its station''s line.'
        using errcode = 'check_violation', constraint = 'stop_entry_point_fits_line';
    end if;

    -- As for a route: only the links that differ, so an unchanged link
    -- bumps no route's revision.
    if exists (
      select 1 from jsonb_array_elements(d.payload -> 'links') l
      group by (l ->> 'route_variant_id')::uuid having count(*) > 1
    ) then
      raise exception 'A direction is listed twice for one hotspot.'
        using errcode = 'unique_violation', constraint = 'route_stop_pkey';
    end if;
    delete from public.route_stop s
    where s.stop_id = d.subject_id
      and not exists (
        select 1 from jsonb_array_elements(d.payload -> 'links') l
        where (l ->> 'route_variant_id')::uuid = s.route_variant_id
          and (l ->> 'stop_sequence')::integer = s.stop_sequence);
    insert into public.route_stop (route_variant_id, stop_id, stop_sequence)
    select (l ->> 'route_variant_id')::uuid, d.subject_id, (l ->> 'stop_sequence')::integer
    from jsonb_array_elements(d.payload -> 'links') l
    where not exists (
      select 1 from public.route_stop s
      where s.stop_id = d.subject_id
        and s.route_variant_id = (l ->> 'route_variant_id')::uuid
        and s.stop_sequence = (l ->> 'stop_sequence')::integer);
  end if;

  delete from public.draft where id = d.id;
  return jsonb_build_object('code', 'approved');
exception
  when check_violation or unique_violation or foreign_key_violation then
    get stacked diagnostics c = constraint_name;
    return private.refusal(c);
  -- A cast that fails means the payload is not what the studio writes:
  -- bad_payload, not a bare error.
  when invalid_text_representation or numeric_value_out_of_range
       or invalid_parameter_value or invalid_datetime_format or not_null_violation then
    return jsonb_build_object('code', 'bad_payload');
  when deadlock_detected or lock_not_available then
    return jsonb_build_object('code', 'busy');
end;
$$;

-- Keeping a draft after a conflict takes the box's links as they are now only if its bound is too.
create or replace function public.refresh_draft_base(p_draft uuid, p_revision integer, p_base_revision bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare d public.draft; live_revision bigint; s public.stop; p jsonb; links jsonb;
begin
  perform private.require_editor();
  select * into d from public.draft where id = p_draft for update;
  if not found then return jsonb_build_object('code', 'no_draft'); end if;
  -- The maker's own, or a maker-less draft (its maker's account is gone): the same rule as
  -- save_draft and draft_update.
  if d.editor_id is not null and d.editor_id is distinct from (select auth.uid()) then
    return jsonb_build_object('code', 'not_your_draft');
  end if;
  if p_revision is null or d.revision <> p_revision then
    return jsonb_build_object('code', 'revision_mismatch', 'current_revision', d.revision);
  end if;
  if d.is_new then return jsonb_build_object('code', 'subject_exists'); end if;
  if d.kind = 'route' then
    perform private.lock_rows(array[d.subject_id], null);
    select revision into live_revision from public.route where id = d.subject_id;
  else
    perform private.lock_rows(null, array[d.subject_id]);
    select * into s from public.stop where id = d.subject_id;
    live_revision := s.revision;
  end if;
  if live_revision is null then return jsonb_build_object('code', 'subject_gone'); end if;
  if p_base_revision is null or live_revision <> p_base_revision then
    return jsonb_build_object('code', 'conflict', 'current_revision', live_revision);
  end if;
  p := d.payload;
  -- The hotspot's row lock holds its links still: every link write locks the
  -- hotspot first (0022's lock order).
  if d.kind = 'hotspot' and private.payload_ok('hotspot', p)
     and nullif(p -> 'stop' -> 'area', 'null'::jsonb) is not distinct from s.area
     and (p -> 'stop' ->> 'line') is not distinct from s.line
     -- A draft that changes the bound has its own links, worked out for it.
     and (not (p -> 'stop') ? 'bound' or (p -> 'stop' ->> 'bound') is not distinct from s.bound) then
    if coalesce(p -> 'stop' ->> 'kind', 'hintuan') = 'terminal' then
      -- The directions the editor ticked, from the draft (an ikot is never
      -- ticked), then the ikot that pass it now.
      select coalesce(jsonb_agg(l order by l ->> 'route_variant_id'), '[]'::jsonb) into links
      from jsonb_array_elements(p -> 'links') l
      where not exists (
        select 1 from public.route_variant v join public.route r on r.id = v.route_id
        where v.id = (l ->> 'route_variant_id')::uuid and r.is_loop);
      select links || coalesce(jsonb_agg(
               jsonb_build_object('route_variant_id', k.route_variant_id, 'stop_sequence', k.stop_sequence)
               order by k.route_variant_id), '[]'::jsonb) into links
      from public.route_stop k
      join public.route_variant v on v.id = k.route_variant_id
      join public.route r on r.id = v.route_id
      where k.stop_id = d.subject_id and r.is_loop;
    else
      select coalesce(jsonb_agg(
               jsonb_build_object('route_variant_id', k.route_variant_id, 'stop_sequence', k.stop_sequence)
               order by k.route_variant_id), '[]'::jsonb) into links
      from public.route_stop k
      where k.stop_id = d.subject_id;
    end if;
    p := jsonb_set(p, '{links}', links);
  end if;
  update public.draft set base_revision = live_revision, status = 'draft', submitted_at = null, payload = p
    where id = p_draft returning * into d;
  return jsonb_build_object('code', 'ok', 'draft', row_to_json(d));
exception when deadlock_detected or lock_not_available or query_canceled then
  return jsonb_build_object('code', 'busy');
end $$;
-- <<< supabase/migrations/20261223100000_box_bound_and_entry_points.sql

-- 3. After: the new table is read as stop is and written by no API role, and no box took a bound.
do $$
declare
  r text;
begin
  if not (select relrowsecurity from pg_class where oid = 'public.stop_entry_point'::regclass)
     or (select count(*) from pg_policy where polrelid = 'public.stop_entry_point'::regclass and polcmd = 'r') <> 2
     or (select count(*) from pg_policy where polrelid = 'public.stop_entry_point'::regclass) <> 2 then
    raise exception 'box_bound_and_entry_points: row security is not as written. Nothing was changed.';
  end if;
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    if has_table_privilege(r, 'public.stop_entry_point', 'insert, update, delete, truncate') then
      raise exception 'box_bound_and_entry_points: % may write the entry points. Nothing was changed.', r;
    end if;
  end loop;
  if has_function_privilege('anon', 'public.refresh_draft_base(uuid, integer, bigint)', 'execute')
     or has_function_privilege('authenticated', 'private.apply_draft(uuid)', 'execute') then
    raise exception 'box_bound_and_entry_points: a function it replaced is open to more than before. Nothing was changed.';
  end if;
  if exists (select 1 from public.stop where bound is not null) then
    raise exception 'box_bound_and_entry_points: a box took a bound. Nothing was changed.';
  end if;
end $$;

-- 4. The ledger row, once.
insert into supabase_migrations.schema_migrations (version, name, statements)
select greatest(to_char(now() at time zone 'utc', 'YYYYMMDDHH24MISS'),
                (select (max(version)::bigint + 1)::text from supabase_migrations.schema_migrations
                 where version ~ '^[0-9]{14}$')),
       'box_bound_and_entry_points', '{}'
where not exists (select 1 from supabase_migrations.schema_migrations where name = 'box_bound_and_entry_points');

commit;
