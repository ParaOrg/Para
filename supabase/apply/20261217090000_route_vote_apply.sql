-- Para — apply 20261217090000_route_vote.sql to the live project, in one run.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it once. One transaction: it
-- checks the migration has not run and what it leans on is there, applies
-- supabase/migrations/20261217090000_route_vote.sql (copied below unchanged), checks the result, and writes the ledger
-- row. If any check fails it raises, and nothing at all is changed, ledger included. A second run
-- stops at step 1 and changes nothing. Afterwards: 20261217090000_route_vote_check.sql, then regenerate
-- src/shared/types/database.types.ts, then the roles' passwords, the Worker's secret and the
-- publish's (workers/site/README.md, "The owner's steps"). Undo: 20261217090000_route_vote_revert.sql.
--
-- Safe to apply at any time: it adds one empty table, a schema, two functions and two roles that
-- cannot log in yet. No other row changes, and nothing reads them until the Worker is set up.

begin;

-- 1. Before: this has not run, and the tables and check it leans on are there.
do $$
begin
  if exists (select 1 from supabase_migrations.schema_migrations where name = 'route_vote') then
    raise exception 'route_vote: already applied. Nothing was changed.';
  end if;
  if to_regclass('public.route_vote') is not null or to_regnamespace('vote') is not null then
    raise exception 'route_vote: already applied (the table or the schema vote is there, though the ledger has no row for it). Nothing was changed.';
  end if;
  if to_regprocedure('private.is_editor()') is null then
    raise exception 'route_vote: private.is_editor() is missing (is 0005 applied?). Nothing was changed.';
  end if;
  if to_regclass('auth.sessions') is null then
    raise exception 'route_vote: auth.sessions is missing, so a signed-out session could not be told apart. Nothing was changed.';
  end if;
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'auth' and table_name = 'users'
                   and column_name in ('is_anonymous', 'deleted_at', 'banned_until')
                 having count(*) = 3) then
    raise exception 'route_vote: auth.users lacks is_anonymous, deleted_at or banned_until. Nothing was changed.';
  end if;
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'route' and column_name = 'status') then
    raise exception 'route_vote: public.route has no status (is 0018 applied?). Nothing was changed.';
  end if;
end $$;

-- >>> supabase/migrations/20261217090000_route_vote.sql, unchanged
-- Para — route_vote: a signed-in commuter answers "Is this route right?" Yes, Maybe or No.
--
-- ADR 0017 (docs/adr/0017-commuters-vote-on-a-route-when-signed-in.md). The public map posts a
-- vote to the site Worker at its own origin, /api/vote, with the contributor page's access token.
-- The Worker checks the token's signature against the project's public keys, then calls
-- vote.cast_route_vote over a Postgres connection as vote_sender, a role that may run that one
-- function and nothing else. The public page holds no database address or key.
--
--   public.route_vote   One row an account and route: the latest answer replaces the one before.
--                       Goes with the account (deleting it removes the person, ADR 0004) and with
--                       the route. RLS on: an account reads its own votes, editors read every
--                       vote; nobody writes through the API.
--   vote.cast_route_vote
--                       security definer, search_path ''. In the schema vote, which the REST API
--                       does not expose; revoked from public, anon, authenticated and
--                       service_role, granted to vote_sender only. The Worker has checked the
--                       token; this checks what a token cannot say: the account is still there,
--                       is no anonymous phone, is not banned, and the sign-in the token belongs to
--                       has not been signed out. Answers one word: saved, bad_answer,
--                       unknown_route, not_signed_in, slow_down, busy or full. Caps, checked under
--                       one lock so two votes cannot both slip under one: an account changes at
--                       most 10 routes' votes in any minute and 200 in any day (slow_down); all
--                       accounts together 300 in any minute (busy) and 20,000 in any day (full);
--                       and no new vote once the table holds 200,000 (full), about 60 MB.
--   vote.route_vote_counts()
--                       Each approved route's counts, from 5 votes: what the nightly publish reads
--                       and writes into the published map. Counts only, never who voted. Granted
--                       to vote_counter only, not to anon: the published file is where everyone
--                       reads the counts, once a night, and nobody polls them as votes come in.
--                       5 is ROUTE_VOTES_SHOWN_FROM in
--                       src/features/routes/model/route-vote-schema.ts; a unit check holds the two
--                       equal.
--   vote_sender         The site Worker's role. nologin here, connection limit 10: the Worker
--                       reaches it through Hyperdrive, whose pool is set to 5, its smallest, and
--                       whose limit is soft, so the role leaves room above it.
--   vote_counter        The nightly publish's role, for the counts alone. nologin here,
--                       connection limit 2.
--                       The owner gives each a password and login on the live project, by hand,
--                       and keeps the passwords out of the repo (workers/site/README.md).
--
-- Written, not applied: the owner applies it, as postgres, from
-- supabase/apply/20261217090000_route_vote_apply.sql, then records the ledger version and
-- regenerates src/shared/types/database.types.ts. Undo:
-- supabase/apply/20261217090000_route_vote_revert.sql.

