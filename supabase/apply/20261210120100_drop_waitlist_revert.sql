-- Para — undo drop_waitlist: makes public.waitlist again, EMPTY, as stop_waitlist_writes left it
-- (no API role holds anything, row security on), and removes the ledger row. No email comes back:
-- the drop deleted them. One transaction; safe to run twice.
begin;
create table if not exists public.waitlist (
  email text primary key
    check (
      email = lower(email)
      and length(email) <= 254
      and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    ),
  created_at timestamptz not null default now()
);
alter table public.waitlist enable row level security;
revoke all on public.waitlist from public, anon, authenticated, service_role;
delete from supabase_migrations.schema_migrations where name = 'drop_waitlist';
commit;
