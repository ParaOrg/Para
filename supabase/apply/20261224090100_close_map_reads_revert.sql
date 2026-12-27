-- Para — undo close_map_reads: anyone with the publishable key, and anyone signed in, reads the
-- approved map from the database again, exactly as before it. The grants and the six policies come
-- back as they were, and the ledger row goes. No row changes. One transaction; safe to run twice.
--
-- It is the quick way back when the publish cannot sign in as publish_reader: run this, delete the
-- secret PUBLISH_DATABASE_URL, and the publish reads with the publishable key again.

begin;
set local lock_timeout = '5s';
grant select on table public.route, public.route_variant, public.stop, public.route_stop,
  public.stop_entry_point to anon;
grant select (kind, subject_id, taken_down_at, put_back_at) on table public.takedown to anon;

drop policy if exists route_read_approved on public.route;
create policy route_read_approved on public.route for select to anon, authenticated
  using (status = 'approved');
drop policy if exists route_variant_read_approved on public.route_variant;
create policy route_variant_read_approved on public.route_variant for select to anon, authenticated
  using (exists (select 1 from public.route r where r.id = route_variant.route_id and r.status = 'approved'));
drop policy if exists stop_read_approved on public.stop;
create policy stop_read_approved on public.stop for select to anon, authenticated
  using (status = 'approved');
drop policy if exists route_stop_read_approved on public.route_stop;
create policy route_stop_read_approved on public.route_stop for select to anon, authenticated
  using (
    exists (select 1 from public.route_variant v join public.route r on r.id = v.route_id
      where v.id = route_stop.route_variant_id and r.status = 'approved')
    and exists (select 1 from public.stop s where s.id = route_stop.stop_id and s.status = 'approved')
  );
drop policy if exists stop_entry_point_read_approved on public.stop_entry_point;
create policy stop_entry_point_read_approved on public.stop_entry_point for select to anon, authenticated
  using (exists (select 1 from public.stop s where s.id = stop_entry_point.stop_id and s.status = 'approved'));
drop policy if exists takedown_read_public on public.takedown;
create policy takedown_read_public on public.takedown for select to anon using (true);

delete from supabase_migrations.schema_migrations where name = 'close_map_reads';
commit;
