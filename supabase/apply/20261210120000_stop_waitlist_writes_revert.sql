-- Para — undo stop_waitlist_writes: the old function's role (service_role) may read and add to the
-- list again, as the waitlist migration left it, and the ledger row goes. No email is touched. The
-- rules the migration dropped were none on the live project, and are not made again. One
-- transaction; safe to run twice. Does nothing once the list has been dropped.
begin;
do $$
begin
  if to_regclass('public.waitlist') is not null then
    grant select, insert on public.waitlist to service_role;
  end if;
end $$;
delete from supabase_migrations.schema_migrations where name = 'stop_waitlist_writes';
commit;
