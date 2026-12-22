-- Para — check 20261223090000_contributor_consent.sql on the live project, after its apply.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it. Part one adds test users
-- with rides and rolls all of it back: it raises "FAILED: ..." on the first wrong result, and ends
-- with ROLLBACK and no error. It proves:
--   - an account that never agreed sends a ride as today's app does, no for both uses;
--   - give_consent refuses an old text and anyone not 18 or over, takes no for both unless told
--     yes, and adds nothing for the same answer again or an answer to an older text;
--   - a ride takes the account's two choices, and one made under text 4 stays no; what the caller
--     itself says about a ride's uses is not read;
--   - a choice turned off goes to no on every ride sent, and back on it changes none of them;
--   - people read their own answers only and write none but through the calls, and an answer is
--     never edited, not even by postgres;
--   - withdrawing marks every ride of that account and no one else's; its rides are then refused
--     with consent_withdrawn (P0001), a resend of a stored one still answers "already saved", its
--     points and hintos are refused, and it still reads its rides;
--   - agreeing again needs to be said, and leaves the marks;
--   - an account that never agreed can withdraw, and a phone's rides it then claims are marked;
--   - withdrawing with delete_rides, or delete_my_rides later, deletes the account's own rides with
--     their points, hintos and uses, no one else's, and a hintuan drawn from one stays;
--   - deleting an account, or its user, marks its rides, clears the notes on their stops, keeps
--     each stop's time, and takes its answers;
--   - set_profile needs no number, and still refuses a wrong one.
-- Part two is read-only: 11 rows, every `ok` should be t.

-- Part one: the behaviour, rolled back.
begin;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', what; end if; end $$;
grant execute on function pg_temp.check(boolean, text) to authenticated;
-- Runs one statement as the caller: ok, or the error's code and first word.
create function pg_temp.try(statement text) returns text language plpgsql as $$
begin
  execute statement;
  return 'ok';
exception when others then
  return sqlstate || ' ' || split_part(sqlerrm, ':', 1);
end $$;
grant execute on function pg_temp.try(text) to authenticated;
create function pg_temp.become(who text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '7e7e7e90-0000-0000-0000-0000000000' || who, true);
$$;
grant execute on function pg_temp.become(text) to authenticated;
-- A ride as the app sends it: a stop with a note, a stop without, a change of what they rode.
create function pg_temp.send(ride text, consent integer) returns text language sql as $$
  select public.save_contribution(jsonb_build_object(
    'id', '7e7e7e90-0000-0000-0000-0000000000' || ride, 'format_version', 2, 'rules_version', 2,
    'consent_version', consent, 'started_at', now() - interval '2 hours',
    'ended_at', now() - interval '1 hour', 'sent_at', now(), 'distance_m', 100, 'moving_s', 60,
    'standing_s', 10, 'lost_s', 0, 'point_count', 0, 'start_name', 'Cubao',
    'events', '[{"kind":"mark","at":10,"note":"check words"},{"kind":"mark","at":20}]'::jsonb));
$$;
grant execute on function pg_temp.send(text, integer) to authenticated;
-- may_sell, may_train and withdrawn, as three letters: "tf-" may be sold, may not train, not withdrawn.
create function pg_temp.uses(ride text) returns text language sql as $$
  select left(may_sell::text, 1) || left(may_train::text, 1)
    || case when consent_withdrawn_at is null then '-' else 'w' end
  from public.contribution where id = ('7e7e7e90-0000-0000-0000-0000000000' || ride)::uuid;
$$;
grant execute on function pg_temp.uses(text) to authenticated;
create function pg_temp.answers(who text) returns bigint language sql as $$
  select count(*) from public.contributor_consent
  where contributor_id = ('7e7e7e90-0000-0000-0000-0000000000' || who)::uuid;
$$;
grant execute on function pg_temp.answers(text) to authenticated;

-- Ids start 7e7e7e90 so nothing live shares them. a4 is an anonymous phone.
insert into auth.users (id, is_anonymous) values
  ('7e7e7e90-0000-0000-0000-0000000000a1', false), ('7e7e7e90-0000-0000-0000-0000000000a2', false),
  ('7e7e7e90-0000-0000-0000-0000000000a3', false), ('7e7e7e90-0000-0000-0000-0000000000a4', true),
  ('7e7e7e90-0000-0000-0000-0000000000a5', false), ('7e7e7e90-0000-0000-0000-0000000000a6', false);
