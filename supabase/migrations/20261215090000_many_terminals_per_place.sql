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
