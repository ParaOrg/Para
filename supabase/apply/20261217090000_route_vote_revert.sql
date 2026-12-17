-- Para — undo 20261217090000_route_vote.sql on the live project.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it. One transaction: the
-- table, the schema vote and its function, the counts and the role vote_sender go, and so does
-- the ledger row. Refuses, changing nothing, while the table holds a vote: the votes are
-- commuters' own, and the published map's counts come from them. To drop them anyway, delete the
-- rows first, knowing they are lost. Safe to run twice. Afterwards remove the Worker's secret
-- VOTE_DATABASE_URL (workers/site/README.md): votes then answer unavailable.

begin;

do $$
begin
  -- Nested, not one condition: PL/pgSQL plans a whole condition at once, and on a second run the
  -- table it reads is gone.
  if to_regclass('public.route_vote') is not null then
    -- Held to the drop, so no vote can be saved between the test and the drop.
    lock table public.route_vote in access exclusive mode;
    if exists (select 1 from public.route_vote) then
      raise exception 'route_vote revert: the table holds votes. Nothing was changed.';
    end if;
  end if;
end $$;

drop function if exists public.route_vote_counts();
drop schema if exists vote cascade;
drop table if exists public.route_vote;
drop role if exists vote_sender;

delete from supabase_migrations.schema_migrations where name = 'route_vote';

commit;