create temporary table claim_token_held (token uuid);
grant all on claim_token_held to authenticated;
set role authenticated;

-- Never agreed: as today.
select pg_temp.become('a1');
select pg_temp.check(pg_temp.send('c1', 4) = 'saved' and pg_temp.uses('c1') = 'ff-',
  'an account that never agreed sends a ride, no for both uses');

-- Agreeing.
select pg_temp.check(pg_temp.try('select public.give_consent(4::smallint, true)') = '22023 bad_consent_version',
  'an old text is refused');
select pg_temp.check(pg_temp.try('select public.give_consent(5::smallint, false)') = '22023 not_adult'
    and pg_temp.try('select public.give_consent(5::smallint, null)') = '22023 not_adult',
  '18 or over must be confirmed');
select pg_temp.check(pg_temp.try('select public.set_consent_choices(true, true)') = 'P0001 no_consent',
  'the choices need an agreement');
select pg_temp.check(g.agreed_at is not null and g.is_adult and not g.may_sell and not g.may_train
    and g.withdrawn_at is null, 'both choices are no unless said')
  from public.give_consent(5::smallint, true) g;
select public.give_consent(5::smallint, true);
select pg_temp.check(pg_temp.answers('a1') = 1, 'the same answer again adds nothing');
select pg_temp.check(pg_temp.send('c2', 5) = 'saved' and pg_temp.uses('c2') = 'ff-', 'no for both is copied');

-- The choices, copied to rides as they are sent.
select pg_temp.check(s.may_sell and s.may_train and s.consent_version = 5, 'both choices turned on')
  from public.set_consent_choices(true, true) s;
select pg_temp.check(pg_temp.uses('c2') = 'ff-', 'a yes does not reach rides already sent');
select pg_temp.check(pg_temp.send('c3', 5) = 'saved' and pg_temp.uses('c3') = 'tt-', 'yes for both is copied');
select pg_temp.check(pg_temp.send('c4', 4) = 'saved' and pg_temp.uses('c4') = 'ff-',
  'a ride made under text 4 stays no for both');
select public.give_consent(6::smallint, true, true, true);
select pg_temp.check(g.consent_version = 6 and g.may_sell, 'an answer to an older text changes nothing')
  from public.give_consent(5::smallint, true, false, false) g;
select pg_temp.check(pg_temp.answers('a1') = 3, 'three answers so far');
select public.set_consent_choices(false, true);
select pg_temp.check(pg_temp.uses('c3') = 'ft-', 'sale turned off reaches a ride already sent, training stays');
select public.set_consent_choices(true, null);
select pg_temp.check(pg_temp.uses('c3') = 'ff-', 'turned on again it does not; a choice left out is no');

-- What the caller says about a ride's uses is not read.
select pg_temp.become('a2');
select public.give_consent(5::smallint, true, false, true);
insert into public.contribution (id, contributor_id, format_version, rules_version, consent_version,
  started_at, ended_at, sent_at, distance_m, moving_s, standing_s, lost_s, point_count, events, gaps,
  may_sell, may_train, consent_withdrawn_at)
values ('7e7e7e90-0000-0000-0000-0000000000c5', '7e7e7e90-0000-0000-0000-0000000000a2', 2, 2, 5,
  now() - interval '2 hours', now() - interval '1 hour', now(), 100, 60, 10, 0, 0, '[]', '[]', true, false, null);
select pg_temp.check(pg_temp.uses('c5') = 'ft-', 'a ride inserted directly takes the account''s choices, not its own');

-- Own rows only, and no direct writes.
select pg_temp.check(pg_temp.answers('a1') = 0 and pg_temp.answers('a2') = 1, 'people read their own answers only');
select pg_temp.check(pg_temp.try($q$insert into public.contributor_consent (contributor_id, is_adult, withdrawn_at)
    values ('7e7e7e90-0000-0000-0000-0000000000a2', true, now())$q$) like '42501 %'
  and pg_temp.try('update public.contributor_consent set may_sell = true') like '42501 %'
  and pg_temp.try('delete from public.contributor_consent') like '42501 %', 'no one writes an answer directly');

-- Withdrawing.
select pg_temp.become('a1');
select pg_temp.check(w.withdrawn_at is not null and w.agreed_at is not null and not w.may_sell and not w.may_train,
  'withdrawing answers the withdrawn row') from public.withdraw_consent() w;
