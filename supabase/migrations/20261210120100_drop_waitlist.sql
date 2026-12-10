-- Para — drop_waitlist: the waitlist table and every email in it go
--
-- APPLY ONLY AFTER THE ONE EMAIL IS SENT: the list was promised one email,
-- when the iPhone app is out. Once the owner has sent it, the emails have
-- done their one job and are deleted with the table. A drop cannot be taken back: export the
-- list first if a copy must be kept anywhere, and keep it out of the repo.
-- Copies outside the table are not touched: Resend's logs of the
-- confirmations it sent, and Supabase's backups until they expire.
--
-- Needs 20261210120000_stop_waitlist_writes.sql first, so no email can have
-- arrived since the email went out.
--
-- Written, not applied: the owner applies it, as postgres, from
-- supabase/apply/20261210120100_drop_waitlist_apply.sql. Its revert makes the
-- table again, empty: no email comes back. Never run it with `supabase db
-- push`: the guard below refuses, since the push never sets it.
--
-- The guard travels with the drop, so the bare file refuses too: it runs only
-- in a transaction that has set para.waitlist_email_sent to 'yes' (the paste
-- file's first line), after stop_waitlist_writes.

do $$
begin
  if current_setting('para.waitlist_email_sent', true) is distinct from 'yes' then
    raise exception 'drop_waitlist: run only after the one email to the list is sent, from its paste file with ''yes'' set. Nothing was changed.';
  end if;
  if not exists (select 1 from supabase_migrations.schema_migrations where name = 'stop_waitlist_writes') then
    raise exception 'drop_waitlist: stop_waitlist_writes is not applied. Nothing was changed.';
  end if;
end $$;

drop table public.waitlist;
