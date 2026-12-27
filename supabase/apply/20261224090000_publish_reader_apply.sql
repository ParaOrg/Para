-- Para — apply 20261224090000_publish_reader.sql to the live project, in one run.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it once. One transaction: if
-- any check fails it raises, and nothing at all is changed, ledger included. A second run stops at
-- step 1 and changes nothing. Afterwards: 20261224090000_publish_reader_check.sql, then set the
-- role's password (.scratch/close-database-reads/spec.md). Undo: 20261224090000_publish_reader_revert.sql.
--
-- "canceling statement due to lock timeout" means a table was busy for more than 5 seconds. Nothing
-- was changed: wait a minute and run the whole file again.
--
--   1. Checks the project is as this expects.
--   2. The migration: one login with no password yet, its grants and its policies.
--   3. Checks the login may read the published map's columns and nothing else.
--   4. The ledger row.

begin;
set local lock_timeout = '5s';

-- 1. Before: this has not run, and the tables are the ones it was written for.
do $$
begin
  if exists (select 1 from supabase_migrations.schema_migrations where name = 'publish_reader') then
    raise exception 'publish_reader: already applied. Nothing was changed.';
  end if;
  if (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relrowsecurity
      and relname in ('route', 'route_variant', 'stop', 'route_stop', 'stop_entry_point', 'takedown')) <> 6 then
    raise exception 'publish_reader: a map table is missing, or its row level security is off. Nothing was changed.';
  end if;
end $$;

-- 2. The migration.
-- >>> supabase/migrations/20261224090000_publish_reader.sql, unchanged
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
-- <<< supabase/migrations/20261224090000_publish_reader.sql

-- 3. After: the login reads these columns, no other in the whole database, and writes nothing.
do $$
begin
  if not (select rolcanlogin and not rolsuper and not rolbypassrls and not rolcreaterole and not rolcreatedb
      and not rolreplication and not rolinherit and rolconnlimit = 5
      from pg_roles where rolname = 'publish_reader') then
    raise exception 'publish_reader: the login has more or less than it should. Nothing was changed.';
  end if;
  if exists (select 1 from pg_auth_members where member = 'publish_reader'::regrole) then
    raise exception 'publish_reader: the login belongs to another role. Nothing was changed.';
  end if;
  if not coalesce((select array_agg(x order by x collate "C") from unnest((select coalesce(array_agg(case n.nspname when 'public' then '' else n.nspname || '.' end
            || c.relname || '.' || a.attname), '{}')
         from pg_class c join pg_namespace n on n.oid = c.relnamespace
         join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
         where c.relkind in ('r', 'p', 'v', 'm', 'f') and n.nspname not in ('pg_catalog', 'information_schema')
           and n.nspname !~ '^pg_(toast|temp)' and has_schema_privilege('publish_reader', n.oid, 'usage')
           and has_column_privilege('publish_reader', c.oid, a.attnum, 'select'))) x)
    = (select array_agg(w order by w collate "C") from regexp_split_to_table('route.fare_note route.head_stop_id route.id route.is_loop route.long_name route.mode
      route.revision route.route_code route.signboard route.tail_stop_id route.via
      route_stop.route_variant_id route_stop.stop_id route_stop.stop_sequence
      route_variant.confidence route_variant.destination_terminal route_variant.direction_name
      route_variant.id route_variant.origin_terminal route_variant.reversed route_variant.route_id
      route_variant.shape route_variant.signboards
      stop.aliases stop.area stop.bound stop.created_at stop.id stop.informal stop.kind stop.line
      stop.name stop.note stop.point stop.revision
      stop_entry_point.bound stop_entry_point.point stop_entry_point.position stop_entry_point.stop_id
      takedown.kind takedown.put_back_at takedown.subject_id', '\s+') w), false) then
    raise exception 'publish_reader: the login reads other columns than the published map''s. Nothing was changed.';
  end if;
  if exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where c.relkind in ('r', 'p', 'v', 'm', 'f') and n.nspname not in ('pg_catalog', 'information_schema')
        and has_schema_privilege('publish_reader', n.oid, 'usage')
        and (has_table_privilege('publish_reader', c.oid, 'insert, update, delete, truncate, references, trigger, maintain')
          or has_any_column_privilege('publish_reader', c.oid, 'insert, update, references'))) then
    raise exception 'publish_reader: the login may write. Nothing was changed.';
  end if;
end $$;

-- 4. The ledger row, under the file's name.
insert into supabase_migrations.schema_migrations (version, name, statements)
select greatest(to_char(now() at time zone 'utc', 'YYYYMMDDHH24MISS'),
                (select (max(version)::bigint + 1)::text from supabase_migrations.schema_migrations
                 where version ~ '^[0-9]{14}$')),
       'publish_reader', '{}'
where not exists (select 1 from supabase_migrations.schema_migrations where name = 'publish_reader');

commit;
