-- Para — check 20261223090000_contributor_consent.sql on the live project, after its apply.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it. Part one adds test users
-- with rides and rolls all of it back: it raises "FAILED: ..." on the first wrong result, and ends
-- with ROLLBACK and no error. It proves:
--   - an account that never agreed sends a ride as today's app does, no for both uses;
--   - give_consent refuses an old text and anyone not 18 or over, takes no for both unless told
--     yes, and adds nothing for the same answer again;
--   - an answer that arrives late, to the text agreed to or an older one, never turns a choice on,
--     and a no in it still turns one off;
--   - a ride takes a choice only if it began with that choice already on: not one begun before,
--     nor one made under text 4, nor one from a phone whose clock is wrong; what the caller itself
--     says about a ride's uses is not read, and an editor can't change them;
--   - a choice turned off goes to no on every ride sent, and back on it changes none of them;
--   - set_consent_choices keeps a choice it is not told of, and told of neither adds nothing;
--   - people read their own answers only and write none but through the calls, and an answer is
--     never edited, not even by postgres;
--   - withdrawing marks every ride of that account and no one else's; its rides are then refused
--     with consent_withdrawn (P0001), a resend of a stored one still answers "already saved", its
--     points and hintos are refused, and it still reads its rides;
--   - an editor's new use of a withdrawn ride is refused, uses already recorded stay, and a hintuan's
--     other rides are still recorded; the studio reads which rides are withdrawn;
--   - a deleted account's ride may still be used, also past its 24 months, unless its person had
--     withdrawn before;
--   - agreeing again needs to be said, not to an older text, and leaves the marks;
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
-- Its times are by the phone's clock, from now: a clock an hour fast says sent '1 hour'.
create function pg_temp.send(ride text, consent integer, began interval default '-2 hours',
  ended interval default '-1 hour', sent interval default '0') returns text language sql as $$
  select public.save_contribution(jsonb_build_object(
    'id', '7e7e7e90-0000-0000-0000-0000000000' || ride, 'format_version', 2, 'rules_version', 2,
    'consent_version', consent, 'started_at', now() + began,
    'ended_at', now() + ended, 'sent_at', now() + sent, 'distance_m', 100, 'moving_s', 60,
    'standing_s', 10, 'lost_s', 0, 'point_count', 0, 'start_name', 'Cubao',
    'events', '[{"kind":"mark","at":10,"note":"check words"},{"kind":"mark","at":20}]'::jsonb));
$$;
grant execute on function pg_temp.send(text, integer, interval, interval, interval) to authenticated;
-- The account's answer as if its choices were turned on that long ago; null, off. One transaction
-- has one now(), so no ride here could begin after a choice turned on here.
create function pg_temp.on_since(who text, version integer, sell interval, train interval) returns void
language sql security definer as $$
  insert into public.contributor (id) values (('7e7e7e90-0000-0000-0000-0000000000' || who)::uuid) on conflict do nothing;
  insert into public.contributor_consent (contributor_id, consent_version, is_adult, may_sell, may_train,
    may_sell_since, may_train_since, agreed_at)
  values (('7e7e7e90-0000-0000-0000-0000000000' || who)::uuid, version, true, sell is not null, train is not null,
    now() - sell, now() - train, now() - interval '1 day');
$$;
grant execute on function pg_temp.on_since(text, integer, interval, interval) to authenticated;
-- Records that an editor used a ride, as the studio does.
create function pg_temp.use(ride text, what text, onto text) returns text language plpgsql as $$
begin
  insert into public.contribution_use (contribution_id, kind, subject_id)
  values (('7e7e7e90-0000-0000-0000-0000000000' || ride)::uuid, what, ('7e7e7e90-0000-0000-0000-0000000000' || onto)::uuid)
  on conflict (contribution_id, kind, subject_id) do nothing;
  return 'ok';
exception when others then
  return sqlstate || ' ' || split_part(sqlerrm, ':', 1);
end $$;
grant execute on function pg_temp.use(text, text, text) to authenticated;
create function pg_temp.used(ride text) returns bigint language sql as $$
  select count(*) from public.contribution_use where contribution_id = ('7e7e7e90-0000-0000-0000-0000000000' || ride)::uuid;
$$;
grant execute on function pg_temp.used(text) to authenticated;
-- may_sell, may_train and the mark, as three letters: "tf-" may be sold, may not train, no mark; w
-- its person withdrew, d the account was deleted.
create function pg_temp.uses(ride text) returns text language sql as $$
  select left(may_sell::text, 1) || left(may_train::text, 1)
    || case when consent_withdrawn_at is not null then 'w' when account_deleted_at is not null then 'd' else '-' end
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
  ('7e7e7e90-0000-0000-0000-0000000000a5', false), ('7e7e7e90-0000-0000-0000-0000000000a6', false),
  ('7e7e7e90-0000-0000-0000-0000000000e1', false);
