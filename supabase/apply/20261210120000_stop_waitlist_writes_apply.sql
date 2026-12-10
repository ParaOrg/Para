-- Para — apply 20261210120000_stop_waitlist_writes.sql to the live project, in one run.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it once. One transaction: it
-- checks the list is there and this has not run, applies
-- supabase/migrations/20261210120000_stop_waitlist_writes.sql (copied below unchanged), checks the
-- result, and writes the ledger row. If any check fails it raises, and nothing at all is changed,
-- ledger included. A second run stops at step 1 and changes nothing.
-- Afterwards: 20261210120000_stop_waitlist_writes_check.sql.
-- Undo: 20261210120000_stop_waitlist_writes_revert.sql.
--
-- No email is changed or removed: the list keeps every row it holds.

begin;

-- 1. Before: the list is there, recorded, and this has not run. Nothing else can still reach it: no
--    function names it or leans on it (a plpgsql body by its text, a BEGIN ATOMIC one by its
--    dependency), no view or rule uses it, no trigger sits on it, no pg_cron job names it. A view or
--    function runs with its owner's rights, so one would outlive every revoke below; the apply stops
--    and names it, for the owner to look at first.
do $$
declare
  named text;
begin
  if exists (select 1 from supabase_migrations.schema_migrations where name = 'stop_waitlist_writes') then
    raise exception 'stop_waitlist_writes: already applied. Nothing was changed.';
  end if;
  if to_regclass('public.waitlist') is null then
    raise exception 'stop_waitlist_writes: there is no public.waitlist. Nothing was changed.';
  end if;
  if not exists (select 1 from supabase_migrations.schema_migrations where name = 'waitlist') then
    raise exception 'stop_waitlist_writes: the waitlist migration is not in the ledger. Nothing was changed.';
  end if;
  select string_agg(distinct p.oid::regprocedure::text, ', ') into named
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname not in ('pg_catalog', 'information_schema')
    and (p.prosrc ilike '%waitlist%'
         or exists (select 1 from pg_depend d
                    where d.classid = 'pg_proc'::regclass and d.objid = p.oid
                      and d.refobjid = 'public.waitlist'::regclass));
  if named is not null then
    raise exception 'stop_waitlist_writes: these functions name the list: %. Nothing was changed.', named;
  end if;
  select string_agg(distinct r.ev_class::regclass::text, ', ') into named
  from pg_depend d join pg_rewrite r on r.oid = d.objid
  where d.classid = 'pg_rewrite'::regclass and d.refobjid = 'public.waitlist'::regclass
    and r.ev_class <> 'public.waitlist'::regclass;
  if named is not null then
    raise exception 'stop_waitlist_writes: these views or rules use the list: %. Nothing was changed.', named;
  end if;
  if exists (select 1 from pg_rewrite where ev_class = 'public.waitlist'::regclass) then
    raise exception 'stop_waitlist_writes: the list has a rule. Nothing was changed.';
  end if;
  if exists (select 1 from pg_trigger where tgrelid = 'public.waitlist'::regclass and not tgisinternal) then
    raise exception 'stop_waitlist_writes: the list has a trigger. Nothing was changed.';
  end if;
  if to_regclass('cron.job') is not null then
    execute $q$select string_agg(jobid::text, ', ') from cron.job where command ilike '%waitlist%'$q$ into named;
    if named is not null then
      raise exception 'stop_waitlist_writes: these pg_cron jobs name the list: %. Nothing was changed.', named;
    end if;
  end if;
end $$;

-- No email can arrive while the privileges change and the count is compared.
lock table public.waitlist in share row exclusive mode;
create temporary table before_count on commit drop as select count(*) as emails from public.waitlist;

-- >>> supabase/migrations/20261210120000_stop_waitlist_writes.sql, unchanged
-- Para — stop_waitlist_writes: no new email reaches the waitlist
--
-- Para is live, so the form on /app/ and Coming soon, and the waitlist Edge
-- Function behind them, are gone. The emails already on the list are kept
-- for the one email they were promised (the iPhone app is out), sent when
-- the owner decides; then
-- 20261210120100_drop_waitlist.sql drops the table.
--
-- Who may do what, after this:
--   anon, authenticated   nothing, as before: no grant, row security on, no
--                         rule. Any rule a hand added is dropped here.
--   service_role          nothing: it selected and inserted for the Edge
--                         Function, which is deleted.
--   the owner (postgres)  reads the list in the SQL editor to send the
--                         message, and deletes a row on request.
--
-- Written, not applied: the owner applies it, as postgres, from
-- supabase/apply/20261210120000_stop_waitlist_writes_apply.sql. Undo:
-- supabase/apply/20261210120000_stop_waitlist_writes_revert.sql.

revoke all on public.waitlist from public, anon, authenticated, service_role;

alter table public.waitlist enable row level security;

do $$
declare
  rule record;
begin
  for rule in select policyname from pg_policies where schemaname = 'public' and tablename = 'waitlist'
  loop
    execute format('drop policy %I on public.waitlist', rule.policyname);
  end loop;
end $$;
-- <<< supabase/migrations/20261210120000_stop_waitlist_writes.sql

-- 2. After: no API role holds anything on the list, no rule is left, row security is on, and every
--    email is still there.
do $$
declare
  api_role text;
begin
  foreach api_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_table_privilege(api_role, 'public.waitlist', 'select, insert, update, delete, truncate, references, trigger')
       or has_any_column_privilege(api_role, 'public.waitlist', 'select, insert, update, references') then
      raise exception 'stop_waitlist_writes: % still holds a privilege on the list. Nothing was changed.', api_role;
    end if;
  end loop;
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'waitlist') then
    raise exception 'stop_waitlist_writes: a rule is left on the list. Nothing was changed.';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'public.waitlist'::regclass) then
    raise exception 'stop_waitlist_writes: row security is off. Nothing was changed.';
  end if;
  if (select count(*) from public.waitlist) <> (select emails from before_count) then
    raise exception 'stop_waitlist_writes: the number of emails changed. Nothing was changed.';
  end if;
end $$;

-- 3. The ledger row, once.
insert into supabase_migrations.schema_migrations (version, name, statements)
select greatest(to_char(now() at time zone 'utc', 'YYYYMMDDHH24MISS'),
                (select (max(version)::bigint + 1)::text from supabase_migrations.schema_migrations
                 where version ~ '^[0-9]{14}$')),
       'stop_waitlist_writes', '{}'
where not exists (select 1 from supabase_migrations.schema_migrations where name = 'stop_waitlist_writes');

commit;
