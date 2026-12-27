-- Para — undo publish_reader: the login, its grants and its policies go, and the ledger row. No row
-- changes. One transaction; safe to run twice.
--
-- Refuses, changing nothing, while close_map_reads is applied: the publish would have no way to
-- read the map. Undo that first. Then delete the secret PUBLISH_DATABASE_URL too, or the publish
-- stops at a login that is gone.

begin;
set local lock_timeout = '5s';
do $$
begin
  if exists (select 1 from supabase_migrations.schema_migrations where name = 'close_map_reads') then
    raise exception 'publish_reader revert: close_map_reads is applied, so the publish reads only this way. Undo it first. Nothing was changed.';
  end if;
  if exists (select 1 from pg_roles where rolname = 'publish_reader') then
    -- A read still running would hold the login.
    perform pg_terminate_backend(pid) from pg_stat_activity where usename = 'publish_reader';
    drop policy if exists publish_reader_read on public.route_stop;
    drop policy if exists publish_reader_read on public.stop_entry_point;
    drop policy if exists publish_reader_read on public.route_variant;
    drop policy if exists publish_reader_read on public.route;
    drop policy if exists publish_reader_read on public.stop;
    drop policy if exists publish_reader_read on public.takedown;
    revoke all on table public.route, public.route_variant, public.stop, public.route_stop,
      public.stop_entry_point, public.takedown from publish_reader;
    revoke usage on schema public from publish_reader;
    drop role publish_reader;
  end if;
end $$;
delete from supabase_migrations.schema_migrations where name = 'publish_reader';
commit;
