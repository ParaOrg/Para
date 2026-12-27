-- Para — undo 20261215090000_many_terminals_per_place.sql on the live project.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it. One transaction: the
-- index stop_terminal_place_unique comes back as 0018 made it, private.refusal() maps it to
-- terminal_place_taken again as 0022 wrote it, and the ledger row goes. Refuses, changing nothing,
-- while two approved terminals share a place, and names those places: take one of each down, or
-- give it another informal name, first. Safe to run twice.

begin;

-- Held to the index's build, so no terminal can be saved at a taken place in between.
lock table public.stop in share mode;

do $$
declare
  shared text := (
    select string_agg(format('%s (%s)', place, terminals), '; ' order by place)
    from (select lower(coalesce(nullif(btrim(informal), ''), name)) as place,
                 string_agg(name, ', ' order by name) as terminals
          from public.stop
          where kind = 'terminal' and status = 'approved'
          group by 1
          having count(*) > 1) s);
begin
  if shared is not null then
    raise exception 'many_terminals_per_place revert: two or more approved terminals share a place: %. Nothing was changed.', shared;
  end if;
end $$;

create unique index if not exists stop_terminal_place_unique
  on public.stop (lower(coalesce(nullif(btrim(informal), ''), name)))
  where kind = 'terminal' and status = 'approved';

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
    when 'stop_terminal_place_unique' then 'terminal_place_taken'
    when 'route_variant_one_per_direction' then 'direction_clash'
    when 'route_approved_ends' then 'blocked'
    when 'stop_takedown_guard' then 'blocked'
    when 'route_loop_fixed' then 'refused'
    when 'route_variant_loop_one_way' then 'refused'
    else 'refused'
  end);
end;
$$;

delete from supabase_migrations.schema_migrations where name = 'many_terminals_per_place';

commit;