select pg_temp.check(pg_temp.uses('c1') = 'ffw' and pg_temp.uses('c2') = 'ffw' and pg_temp.uses('c3') = 'ffw'
    and pg_temp.uses('c4') = 'ffw', 'every ride of the account is marked, and its owner still reads them');
select pg_temp.check(pg_temp.answers('a1') = 6, 'withdrawing adds one answer');
select public.withdraw_consent();
select pg_temp.check(pg_temp.answers('a1') = 6, 'withdrawing twice adds nothing');
select pg_temp.check(pg_temp.try($q$select pg_temp.send('c6', 4)$q$) = 'P0001 consent_withdrawn'
    and pg_temp.try($q$select pg_temp.send('c6', 5)$q$) = 'P0001 consent_withdrawn',
  'a withdrawn account''s ride is refused with its own error');
select pg_temp.check(pg_temp.send('c1', 4) = 'already saved', 'a resend of a stored ride is still answered');
select pg_temp.check(pg_temp.try($q$insert into public.hinto (contribution_id, seq, started_at, seconds, lat, lng, rules_version)
    values ('7e7e7e90-0000-0000-0000-0000000000c1', 0, now(), 10, 14.6, 121.0, 2)$q$) like '42501 %',
  'and adds nothing to a ride it sent');
select pg_temp.check(pg_temp.try('select public.set_consent_choices(true, true)') = 'P0001 consent_withdrawn'
    and pg_temp.try('select public.give_consent(6::smallint, true)') = 'P0001 consent_withdrawn',
  'agreeing after a withdrawal must be said');

-- Someone else's ride is untouched.
select pg_temp.become('a2');
select pg_temp.check(pg_temp.uses('c5') = 'ft-', 'another account''s ride keeps its choices');

-- Agreeing again.
select pg_temp.become('a1');
select pg_temp.check(g.withdrawn_at is null and g.may_sell and g.agreed_at is not null, 'agreeing again')
  from public.give_consent(6::smallint, true, true, true, true) g;
select pg_temp.check(pg_temp.uses('c1') = 'ffw' and pg_temp.uses('c3') = 'ffw', 'the marked rides stay marked');
select pg_temp.check(pg_temp.send('c6', 6) = 'saved' and pg_temp.uses('c6') = 'tt-', 'a new ride takes the new choices');

-- Never agreed, withdraws, then claims a phone's ride.
select pg_temp.become('a4');
select pg_temp.check(pg_temp.send('c7', 4) = 'saved', 'an anonymous phone sends a ride, as today');
select pg_temp.check(pg_temp.try('select public.withdraw_consent()') = '42501 not_an_account',
  'the calls are for accounts');
insert into claim_token_held select public.begin_claim();
select pg_temp.become('a3');
select pg_temp.check(w.withdrawn_at is not null and w.agreed_at is null and w.consent_version is null,
  'an account that never agreed can withdraw') from public.withdraw_consent() w;
select pg_temp.check(public.finish_claim((select token from claim_token_held)) = 1, 'the claim still works');
select pg_temp.check(pg_temp.uses('c7') = 'ffw', 'a ride claimed by a withdrawn account is marked');

-- Deleting the rides sent: with the withdrawal, and by themselves.
select pg_temp.become('a6');
select pg_temp.check(pg_temp.send('d1', 4) = 'saved' and pg_temp.send('d2', 4) = 'saved', 'two rides to delete');
reset role;
insert into public.point_batch (contribution_id, seq, month, first_at, first_lat, first_lng,
  point_count, dt_ms, dlat, dlng, accuracy_m)
values ('7e7e7e90-0000-0000-0000-0000000000d1', 0, date_trunc('month', now())::date, now() - interval '2 hours',
  14600000, 121000000, 2, '{0,1000}', '{0,10}', '{0,10}', '{5,5}');
insert into public.hinto (contribution_id, seq, started_at, seconds, lat, lng, rules_version)
values ('7e7e7e90-0000-0000-0000-0000000000d1', 0, now() - interval '2 hours', 10, 14.6, 121.0, 2);
insert into public.stop (id, owner_id, name, kind, point) values ('7e7e7e90-0000-0000-0000-0000000000b1',
  '7e7e7e90-0000-0000-0000-0000000000a5', 'Consent check', 'hintuan', '{"type":"Point","coordinates":[121.31,14.6]}');
