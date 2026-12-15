-- Para — apply 20261215090000_many_terminals_per_place.sql to the live project, in one run.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it once. One transaction: it
-- checks the migration has not run and the project is as it expects, applies
-- supabase/migrations/20261215090000_many_terminals_per_place.sql (copied below unchanged), checks
-- the result, and writes the ledger row. If any check fails it raises, and nothing at all is
-- changed, ledger included. A second run stops at step 1 and changes nothing. Afterwards:
-- 20261215090000_many_terminals_per_place_check.sql. Undo:
-- 20261215090000_many_terminals_per_place_revert.sql.
--
-- Drops one index and replaces one function (private.refusal, same signature and grants, one
-- line fewer). No table, rule or row changes. The drop holds `stop` for a moment; the public map
-- reads published files, not the database, so commuters see nothing.

begin;

-- 1. Before: this has not run, the index is 0018's, and refusal() is 0022's, mapping it. The
--    function's text without that one line is kept for step 2.
do $$
declare
  def text := (select pg_get_indexdef(i.indexrelid) from pg_index i
               where i.indexrelid = to_regclass('public.stop_terminal_place_unique')
                 and i.indrelid = 'public.stop'::regclass and i.indisunique);
  src text := (select prosrc from pg_proc where oid = 'private.refusal(text)'::regprocedure);
  kept text;
begin
  if exists (select 1 from supabase_migrations.schema_migrations where name = 'many_terminals_per_place') then
    raise exception 'many_terminals_per_place: already applied. Nothing was changed.';
  end if;
  if def is null then
    raise exception 'many_terminals_per_place: public.stop has no unique index stop_terminal_place_unique (dropped already?). Nothing was changed.';
  end if;
  if position('informal' in def) = 0 or position('''terminal''' in def) = 0
     or position('''approved''' in def) = 0 then
    raise exception 'many_terminals_per_place: stop_terminal_place_unique is %, not 0018''s. Nothing was changed.', def;
  end if;
  kept := replace(src, E'    when ''stop_terminal_place_unique'' then ''terminal_place_taken''\n', '');
  if private.refusal('stop_terminal_place_unique') ->> 'code' is distinct from 'terminal_place_taken'
     or kept = src then
    raise exception 'many_terminals_per_place: private.refusal() is not as 0022 wrote it. Nothing was changed.';
  end if;
  perform set_config('para.refusal_kept', kept, true);
end $$;

-- >>> supabase/migrations/20261215090000_many_terminals_per_place.sql, unchanged
-- Para — many_terminals_per_place: a place may have many terminals
--
-- A place is every hotspot sharing one informal name ("Cubao"). Since 0014
-- (made partial by 0018) stop_terminal_place_unique has held a place to one
-- approved terminal. On the ground a place often has several, each with its
-- own name ("EJeep Cubao Terminal", "Cubao Mercury"), and the owner decided
-- on 2026-12-15 that each may be drawn as its own terminal. So the index goes,
-- and with it the only way the database refused a second terminal at a place.
--
-- private.refusal() is the same as 0022 wrote it but for one line: the
-- mapping of that index to terminal_place_taken, which nothing can raise
-- now. Its grants, volatility and pinned path are kept (create or replace
-- keeps a function's privileges).
--
-- The studio still refuses a second terminal at a place in the browser until
-- its own change lifts that, so on its own this changes nothing an editor
-- sees. Routes, directions, links and every saved row are untouched.
--
-- Written, not applied: the owner applies it, as postgres, from
-- supabase/apply/20261215090000_many_terminals_per_place_apply.sql. Undo:
-- supabase/apply/20261215090000_many_terminals_per_place_revert.sql, which
-- refuses while two approved terminals share a place.

drop index if exists public.stop_terminal_place_unique;

-- Map a raised constraint to a refusal code. Guard triggers (0018) carry
-- their names as `constraint` on errcode 23514, the unique indexes theirs on
-- 23505.
create or replace function private.refusal(c text)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
begin
  return jsonb_build_object('code', case c
    when 'route_ends_unique' then 'ends_taken'
    when 'route_loop_unique' then 'loop_taken'
    when 'route_variant_one_per_direction' then 'direction_clash'
    when 'route_approved_ends' then 'blocked'
    when 'stop_takedown_guard' then 'blocked'
    when 'route_loop_fixed' then 'refused'
    when 'route_variant_loop_one_way' then 'refused'
    else 'refused'
  end);
end;
$$;
-- <<< supabase/migrations/20261215090000_many_terminals_per_place.sql

-- 2. After: no unique index on stop but its key, and refusal() is the same function but for the
--    one line: same text otherwise, immutable, no definer, path pinned, run by no API role, and
--    every other constraint still maps to its code.
do $$
declare
  fn constant regprocedure := 'private.refusal(text)'::regprocedure;
  extra text := (select string_agg(indexrelid::regclass::text, ', ') from pg_index
                 where indrelid = 'public.stop'::regclass and indisunique and not indisprimary);
begin
  if to_regclass('public.stop_terminal_place_unique') is not null or extra is not null then
    raise exception 'many_terminals_per_place: stop still has a unique index (%). Nothing was changed.',
      coalesce(extra, 'stop_terminal_place_unique');
  end if;
  if not exists (select 1 from pg_proc
                 where oid = fn and prosrc = current_setting('para.refusal_kept', true)
                   and provolatile = 'i' and not prosecdef
                   and proconfig = array['search_path=""']) then
    raise exception 'many_terminals_per_place: private.refusal() is not 0022''s without the terminal line. Nothing was changed.';
  end if;
  if has_function_privilege('public', fn, 'execute') or has_function_privilege('anon', fn, 'execute')
     or has_function_privilege('authenticated', fn, 'execute') then
    raise exception 'many_terminals_per_place: private.refusal()''s grants changed. Nothing was changed.';
  end if;
  if private.refusal('stop_terminal_place_unique') ->> 'code' <> 'refused'
     or private.refusal('route_ends_unique') ->> 'code' <> 'ends_taken'
     or private.refusal('route_loop_unique') ->> 'code' <> 'loop_taken'
     or private.refusal('route_variant_one_per_direction') ->> 'code' <> 'direction_clash'
     or private.refusal('route_approved_ends') ->> 'code' <> 'blocked'
     or private.refusal('stop_takedown_guard') ->> 'code' <> 'blocked' then
    raise exception 'many_terminals_per_place: private.refusal() maps a constraint to the wrong code. Nothing was changed.';
  end if;
end $$;

-- 3. The ledger row, once.
insert into supabase_migrations.schema_migrations (version, name, statements)
select greatest(to_char(now() at time zone 'utc', 'YYYYMMDDHH24MISS'),
                (select (max(version)::bigint + 1)::text from supabase_migrations.schema_migrations
                 where version ~ '^[0-9]{14}$')),
       'many_terminals_per_place', '{}'
where not exists (select 1 from supabase_migrations.schema_migrations where name = 'many_terminals_per_place');

commit;