insert into private.editor (user_id) values ('7e7e7e90-0000-0000-0000-0000000000e1');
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

-- The choices, taken by a ride only if it began with them on.
select pg_temp.check(s.may_sell and s.may_train and s.consent_version = 5, 'both choices turned on')
  from public.set_consent_choices(true, true) s;
select pg_temp.check(pg_temp.uses('c2') = 'ff-', 'a yes does not reach rides already sent');
select pg_temp.check(pg_temp.send('c3', 5) = 'saved' and pg_temp.uses('c3') = 'ff-',
  'nor one begun before the yes and sent after it');
select pg_temp.on_since('a1', 5, '3 hours', '90 minutes');
select pg_temp.check(pg_temp.send('d3', 5) = 'saved' and pg_temp.uses('d3') = 'tf-', 'each choice counts from its own time');
select pg_temp.on_since('a1', 5, '3 hours', '3 hours');
select pg_temp.check(pg_temp.send('c4', 5) = 'saved' and pg_temp.uses('c4') = 'tt-', 'a ride begun with both on takes both');
select pg_temp.check(pg_temp.send('d4', 5, '-4 hours', '-2 hours') = 'saved' and pg_temp.uses('d4') = 'ff-',
  'one begun before and ended after does not');
select pg_temp.check(pg_temp.send('d5', 4) = 'saved' and pg_temp.uses('d5') = 'ff-', 'one made under text 4 stays no for both');

-- A phone with a wrong clock.
select pg_temp.check(pg_temp.send('d6', 5, '1 hour', '2 hours') = 'saved' and pg_temp.uses('d6') = 'ff-',
  'a ride that begins in the future is no');
select pg_temp.check(pg_temp.send('d7', 5, '19 hours', '20 hours', '24 hours') = 'saved' and pg_temp.uses('d7') = 'ff-',
  'so is one from a clock a day fast');
select pg_temp.check(pg_temp.send('d8', 5, '-179 minutes', '-1 hour', '50 seconds') = 'saved' and pg_temp.uses('d8') = 'tt-'
    and pg_temp.send('d9', 5, '-179 minutes -40 seconds', '-1 hour', '50 seconds') = 'saved' and pg_temp.uses('d9') = 'ff-',
  'a clock seconds fast is allowed, and gains nothing by it');
select pg_temp.check(pg_temp.send('da', 5, '-2 hours', '5 minutes') = 'saved' and pg_temp.uses('da') = 'ff-',
  'one that ends after it was sent is no: the clock was put back');
select pg_temp.check(pg_temp.send('db', 5, '-2 hours', '-90 minutes', '-1 hour') = 'saved' and pg_temp.uses('db') = 'ff-',
  'so is one from a clock an hour slow');

-- An editor uses the ride while it may, and can't change what may be done with it.
select pg_temp.become('e1');
select pg_temp.check(pg_temp.use('c4', 'direction', 'b2') = 'ok', 'an editor records a use, as today');
select pg_temp.check(pg_temp.try('update public.contribution set may_sell = true') like '42501 %'
    and pg_temp.try('update public.contribution set may_train = true') like '42501 %'
    and pg_temp.try('update public.contribution set consent_withdrawn_at = null') like '42501 %'
    and pg_temp.try('update public.contribution set account_deleted_at = null') like '42501 %',
  'an editor cannot change a ride''s uses or marks');
select pg_temp.become('a1');

-- Answers that arrive late, from a phone that had no signal.
select pg_temp.check(g.consent_version = 6 and g.may_sell and g.may_sell_since < now() - interval '2 hours',
  'a newer text keeps a choice on since it was turned on') from public.give_consent(6::smallint, true, true, true) g;
select pg_temp.check(g.consent_version = 6 and not g.may_sell and g.may_train, 'a no to an older text still turns the choice off')
  from public.give_consent(5::smallint, true, false, true) g;
select pg_temp.check(pg_temp.uses('c4') = 'ft-', 'on the rides already sent too, the other choice stays');
select pg_temp.check(not g.may_sell and g.may_train, 'a yes to an older text turns nothing on')
  from public.give_consent(5::smallint, true, true, true) g;
select pg_temp.check(not g.may_sell and g.may_train, 'nor does a yes to the same text')
  from public.give_consent(6::smallint, true, true, true) g;
select pg_temp.check(pg_temp.answers('a1') = 6, 'and neither is recorded as an answer');
select pg_temp.check(not g.may_sell and not g.may_train and g.agreed_at is not null, 'a no to the same text turns the choice off')
  from public.give_consent(6::smallint, true) g;