insert into public.contribution_use (contribution_id, kind, subject_id, editor_id)
values ('7e7e7e90-0000-0000-0000-0000000000d1', 'hintuan', '7e7e7e90-0000-0000-0000-0000000000b1', null);
set role authenticated;
select pg_temp.check(w.withdrawn_at is not null, 'withdrawing and deleting the rides at once')
  from public.withdraw_consent(delete_rides => true) w;
reset role;
select pg_temp.check(not exists (select 1 from public.contribution where contributor_id = '7e7e7e90-0000-0000-0000-0000000000a6')
    and not exists (select 1 from public.point_batch where contribution_id = '7e7e7e90-0000-0000-0000-0000000000d1')
    and not exists (select 1 from public.hinto where contribution_id = '7e7e7e90-0000-0000-0000-0000000000d1')
    and not exists (select 1 from public.contribution_use where contribution_id = '7e7e7e90-0000-0000-0000-0000000000d1'),
  'the rides go with their points, hintos and uses');
select pg_temp.check(exists (select 1 from public.stop where id = '7e7e7e90-0000-0000-0000-0000000000b1' and status = 'approved'),
  'a published hintuan drawn from one stays');
delete from public.stop where id = '7e7e7e90-0000-0000-0000-0000000000b1';
select pg_temp.check(pg_temp.uses('c5') = 'ft-' and pg_temp.uses('c6') = 'tt-', 'no one else''s ride goes');
set role authenticated;
select pg_temp.check(pg_temp.try($q$select pg_temp.send('d1', 4)$q$) = 'P0001 consent_withdrawn',
  'a deleted ride is not taken again from a phone that still has it');
select pg_temp.check(public.delete_my_rides() = 0, 'nothing left to delete is no error');
select pg_temp.become('a3');
select pg_temp.check(public.delete_my_rides() = 1, 'and later, by themselves');
select pg_temp.check((select withdrawn_at is not null from public.contributor_consent order by id desc limit 1),
  'the answer stays when the rides go');

-- The number is optional.
select pg_temp.check(pg_temp.try($q$select public.set_profile('Juan', '+639171234567')$q$) = 'ok'
    and pg_temp.try($q$select public.set_profile('Juan', '0917')$q$) = '22023 bad_phone'
    and pg_temp.try($q$select public.set_profile('', null)$q$) = '22023 bad_name', 'set_profile as before with a number');
select pg_temp.check(pg_temp.try($q$select public.set_profile('Juan', null)$q$) = 'ok'
    and pg_temp.try($q$select public.set_profile('Juan', ' ')$q$) = 'ok'
    and pg_temp.try($q$select public.set_profile(name => 'Maria')$q$) = 'ok', 'and with none');
-- As postgres: a signed-in user may not read the number column.
reset role;
select pg_temp.check((select phone is null and name = 'Maria' from public.contributor
    where id = '7e7e7e90-0000-0000-0000-0000000000a3'), 'a number taken away is gone');
set role authenticated;

-- Deleting: by the person, and by the dashboard.
select pg_temp.become('a5');
select public.give_consent(5::smallint, true, true, true);
select pg_temp.check(pg_temp.send('c8', 5) = 'saved' and pg_temp.uses('c8') = 'tt-', 'a ride of the account to delete');
select pg_temp.check(pg_temp.try('select public.delete_my_account()') = 'P0001 delete_uploads_refused'
    and pg_temp.try('select public.delete_my_account(true)') = 'P0001 delete_uploads_refused',
  'an old app that promises the uploads go is still refused');
select public.delete_my_account(false);
reset role;
delete from auth.users where id = '7e7e7e90-0000-0000-0000-0000000000a2';
delete from auth.users where id = '7e7e7e90-0000-0000-0000-0000000000a1';
select pg_temp.check(pg_temp.uses('c8') = 'ffw' and pg_temp.uses('c5') = 'ffw' and pg_temp.uses('c6') = 'ffw',
  'deleting an account marks its rides, both ways');
