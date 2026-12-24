-- Para — undo 20261224100000_signboard_library.sql on the live project.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it. One transaction: both
-- tables, their rules and their two functions go, and so does the ledger row. No route changes: a
-- direction's own list of file names, and the files, stay as they are. Refuses, changing nothing,
-- while the library holds a signboard: their names and hotspots are nowhere else. To drop them
-- anyway, take the old ones out with 20261224110000_old_signboards_revert.sql and delete the rest
-- first, knowing they are lost. Safe to run twice.

begin;

do $$
begin
  -- Nested, not one condition: PL/pgSQL plans a whole condition at once, and on a second run the
  -- table it reads is gone.
  if to_regclass('public.signboard') is not null then
    -- Held to the drop, so no signboard can be saved between the test and the drop.
    lock table public.signboard in access exclusive mode;
    if exists (select 1 from public.signboard) then
      raise exception 'signboard_library revert: the library holds signboards. Nothing was changed.';
    end if;
  end if;
end $$;

drop function if exists public.save_signboard(text, uuid[], uuid[], uuid, text, text);
drop table if exists public.signboard_stop;
drop table if exists public.signboard;
drop function if exists private.signboard_file_once();

delete from supabase_migrations.schema_migrations where name = 'signboard_library';

commit;
