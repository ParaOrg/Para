-- Para — undo 20261201090000_osm_route_link.sql on the live project.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it. One transaction: the
-- table, its rules and its index go, and so does the ledger row. Refuses, changing nothing, while
-- the table holds a link: the links are the only record of which OSM route each Para route came
-- from. To drop them anyway, delete the rows first, knowing they are lost. Safe to run twice.

begin;

do $$
begin
  if to_regclass('public.osm_route_link') is not null
     and exists (select 1 from public.osm_route_link) then
    raise exception 'osm_route_link revert: the table holds links. Nothing was changed.';
  end if;
end $$;

drop table if exists public.osm_route_link;

delete from supabase_migrations.schema_migrations where name = 'osm_route_link';

commit;
