-- Para — publish_reader, the nightly publish's read-only login
--
-- Commuters read published files, never the database (ADR 0001). The publish still reads the map
-- tables with the publishable key, so those tables answer anyone. This gives the publish a way in
-- of its own, so that 20261224090100_close_map_reads can shut the open one.
--
-- publish_reader may read the columns the files are made of, and no other: no owner, publisher or
-- saver, no control points or segments, no draft, no contributor. Its row security policies leave
-- it the published rows: approved routes and hotspots, their directions, links and entrances, and
-- the takedowns still in force. A policy that looks at another table sees it as publish_reader
-- does, so a direction is there exactly when its route is. It writes nothing.
--
-- The columns are the ones in scripts/publish/map-columns.mjs. A new column the publish reads
-- needs a migration that grants it here first; the publish refuses to run while the role may read
-- anything beyond that list (scripts/publish/read-postgres.mjs).
--
-- It changes nothing for anyone else: no grant or policy that is there today is touched.
--
-- No password in this file. The owner sets it once, in the SQL editor:
--   alter role publish_reader with password '<long random password>';
-- Until then the role cannot log in.
--
-- Written, not applied: the owner applies it, as postgres, from
-- supabase/apply/20261224090000_publish_reader_apply.sql, following
-- .scratch/close-database-reads/spec.md. Undo: supabase/apply/20261224090000_publish_reader_revert.sql.

-- Roles belong to the server, not the database: on one that has it already (a second database of
-- the checks), it is only made what it should be.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'publish_reader') then
    create role publish_reader;
  end if;
end $$;
alter role publish_reader with login nocreatedb nocreaterole noinherit connection limit 5;
-- A hung read gives up its connection. Read-only is the default, not the guard: the guard is that
-- no write is granted.
alter role publish_reader set default_transaction_read_only = on;
alter role publish_reader set statement_timeout = '60s';

grant usage on schema public to publish_reader;

grant select (id, revision, signboard, route_code, long_name, mode, fare_note, head_stop_id,
  tail_stop_id, via, is_loop) on table public.route to publish_reader;
grant select (id, route_id, direction_name, origin_terminal, destination_terminal, shape,
  confidence, reversed, signboards) on table public.route_variant to publish_reader;
grant select (id, revision, name, informal, aliases, kind, point, area, note, created_at, line,
  bound) on table public.stop to publish_reader;
grant select (route_variant_id, stop_id, stop_sequence) on table public.route_stop to publish_reader;
grant select (stop_id, position, bound, point) on table public.stop_entry_point to publish_reader;
grant select (kind, subject_id, put_back_at) on table public.takedown to publish_reader;

create policy publish_reader_read on public.route
  for select to publish_reader using (status = 'approved');
create policy publish_reader_read on public.route_variant
  for select to publish_reader using (route_id in (select r.id from public.route r));
create policy publish_reader_read on public.stop
  for select to publish_reader using (status = 'approved');
create policy publish_reader_read on public.route_stop
  for select to publish_reader using (
    route_variant_id in (select v.id from public.route_variant v)
    and stop_id in (select s.id from public.stop s)
  );
create policy publish_reader_read on public.stop_entry_point
  for select to publish_reader using (stop_id in (select s.id from public.stop s));
create policy publish_reader_read on public.takedown
  for select to publish_reader using (put_back_at is null);
