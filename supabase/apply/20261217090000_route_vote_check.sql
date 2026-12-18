-- Para — check 20261217090000_route_vote.sql on the live project, after its apply.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it. Part one adds six test
-- accounts (one an editor, one an anonymous phone), their sign-ins and a test loop route, proves
-- who may vote and read, and rolls all of it back: it raises "FAILED: ..." on the first wrong
-- result, and ends with ROLLBACK and no error. It proves:
--   - a signed-in account votes, and a second vote replaces the first;
--   - an anonymous phone, an account with no such sign-in, another account's sign-in, a signed-out
--     sign-in and a banned account vote nothing (not_signed_in);
--   - a route taken down or not there is unknown_route, an answer not yes, maybe or no bad_answer;
--   - an account reads its own votes and no one else's, an editor reads every vote, anon none,
--     and no one writes a vote, runs the function or reads the counts through the API roles;
--   - the counts show a route from its fifth vote, as yes, maybe and no, and only while approved;
--   - deleting an account deletes its votes.
-- Part two is read-only: 7 rows, every `ok` should be t.

-- Part one: who may vote and read, rolled back.
begin;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', what; end if; end $$;
grant execute on function pg_temp.check(boolean, text) to anon, authenticated;

-- Ids start 7e7e7e86 so nothing live shares them: a1 to a5 vote, e1 is an editor, n1 anonymous.
insert into auth.users (id, is_anonymous) values
  ('7e7e7e86-0000-4000-8000-0000000000a1', false), ('7e7e7e86-0000-4000-8000-0000000000a2', false),
  ('7e7e7e86-0000-4000-8000-0000000000a3', false), ('7e7e7e86-0000-4000-8000-0000000000a4', false),
  ('7e7e7e86-0000-4000-8000-0000000000a5', false), ('7e7e7e86-0000-4000-8000-0000000000e1', false),
  ('7e7e7e86-0000-4000-8000-0000000000f1', true);
insert into private.editor (user_id) values ('7e7e7e86-0000-4000-8000-0000000000e1');
-- Each voting account's sign-in is ...b<n>, the anonymous phone's ...bf.
insert into auth.sessions (id, user_id) values
  ('7e7e7e86-0000-4000-8000-0000000000b1', '7e7e7e86-0000-4000-8000-0000000000a1'),
  ('7e7e7e86-0000-4000-8000-0000000000b2', '7e7e7e86-0000-4000-8000-0000000000a2'),
  ('7e7e7e86-0000-4000-8000-0000000000b3', '7e7e7e86-0000-4000-8000-0000000000a3'),
  ('7e7e7e86-0000-4000-8000-0000000000b4', '7e7e7e86-0000-4000-8000-0000000000a4'),
  ('7e7e7e86-0000-4000-8000-0000000000b5', '7e7e7e86-0000-4000-8000-0000000000a5'),
  ('7e7e7e86-0000-4000-8000-0000000000bf', '7e7e7e86-0000-4000-8000-0000000000f1');
insert into public.route (id, owner_id, signboard, is_loop) values
  ('7e7e7e86-0000-4000-8000-0000000000c1', '7e7e7e86-0000-4000-8000-0000000000e1',
   'Route vote check 7e7e7e86', true);

do $$
declare
  a constant uuid[] := array['7e7e7e86-0000-4000-8000-0000000000a1', '7e7e7e86-0000-4000-8000-0000000000a2',
                             '7e7e7e86-0000-4000-8000-0000000000a3', '7e7e7e86-0000-4000-8000-0000000000a4',
                             '7e7e7e86-0000-4000-8000-0000000000a5']::uuid[];
  s constant uuid[] := array['7e7e7e86-0000-4000-8000-0000000000b1', '7e7e7e86-0000-4000-8000-0000000000b2',
                             '7e7e7e86-0000-4000-8000-0000000000b3', '7e7e7e86-0000-4000-8000-0000000000b4',
                             '7e7e7e86-0000-4000-8000-0000000000b5']::uuid[];
  e1 constant uuid := '7e7e7e86-0000-4000-8000-0000000000e1';
  n1 constant uuid := '7e7e7e86-0000-4000-8000-0000000000f1';
  nf constant uuid := '7e7e7e86-0000-4000-8000-0000000000bf';
  the_route constant uuid := '7e7e7e86-0000-4000-8000-0000000000c1';
  counted record;