select pg_temp.check(s.may_sell and not s.may_train and s.may_sell_since > now(), 'the choice itself turns it on again, from now')
  from public.set_consent_choices(true, null) s;
select pg_temp.check(pg_temp.uses('c4') = 'ff-' and pg_temp.answers('a1') = 8, 'and changes no ride already sent');

-- One choice changed alone, as the app sends it: the other, left out or null, stays as it is here.
select pg_temp.check(s.may_sell and s.may_train, 'training turned on alone leaves selling on')
  from public.set_consent_choices(may_train => true) s;
select pg_temp.check(s.may_sell and not s.may_train, 'training turned off with a null for selling leaves selling on')
  from public.set_consent_choices(null, false) s;
select public.set_consent_choices(may_train => true);
select pg_temp.check(not s.may_sell and s.may_train, 'selling turned off alone leaves training on')
  from public.set_consent_choices(may_sell => false) s;
select pg_temp.check(pg_temp.answers('a1') = 12, 'each of them is an answer');
select pg_temp.check(not s.may_sell and s.may_train, 'neither named: nothing changes') from public.set_consent_choices() s;
select pg_temp.check(not s.may_sell and s.may_train, 'nor with a null for both') from public.set_consent_choices(null, null) s;
select pg_temp.check(pg_temp.answers('a1') = 12, 'and no answer is added');

-- What the caller says about a ride's uses is not read.
select pg_temp.on_since('a2', 5, null, '3 hours');
select pg_temp.become('a2');
insert into public.contribution (id, contributor_id, format_version, rules_version, consent_version,
  started_at, ended_at, sent_at, distance_m, moving_s, standing_s, lost_s, point_count, events, gaps,
  may_sell, may_train, consent_withdrawn_at, account_deleted_at)
values ('7e7e7e90-0000-0000-0000-0000000000c5', '7e7e7e90-0000-0000-0000-0000000000a2', 2, 2, 5,
  now() - interval '2 hours', now() - interval '1 hour', now(), 100, 60, 10, 0, 0, '[]', '[]', true, false, now(), now());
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
select pg_temp.check(pg_temp.answers('a1') = 13, 'withdrawing adds one answer');
select public.withdraw_consent();
select pg_temp.check(pg_temp.answers('a1') = 13, 'withdrawing twice adds nothing');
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

-- The studio, after the withdrawal.
select pg_temp.become('e1');
select pg_temp.check((select consent_withdrawn_at is not null from public.contribution
    where id = '7e7e7e90-0000-0000-0000-0000000000c4'), 'an editor reads which rides are withdrawn');
select pg_temp.check(pg_temp.used('c4') = 1 and pg_temp.use('c4', 'direction', 'b2') = 'ok' and pg_temp.used('c4') = 1,
  'a use recorded before stays, and saving it again is no error');
select pg_temp.check(pg_temp.use('c4', 'direction', 'b3') = 'P0001 ride_withdrawn' and pg_temp.used('c4') = 1,
  'a new use of a withdrawn ride is refused');
insert into public.contribution_use (contribution_id, kind, subject_id)
select id, 'hintuan', '7e7e7e90-0000-0000-0000-0000000000b4' from public.contribution
where id in ('7e7e7e90-0000-0000-0000-0000000000c4', '7e7e7e90-0000-0000-0000-0000000000c5')
on conflict (contribution_id, kind, subject_id) do nothing;
select pg_temp.check(pg_temp.used('c4') = 1 and pg_temp.used('c5') = 1,
  'a hintuan is recorded against the other rides it came from, not the withdrawn one');
select pg_temp.check(pg_temp.use('c5', 'direction', 'b3') = 'ok' and pg_temp.used('c5') = 2, 'any other ride is used as before');

-- Agreeing again.
select pg_temp.become('a1');
select pg_temp.check(pg_temp.try('select public.give_consent(5::smallint, true, agree_again => true)') = '22023 bad_consent_version',
  'not to an older text than before');
select pg_temp.check(g.withdrawn_at is null and g.may_sell and g.agreed_at is not null, 'agreeing again')
  from public.give_consent(6::smallint, true, true, true, true) g;
select pg_temp.check(pg_temp.uses('c1') = 'ffw' and pg_temp.uses('c3') = 'ffw', 'the marked rides stay marked');
select pg_temp.on_since('a1', 6, '3 hours', '3 hours');
select pg_temp.check(pg_temp.send('c6', 6) = 'saved' and pg_temp.uses('c6') = 'tt-', 'a new ride takes the new choices');
select pg_temp.become('e1');
select pg_temp.check(pg_temp.use('c4', 'direction', 'b3') = 'P0001 ride_withdrawn' and pg_temp.use('c6', 'direction', 'b3') = 'ok',
  'the rides from before stay out of new drawing, the new one does not');

