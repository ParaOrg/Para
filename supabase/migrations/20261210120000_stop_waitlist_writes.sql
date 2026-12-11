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
