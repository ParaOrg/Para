-- Para — apply 20261210120100_drop_waitlist.sql to the live project, in one run.
--
-- APPLY ONLY AFTER THE ONE EMAIL IS SENT: the list was promised one email, when the iPhone app is
-- out, sent when the owner decides. It deletes every email on the list, and nothing brings them
-- back.
--
-- Only then paste the whole file into the SQL editor (role: postgres), change 'no' to 'yes' on the
-- set_config line there (never in the repo's copy), and run it once. One transaction: it checks stop_waitlist_writes is applied and
-- this has not run, applies supabase/migrations/20261210120100_drop_waitlist.sql (copied below
-- unchanged), checks the list is gone, and writes the ledger row. If any check fails it raises, and
-- nothing at all is changed. A second run stops at step 1 and changes nothing.
-- Afterwards: 20261210120100_drop_waitlist_check.sql.
-- Undo: 20261210120100_drop_waitlist_revert.sql makes the table again, empty.

begin;

do $$ begin perform set_config('para.waitlist_email_sent', 'no', true); end $$;

-- 1. Before: the owner has said the one email went out, writes were stopped first, and this has
--    not run.
do $$
begin
  if exists (select 1 from supabase_migrations.schema_migrations where name = 'drop_waitlist') then
    raise exception 'drop_waitlist: already applied. Nothing was changed.';
  end if;
  if current_setting('para.waitlist_email_sent', true) is distinct from 'yes' then
    raise exception 'drop_waitlist: run only after the one email to the list is sent, with ''no'' changed to ''yes''. Nothing was changed.';
  end if;
  if not exists (select 1 from supabase_migrations.schema_migrations where name = 'stop_waitlist_writes') then
    raise exception 'drop_waitlist: stop_waitlist_writes is not applied. Nothing was changed.';
  end if;
  if to_regclass('public.waitlist') is null then
    raise exception 'drop_waitlist: there is no public.waitlist. Nothing was changed.';
  end if;
  if exists (select 1 from pg_constraint where confrelid = 'public.waitlist'::regclass)
     or exists (
       select 1 from pg_depend d join pg_rewrite r on r.oid = d.objid
       where d.classid = 'pg_rewrite'::regclass and d.refobjid = 'public.waitlist'::regclass
         and r.ev_class <> 'public.waitlist'::regclass
     ) then
    raise exception 'drop_waitlist: a view or key leans on the list. Nothing was changed.';
  end if;
end $$;

-- >>> supabase/migrations/20261210120100_drop_waitlist.sql, unchanged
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
-- <<< supabase/migrations/20261210120100_drop_waitlist.sql

-- 2. After: the list is gone.
do $$
begin
  if to_regclass('public.waitlist') is not null then
    raise exception 'drop_waitlist: the list is still there. Nothing was changed.';
  end if;
end $$;

-- 3. The ledger row, once.
insert into supabase_migrations.schema_migrations (version, name, statements)
select greatest(to_char(now() at time zone 'utc', 'YYYYMMDDHH24MISS'),
                (select (max(version)::bigint + 1)::text from supabase_migrations.schema_migrations
                 where version ~ '^[0-9]{14}$')),
       'drop_waitlist', '{}'
where not exists (select 1 from supabase_migrations.schema_migrations where name = 'drop_waitlist');

commit;