select pg_temp.check((select bool_and(unlinked and contributor_id is null and start_name is null
      and events = '[{"kind":"mark","at":10},{"kind":"mark","at":20}]'::jsonb)
    from public.contribution where id in ('7e7e7e90-0000-0000-0000-0000000000c8',
      '7e7e7e90-0000-0000-0000-0000000000c6', '7e7e7e90-0000-0000-0000-0000000000c1')),
  'and clears the notes on their stops, keeping each stop and its time');
select pg_temp.check(pg_temp.answers('a1') + pg_temp.answers('a2') + pg_temp.answers('a5') = 0,
  'its answers go with it');

-- Never edited.
select pg_temp.check(pg_temp.try('update public.contributor_consent set is_adult = true') = 'P0001 contributor_consent is never edited',
  'an answer is never edited, not even by postgres');

rollback;

-- Part two: read-only.
select * from (values
  (1, 'contributor_consent: row security on, one policy, read your own',
   (select relrowsecurity from pg_class where oid = 'public.contributor_consent'::regclass)
   and (select count(*) = 1 and bool_and(polcmd = 'r') from pg_policy
        where polrelid = 'public.contributor_consent'::regclass)),
  (2, 'signed-in users only read it; no other API role reaches it',
   has_table_privilege('authenticated', 'public.contributor_consent', 'select')
   and not has_table_privilege('authenticated', 'public.contributor_consent', 'insert, update, delete, truncate')
   and not has_table_privilege('anon', 'public.contributor_consent', 'select, insert, update, delete, truncate')
   and not has_table_privilege('service_role', 'public.contributor_consent', 'select, insert, update, delete, truncate')),
  (3, 'the four calls: definers, pinned path, signed-in users only',
   (select count(*) = 4 and bool_and(prosecdef and proconfig = array['search_path=""']
       and has_function_privilege('authenticated', oid, 'execute') and not has_function_privilege('anon', oid, 'execute'))
      from pg_proc where pronamespace = 'public'::regnamespace
        and proname in ('give_consent', 'set_consent_choices', 'withdraw_consent', 'delete_my_rides'))),
  (4, 'the helpers: pinned path, run by no API role',
   (select count(*) = 7 and bool_and(proconfig = array['search_path=""']
       and not has_function_privilege('anon', oid, 'execute')
       and not has_function_privilege('authenticated', oid, 'execute')
       and not has_function_privilege('service_role', oid, 'execute'))
      from pg_proc where pronamespace = 'private'::regnamespace
        and proname in ('consent_not_edited', 'current_consent', 'lock_own_contributor', 'record_consent',
          'events_without_notes', 'unlink_rides_of', 'delete_rides_of'))),
  (5, 'an answer cannot be edited: the trigger is on',
   exists (select 1 from pg_trigger where tgrelid = 'public.contributor_consent'::regclass
           and tgname = 'contributor_consent_not_edited' and tgenabled = 'O')),
  (6, 'contribution has the two uses, no unless said, and the mark',
   (select count(*) = 2 from information_schema.columns
      where table_schema = 'public' and table_name = 'contribution' and column_name in ('may_sell', 'may_train')
        and is_nullable = 'NO' and column_default = 'false')
   and exists (select 1 from pg_constraint where conrelid = 'public.contribution'::regclass
               and conname = 'contribution_withdrawn_uses')),
  (7, 'every ride made under texts 1 to 4 is no for both',
   not exists (select 1 from public.contribution where consent_version < 5 and (may_sell or may_train))),
  (8, 'every ride of a deleted account is marked and holds no note',
   not exists (select 1 from public.contribution
               where unlinked and (consent_withdrawn_at is null or jsonb_path_exists(events, '$[*].note')))),
  (9, 'set_profile: the number may be left out, signed-in users only',
   (select pronargdefaults = 1 and not has_function_privilege('anon', oid, 'execute')
       and has_function_privilege('authenticated', oid, 'execute')
      from pg_proc where oid = 'public.set_profile(text, text)'::regprocedure)),
  (10, 'only a ride''s own points, hintos and uses refer to it, and go with it',
   not exists (select 1 from pg_constraint
               where contype = 'f' and confrelid = 'public.contribution'::regclass
                 and (confdeltype <> 'c' or conrelid::regclass::text !~ '^(public\.)?(contribution_use|hinto|point_batch(_.*)?)$'))),
  (11, 'the ledger has contributor_consent once',
   (select count(*) = 1 from supabase_migrations.schema_migrations where name = 'contributor_consent'))
) as c(n, what, ok) order by n;