begin
  perform pg_temp.check(vote.cast_route_vote(a[1], s[1], the_route, 'yes') = 'saved', 'a signed-in account votes');
  perform pg_temp.check(vote.cast_route_vote(a[1], s[1], the_route, 'no') = 'saved', 'a second vote is taken');
  perform pg_temp.check((select array_agg(answer) from public.route_vote where route_id = the_route) = array['no'],
                        'the second vote replaces the first');

  perform pg_temp.check(vote.cast_route_vote(n1, nf, the_route, 'yes') = 'not_signed_in', 'an anonymous phone votes nothing');
  perform pg_temp.check(vote.cast_route_vote(a[2], gen_random_uuid(), the_route, 'yes') = 'not_signed_in',
                        'a sign-in that is not there votes nothing');
  perform pg_temp.check(vote.cast_route_vote(a[2], s[1], the_route, 'yes') = 'not_signed_in',
                        'another account''s sign-in votes nothing');
  perform pg_temp.check(vote.cast_route_vote(a[2], null, the_route, 'yes') = 'not_signed_in', 'no sign-in votes nothing');
  perform pg_temp.check(vote.cast_route_vote(a[1], s[1], gen_random_uuid(), 'yes') = 'unknown_route',
                        'a route that is not there');
  perform pg_temp.check(vote.cast_route_vote(a[1], s[1], the_route, 'sure') = 'bad_answer', 'an answer not in the three');
  perform pg_temp.check(vote.cast_route_vote(a[1], s[1], the_route, null) = 'bad_answer', 'no answer');

  -- Four more accounts vote: five votes, the route shows. Before the fifth it does not.
  perform vote.cast_route_vote(a[2], s[2], the_route, 'yes');
  perform vote.cast_route_vote(a[3], s[3], the_route, 'yes');
  perform vote.cast_route_vote(a[4], s[4], the_route, 'maybe');
  perform pg_temp.check(not exists (select 1 from vote.route_vote_counts() c where c.route_id = the_route),
                        'four votes do not show');
  perform pg_temp.check(vote.cast_route_vote(a[5], s[5], the_route, 'yes') = 'saved', 'the fifth account votes');
  select * into counted from vote.route_vote_counts() c where c.route_id = the_route;
  perform pg_temp.check(counted.yes_count = 3 and counted.maybe_count = 1 and counted.no_count = 1,
                        'five votes show as 3 yes, 1 maybe, 1 no');

  -- Signed out (the sign-in gone), past its time box, or banned: no more votes.
  delete from auth.sessions where id = s[5];
  perform pg_temp.check(vote.cast_route_vote(a[5], s[5], the_route, 'no') = 'not_signed_in', 'a signed-out sign-in votes nothing');
  update auth.sessions set not_after = now() - interval '1 second' where id = s[4];
  perform pg_temp.check(vote.cast_route_vote(a[4], s[4], the_route, 'no') = 'not_signed_in', 'a sign-in past its time box votes nothing');
  update auth.users set banned_until = now() + interval '1 day' where id = a[3];
  perform pg_temp.check(vote.cast_route_vote(a[3], s[3], the_route, 'no') = 'not_signed_in', 'a banned account votes nothing');

  -- Who reads what, and that nobody writes, through the API roles.
  perform set_config('request.jwt.claim.sub', a[1]::text, true);
  set local role authenticated;
  perform pg_temp.check((select count(*) from public.route_vote where route_id = the_route) = 1
                        and (select user_id from public.route_vote where route_id = the_route) = a[1],
                        'an account reads its own vote and no one else''s');
  begin
    insert into public.route_vote (user_id, route_id, answer) values (a[1], the_route, 'yes');
    raise exception 'FAILED: an account wrote a vote through the API';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.route_vote set answer = 'yes' where user_id = a[1];
    raise exception 'FAILED: an account changed a vote through the API';
  exception when insufficient_privilege then null;
  end;
  begin
    perform vote.cast_route_vote(a[1], s[1], the_route, 'yes');
    raise exception 'FAILED: an account ran vote.cast_route_vote';
  exception when insufficient_privilege then null;
  end;
  reset role;

  perform set_config('request.jwt.claim.sub', e1::text, true);
  set local role authenticated;
  perform pg_temp.check((select count(*) from public.route_vote where route_id = the_route) = 5, 'an editor reads every vote');
  reset role;

  perform set_config('request.jwt.claim.sub', '', true);
  set local role anon;
  begin
    perform 1 from public.route_vote;
    raise exception 'FAILED: anon read the votes';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from vote.route_vote_counts();
    raise exception 'FAILED: anon read the counts';
  exception when insufficient_privilege then null;
  end;
  reset role;

  -- Taken down, the route's counts go; deleting an account deletes its votes.
  update public.route set status = 'taken_down' where id = the_route;
  perform pg_temp.check(not exists (select 1 from vote.route_vote_counts() c where c.route_id = the_route),
                        'a route taken down shows no counts');
  perform pg_temp.check(vote.cast_route_vote(a[2], s[2], the_route, 'no') = 'unknown_route', 'a route taken down takes no vote');
  delete from auth.users where id = a[1];
  perform pg_temp.check(not exists (select 1 from public.route_vote where user_id = a[1]),
                        'deleting an account deletes its votes');