create table public.route_vote (
  user_id    uuid not null references auth.users (id) on delete cascade,
  route_id   uuid not null references public.route (id) on delete cascade,
  answer     text not null check (answer in ('yes', 'maybe', 'no')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, route_id)
);
comment on table public.route_vote is
  'A signed-in commuter''s answer to "Is this route right?": one an account and route, the latest replacing the one before (ADR 0017). Written only through vote.cast_route_vote.';

create index route_vote_route_id_idx on public.route_vote (route_id);
create index route_vote_updated_at_idx on public.route_vote (updated_at);

alter table public.route_vote enable row level security;

-- Every API role is named, so this table's grants lean on no default. Signed-in accounts read,
-- through the one rule below; nobody inserts, updates or deletes through the API.
revoke all on table public.route_vote from public, anon, authenticated, service_role;
grant select on table public.route_vote to authenticated;

create policy route_vote_select on public.route_vote
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_editor()));

-- The one way in, in a schema the REST API does not expose.
create schema vote;
revoke all on schema vote from public;

create function vote.cast_route_vote(
  p_user_id uuid, p_session_id uuid, p_route_id uuid, p_answer text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_answer is null or p_answer not in ('yes', 'maybe', 'no') then
    return 'bad_answer';
  end if;
  if p_user_id is null or p_session_id is null
     or not exists (
       select 1 from auth.users u
       where u.id = p_user_id and not coalesce(u.is_anonymous, false) and u.deleted_at is null
         and (u.banned_until is null or u.banned_until <= now()))
     or not exists (
       select 1 from auth.sessions s
       where s.id = p_session_id and s.user_id = p_user_id
         and (s.not_after is null or s.not_after > now())) then
    return 'not_signed_in';
  end if;
  if not exists (select 1 from public.route r where r.id = p_route_id and r.status = 'approved') then
    return 'unknown_route';
  end if;

  -- One vote at a time, so the counts below cannot be raced past.
  perform pg_advisory_xact_lock(hashtext('public.route_vote'));
  if (select count(*) from public.route_vote v
      where v.user_id = p_user_id and v.updated_at > now() - interval '1 minute') >= 10
     or (select count(*) from public.route_vote v
         where v.user_id = p_user_id and v.updated_at > now() - interval '1 day') >= 200 then
    return 'slow_down';
  end if;
  if (select count(*) from public.route_vote v where v.updated_at > now() - interval '1 minute') >= 300 then
    return 'busy';
  end if;
  if (select count(*) from public.route_vote v where v.updated_at > now() - interval '1 day') >= 20000
     or (not exists (select 1 from public.route_vote v
                     where v.user_id = p_user_id and v.route_id = p_route_id)
         and (select count(*) from public.route_vote) >= 200000) then
    return 'full';
  end if;

  -- The same answer again changes nothing, and counts against no cap.
  insert into public.route_vote (user_id, route_id, answer)
    values (p_user_id, p_route_id, p_answer)
  on conflict (user_id, route_id) do update
    set answer = excluded.answer, updated_at = now()
    where public.route_vote.answer is distinct from excluded.answer;
  return 'saved';
end;
$$;
revoke all on function vote.cast_route_vote(uuid, uuid, uuid, text)
  from public, anon, authenticated, service_role;

-- What the publish reads: counts per approved route, from 5 votes.
create function vote.route_vote_counts()
returns table (route_id uuid, yes_count integer, maybe_count integer, no_count integer)
language sql
stable
security definer
set search_path = ''
as $$
  select v.route_id,
         (count(*) filter (where v.answer = 'yes'))::integer,
         (count(*) filter (where v.answer = 'maybe'))::integer,
         (count(*) filter (where v.answer = 'no'))::integer
  from public.route_vote v
  join public.route r on r.id = v.route_id and r.status = 'approved'
  group by v.route_id
  having count(*) >= 5
  order by v.route_id
$$;
comment on function vote.route_vote_counts() is
  'Each approved route''s votes, from 5: counts only, for the nightly publish as vote_counter (ADR 0017).';
revoke all on function vote.route_vote_counts() from public, anon, authenticated, service_role;

-- The Worker's role: it may reach the schema and run the function, nothing else.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'vote_sender') then
    create role vote_sender nologin connection limit 10;
  end if;
end $$;
alter role vote_sender set statement_timeout = '5s';
grant usage on schema vote to vote_sender;
grant execute on function vote.cast_route_vote(uuid, uuid, uuid, text) to vote_sender;

-- The publish's role: it may reach the schema and read the counts, nothing else.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'vote_counter') then
    create role vote_counter nologin connection limit 2;
  end if;
end $$;
alter role vote_counter set statement_timeout = '15s';
grant usage on schema vote to vote_counter;
grant execute on function vote.route_vote_counts() to vote_counter;
-- <<< supabase/migrations/20261217090000_route_vote.sql

-- 2. After: row security on with its one read rule; authenticated selects and nothing else; anon
--    and service_role nothing on the table; the vote function for vote_sender alone; the counts
--    for vote_counter alone. Each privilege is asked on its own.
do $$
begin
  if not (select relrowsecurity from pg_class where oid = 'public.route_vote'::regclass) then
    raise exception 'route_vote: row security is off. Nothing was changed.';
  end if;
  if (select array_agg(cmd::text || ' ' || array_to_string(roles, ',')) from pg_policies
      where schemaname = 'public' and tablename = 'route_vote')
     is distinct from array['SELECT authenticated'] then
    raise exception 'route_vote: its rules are not one select rule for authenticated. Nothing was changed.';
  end if;
  if exists (select 1 from unnest(array['anon', 'service_role']) as r(role),
                  unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references',
                               'trigger']) as p(privilege)
             where has_table_privilege(r.role, 'public.route_vote', p.privilege))
     or not has_table_privilege('authenticated', 'public.route_vote', 'select')
     or exists (select 1 from unnest(array['insert', 'update', 'delete', 'truncate', 'references',
                                           'trigger']) as p(privilege)
                where has_table_privilege('authenticated', 'public.route_vote', p.privilege)) then
    raise exception 'route_vote: the table''s grants are not authenticated select alone. Nothing was changed.';
  end if;
  if exists (select 1 from unnest(array['public', 'anon', 'authenticated', 'service_role']) as r(role)
             where has_function_privilege(r.role, 'vote.cast_route_vote(uuid, uuid, uuid, text)', 'execute'))
     or not has_function_privilege('vote_sender', 'vote.cast_route_vote(uuid, uuid, uuid, text)', 'execute')
     or not has_schema_privilege('vote_sender', 'vote', 'usage')
     or exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) as r(role)
                where has_schema_privilege(r.role, 'vote', 'usage')) then
    raise exception 'route_vote: vote.cast_route_vote is not vote_sender''s alone. Nothing was changed.';
  end if;
  if exists (select 1 from unnest(array['public', 'anon', 'authenticated', 'service_role', 'vote_sender']) as r(role)
             where has_function_privilege(r.role, 'vote.route_vote_counts()', 'execute'))
     or not has_function_privilege('vote_counter', 'vote.route_vote_counts()', 'execute')
     or not has_schema_privilege('vote_counter', 'vote', 'usage')
     or has_function_privilege('vote_counter', 'vote.cast_route_vote(uuid, uuid, uuid, text)', 'execute')
     or has_table_privilege('vote_counter', 'public.route_vote', 'select') then
    raise exception 'route_vote: vote.route_vote_counts() is not vote_counter''s alone, or vote_counter holds more. Nothing was changed.';
  end if;
  if exists (select 1 from pg_roles where rolname in ('vote_sender', 'vote_counter')
             and (rolsuper or rolbypassrls or rolcreaterole or rolcreatedb)) then
    raise exception 'route_vote: vote_sender or vote_counter holds more than it should. Nothing was changed.';
  end if;
end $$;

-- 3. The ledger row, once.
insert into supabase_migrations.schema_migrations (version, name, statements)
select greatest(to_char(now() at time zone 'utc', 'YYYYMMDDHH24MISS'),
                (select (max(version)::bigint + 1)::text from supabase_migrations.schema_migrations
                 where version ~ '^[0-9]{14}$')),
       'route_vote', '{}'
where not exists (select 1 from supabase_migrations.schema_migrations where name = 'route_vote');

commit;