-- Never agreed, withdraws, then claims a phone's ride.
select pg_temp.become('a4');
select pg_temp.check(pg_temp.send('c7', 4) = 'saved', 'an anonymous phone sends a ride, as today');
select pg_temp.check(pg_temp.try('select public.withdraw_consent()') = '42501 not_an_account',
  'the calls are for accounts');
insert into claim_token_held select public.begin_claim();
select pg_temp.become('a3');
select pg_temp.check(w.withdrawn_at is not null and w.agreed_at is null and w.consent_version is null
    and w.is_adult is null, 'an account that never agreed can withdraw, its age never asked') from public.withdraw_consent() w;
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
select pg_temp.on_since('a5', 5, '3 hours', '3 hours');
select pg_temp.check(pg_temp.send('c8', 5) = 'saved' and pg_temp.uses('c8') = 'tt-', 'a ride of the account to delete');
select pg_temp.check(pg_temp.try('select public.delete_my_account()') = 'P0001 delete_uploads_refused'
    and pg_temp.try('select public.delete_my_account(true)') = 'P0001 delete_uploads_refused',
  'an old app that promises the uploads go is still refused');
select public.delete_my_account(false);
reset role;
delete from auth.users where id = '7e7e7e90-0000-0000-0000-0000000000a2';
delete from auth.users where id = '7e7e7e90-0000-0000-0000-0000000000a1';
select pg_temp.check(pg_temp.uses('c8') = 'ffd' and pg_temp.uses('c5') = 'ffd' and pg_temp.uses('c6') = 'ffd',
  'deleting an account marks its rides, both ways');
select pg_temp.check(pg_temp.uses('c4') = 'ffw' and (select account_deleted_at is not null from public.contribution
    where id = '7e7e7e90-0000-0000-0000-0000000000c4'), 'a ride withdrawn before stays withdrawn');
-- As retirement leaves a ride at 24 months.
update public.contribution set unlinked = false
  where id in ('7e7e7e90-0000-0000-0000-0000000000c5', '7e7e7e90-0000-0000-0000-0000000000c4');
set role authenticated;
select pg_temp.become('e1');
select pg_temp.check(pg_temp.use('c8', 'direction', 'b5') = 'ok' and pg_temp.use('c5', 'direction', 'b5') = 'ok',
  'a deleted account''s ride may still be drawn from, also past 24 months');
select pg_temp.check(pg_temp.use('c4', 'direction', 'b5') = 'P0001 ride_withdrawn', 'one withdrawn before may not');
reset role;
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
   (select count(*) = 8 and bool_and(proconfig = array['search_path=""']
       and not has_function_privilege('anon', oid, 'execute')
       and not has_function_privilege('authenticated', oid, 'execute')
       and not has_function_privilege('service_role', oid, 'execute'))
      from pg_proc where pronamespace = 'private'::regnamespace
        and proname in ('consent_not_edited', 'current_consent', 'lock_own_contributor', 'record_consent',
          'events_without_notes', 'unlink_rides_of', 'delete_rides_of',
          'refuse_withdrawn_use'))),
  (5, 'an answer is not edited, and a withdrawn ride takes no new use: both triggers are on',
   (select count(*) = 2 from pg_trigger where tgenabled = 'O'
      and ((tgrelid = 'public.contributor_consent'::regclass and tgname = 'contributor_consent_not_edited')
        or (tgrelid = 'public.contribution_use'::regclass and tgname = 'contribution_use_not_withdrawn')))),
  (6, 'contribution has the two uses, no unless said, and the two marks',
   (select count(*) = 2 from information_schema.columns
      where table_schema = 'public' and table_name = 'contribution' and column_name in ('may_sell', 'may_train')
        and is_nullable = 'NO' and column_default = 'false')
   and (select count(*) = 2 from information_schema.columns
        where table_schema = 'public' and table_name = 'contribution'
          and column_name in ('consent_withdrawn_at', 'account_deleted_at'))
   and exists (select 1 from pg_constraint where conrelid = 'public.contribution'::regclass
               and conname = 'contribution_withdrawn_uses')),
  (7, 'every ride made under texts 1 to 4 is no for both',
   not exists (select 1 from public.contribution where consent_version < 5 and (may_sell or may_train))),
  (8, 'every ride of a deleted account is marked and holds no note',
   not exists (select 1 from public.contribution
               where unlinked and (account_deleted_at is null or jsonb_path_exists(events, '$[*].note')))),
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