end $$;
rollback;

-- Part two: read-only.
select 1 as n, 'the table is there, with row security on and its one read rule' as what,
       coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.route_vote')), false)
       and (select array_agg(cmd::text) from pg_policies
            where schemaname = 'public' and tablename = 'route_vote') = array['SELECT'] as ok
union all
select 2, 'authenticated selects and nothing else; anon and service_role nothing',
       has_table_privilege('authenticated', 'public.route_vote', 'select')
       and not exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) as r(role),
                         unnest(array['insert', 'update', 'delete', 'truncate', 'references', 'trigger'])
                           as p(privilege)
                       where has_table_privilege(r.role, 'public.route_vote', p.privilege))
       and not has_table_privilege('anon', 'public.route_vote', 'select')
       and not has_table_privilege('service_role', 'public.route_vote', 'select')
union all
select 3, 'vote.cast_route_vote is security definer, its search_path empty',
       exists (select 1 from pg_proc
               where oid = to_regprocedure('vote.cast_route_vote(uuid, uuid, uuid, text)')
                 and prosecdef and proconfig @> array['search_path=""'])
union all
select 4, 'only vote_sender runs it',
       has_function_privilege('vote_sender', 'vote.cast_route_vote(uuid, uuid, uuid, text)', 'execute')
       and not exists (select 1 from unnest(array['public', 'anon', 'authenticated', 'service_role']) as r(role)
                       where has_function_privilege(r.role, 'vote.cast_route_vote(uuid, uuid, uuid, text)', 'execute'))
union all
select 5, 'only vote_counter reads the counts, from 5 votes, and nothing else',
       has_function_privilege('vote_counter', 'vote.route_vote_counts()', 'execute')
       and not exists (select 1 from unnest(array['public', 'anon', 'authenticated', 'service_role', 'vote_sender']) as r(role)
                       where has_function_privilege(r.role, 'vote.route_vote_counts()', 'execute'))
       and not has_function_privilege('vote_counter', 'vote.cast_route_vote(uuid, uuid, uuid, text)', 'execute')
       and not has_table_privilege('vote_counter', 'public.route_vote', 'select')
       and pg_get_functiondef('vote.route_vote_counts()'::regprocedure) like '%having count(*) >= 5%'
union all
select 6, 'vote_sender and vote_counter are no superusers, bypass no row security, make no roles or databases, 10 and 2 connections',
       (select count(*) from pg_roles
        where not (rolsuper or rolbypassrls or rolcreaterole or rolcreatedb)
          and ((rolname = 'vote_sender' and rolconnlimit = 10)
               or (rolname = 'vote_counter' and rolconnlimit = 2))) = 2
union all
select 7, 'the ledger has route_vote once',
       (select count(*) from supabase_migrations.schema_migrations where name = 'route_vote') = 1
order by n;
