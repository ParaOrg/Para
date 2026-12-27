-- Para — apply 20261223090000_contributor_consent.sql to the live project, in one run.
--
-- FIRST run 20261223090000_contributor_consent_count.sql: it changes nothing and says how many rides step 3 touches.
-- Then paste this whole file into the SQL editor (role: postgres) and run it once. One transaction:
-- if any check fails it raises, and nothing at all is changed, ledger included. A second run stops
-- at step 1 and changes nothing. Afterwards: 20261223090000_contributor_consent_check.sql.
-- Undo: 20261223090000_contributor_consent_revert.sql.
--
-- "canceling statement due to lock timeout" means a table was busy for more than 5 seconds. Nothing
-- was changed: wait a minute and run the whole file again.
--
--   1. Checks the project is as this expects.
--   2. The migration: a table, four columns, functions. It changes no ride.
--   3. ONE-TIME CLEAN-UP. The only step that changes rides already stored, and only those left by
--      accounts already deleted: it erases the notes typed on their stops, for good, and marks them
--      as a deleted account's. The revert does not bring the notes back.
--   4. Checks the result.
--   5. The ledger row.

begin;
-- Stops rather than keep the app waiting behind a busy table.
set local lock_timeout = '5s';

-- 1. Before: this has not run, and every function it replaces is the one it was written from.
do $$
declare
  f record;
begin
  if exists (select 1 from supabase_migrations.schema_migrations where name = 'contributor_consent') then
    raise exception 'contributor_consent: already applied. Nothing was changed.';
  end if;
  if to_regclass('public.contributor_consent') is not null then
    raise exception 'contributor_consent: the table is already there. Nothing was changed.';
  end if;
  for f in select * from (values
    ('private.can_contribute()', 'c43cd137d5df68207f835f78f5a257a0'),
    ('private.contribution_stamp()', 'ef3012dbf9cdf67a92e99aba062ec9b8'),
    ('private.unlink_contributions()', '8be32cd5f364e850623d8b13c4c3dfd4'),
    ('public.delete_my_account(boolean)', '764d2e57085183a190bbf95cad55015e'),
    ('public.finish_claim(uuid)', 'ee39f74f9680b6186710b060c385b252'),
    ('public.set_profile(text, text)', '6ad92f3ac147b02589280c1f69d96779')
  ) as t (signature, text_md5) loop
    if (select md5(replace(prosrc, E'\r', '')) from pg_proc where oid = to_regprocedure(f.signature))
       is distinct from f.text_md5 then
      raise exception 'contributor_consent: % is not as the schema snapshot has it. Nothing was changed.', f.signature;
    end if;
  end loop;
end $$;

-- 2. The migration.
-- >>> supabase/migrations/20261223090000_contributor_consent.sql, unchanged
-- Para — contributor_consent: what each account agreed to, withdrawing it, and a mark on every ride
--
-- Plan "Record and Account inside the commuter app", ticket C1. Until now "consent" was a version
-- number on each ride; nothing said who agreed, to what, or when.
--
--   public.contributor_consent
--                  one row for every answer an account gives, never edited: the text's version, 18
--                  or over, may be sold or licensed, may train machine learning, and when. The row
--                  with the highest id is the account's answer now; no row, it was never asked.
--                  Beside each choice, since when it has been on without a break.
--   contribution.may_sell, .may_train, .consent_withdrawn_at, .account_deleted_at
--                  the same on each ride, because deleting an account unlinks its rides from the
--                  person, so a mark on the account alone would be lost. Two marks, because they
--                  differ: a withdrawn ride is not drawn from again, one of a deleted account may
--                  be (ADR 0004). A person who withdrew and then deleted the account leaves both.
--
-- The calls, all for a signed-in account, and all but the last answering its row as it now stands
-- (the app also reads that row itself, for "You agreed on" and "You withdrew on"):
--   give_consent(consent_version, is_adult, may_sell, may_train, agree_again)
--                  Both choices are no unless said. For an account that already agreed to this text
--                  or a newer one it only ever turns a choice off: it may have waited on a phone
--                  with no signal while another said no. After a withdrawal it needs agree_again,
--                  and a text no older than the one agreed to before.
--   set_consent_choices(may_sell, may_train)
--                  The one way to turn a choice on once its text is agreed to. A choice left out,
--                  or null, stays as it stands here: a phone sends only the box that was tapped,
--                  so it never undoes a no given on another phone that it has not heard of.
--   withdraw_consent(delete_rides)
--                  Also for an account that never agreed here: "agreed by having an account"
--                  (version 4) can be withdrawn too. With delete_rides, no unless said, every ride
--                  it sent is deleted in the same step.
--   delete_my_rides()
--                  The same deletion by itself, for later. Answers how many went.
-- Errors: not_signed_in, not_an_account (42501); bad_consent_version, not_adult (22023);
-- consent_withdrawn, no_consent (P0001).
--
-- A ride takes the account's two choices as it is sent, each only if the ride was made under text 5
-- or later and began with that choice already on, by the server's clock. A ride that began while it
-- was no stays no, and so does one whose times can't be trusted. Turning a choice off, or
-- withdrawing, sets it to no on every ride already sent. Nothing sets it back to yes: not turning
-- the choice on, not agreeing again. Every ride already in the table is no for both.
--
-- Withdrawn, an account's rides are refused with its own error, consent_withdrawn, on every phone.
-- P0001 and not 42501: the app on phones today reads 42501 as "this phone is blocked", and P0001 as
-- refused, which keeps the ride on the phone. A resend of a ride already on Para still answers
-- "already saved". Routes drawn from the rides, and the account's own view of them, stay.
-- An account that never agreed is still taken, as today.
--
-- Deleting rides takes everything recorded in them: points, hintos, stops, notes, and the record of
-- what they were used for. Nothing on the map refers to a ride, so a published route, a hotspot or a
-- draft drawn from one stays as it is. Only rides still the account's own go: one past its 24
-- months, or left by a deleted account, is no one's.
--
-- An editor may draw nothing new from a withdrawn ride: contribution_use, the record of what each
-- ride was used for, refuses it (ride_withdrawn, P0001). Uses already recorded stay. A hintuan is
-- recorded against every ride that waited inside its outline, in one statement, so there a withdrawn
-- ride is left out and the others are kept.
--
-- Deleting an account, or its user from the dashboard, now counts as withdrawing for both uses: its
-- rides are no for both, and marked. It also clears the notes typed on stops (events[].note), which
-- it left behind until now; each stop keeps its time, which is what places it on the ride's points.
--
-- set_profile no longer needs a phone number: left out, null or blank stores none. One given is held to
-- the same form as before.
--
-- Safe with the pages and apps already out: they name the columns they read, send nothing new, and
-- every call they make keeps its name, arguments and answers.
--
-- Written, not applied: the owner applies it, as postgres, from supabase/apply/20261223090000_contributor_consent_apply.sql,
-- which also cleans rides left by past account deletions, as its own step. Undo:
-- supabase/apply/20261223090000_contributor_consent_revert.sql.

-- ------------------------------------------------------------------ the record

create table public.contributor_consent (
  id bigint generated always as identity primary key,
  contributor_id uuid not null references public.contributor (id) on delete cascade,
  -- Texts 1 to 4 are only ever on rides: they asked nothing this table records.
  consent_version smallint check (consent_version >= 5),
  -- Null: never asked. An account that never agreed can withdraw.
  is_adult boolean,
  may_sell boolean not null default false,
  may_train boolean not null default false,
  may_sell_since timestamptz,
  may_train_since timestamptz,
  agreed_at timestamptz,
  withdrawn_at timestamptz,
  recorded_at timestamptz not null default clock_timestamp(),
  constraint contributor_consent_agreed
    check ((agreed_at is null) = (consent_version is null) and (agreed_at is null or is_adult is true)),
  constraint contributor_consent_since
    check (may_sell = (may_sell_since is not null) and may_train = (may_train_since is not null)),
  constraint contributor_consent_answered check (agreed_at is not null or withdrawn_at is not null),
  constraint contributor_consent_withdrawn check (withdrawn_at is null or not (may_sell or may_train))
);
create index contributor_consent_latest on public.contributor_consent (contributor_id, id desc);
comment on table public.contributor_consent is
  'What each account agreed to and when, one row an answer, never edited. The highest id is the answer now. Written only by give_consent, set_consent_choices and withdraw_consent.';

alter table public.contributor_consent enable row level security;
-- Every API role is named: the project's defaults still give service_role everything on a new table.
revoke all on table public.contributor_consent from public, anon, authenticated, service_role;
revoke all on sequence public.contributor_consent_id_seq from public, anon, authenticated, service_role;
grant select on table public.contributor_consent to authenticated;
create policy contributor_consent_read_own on public.contributor_consent
  for select to authenticated
  using (contributor_id = (select auth.uid()));

create function private.consent_not_edited()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'contributor_consent is never edited: a change is a new row' using errcode = 'P0001';
end $$;
revoke all on function private.consent_not_edited() from public, anon, authenticated, service_role;
create trigger contributor_consent_not_edited
  before update on public.contributor_consent
  for each row execute function private.consent_not_edited();

alter table public.contribution
  add column may_sell boolean not null default false,
  add column may_train boolean not null default false,
  add column consent_withdrawn_at timestamptz,
  add column account_deleted_at timestamptz,
  add constraint contribution_withdrawn_uses
    check ((consent_withdrawn_at is null and account_deleted_at is null) or not (may_sell or may_train));
comment on column public.contribution.consent_withdrawn_at is
  'When its person withdrew their consent. Set, nothing new is drawn from the ride. Never cleared, not by agreeing again.';
comment on column public.contribution.account_deleted_at is
  'When its person''s account was deleted. Kept past the 24 months that clear unlinked.';

-- --------------------------------------------------------------------- helpers

-- An account's answer now; null when it was never asked.
create function private.current_consent(who uuid)
returns public.contributor_consent language sql stable security definer set search_path = '' as $$
  select c from public.contributor_consent c where c.contributor_id = who order by c.id desc limit 1;
$$;
revoke all on function private.current_consent(uuid) from public, anon, authenticated, service_role;

-- The calling account, its contributor row made if missing and locked, so its answers are taken one
-- at a time and a ride being saved is finished first.
create function private.lock_own_contributor()
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  who uuid := (select auth.uid());
begin
  if who is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if not (select private.is_account()) then
    raise exception 'not_an_account' using errcode = '42501';
  end if;
  insert into public.contributor (id) values (who) on conflict (id) do nothing;
  perform 1 from public.contributor where id = who for update;
  return who;
end $$;
revoke all on function private.lock_own_contributor() from public, anon, authenticated, service_role;

-- Adds an answer and carries what it takes away to the rides already sent. It never gives a ride a
-- yes it did not have.
create function private.record_consent(answer public.contributor_consent)
returns public.contributor_consent language plpgsql security definer set search_path = '' as $$
declare
  made public.contributor_consent;
begin
  insert into public.contributor_consent
    (contributor_id, consent_version, is_adult, may_sell, may_train, may_sell_since, may_train_since,
      agreed_at, withdrawn_at)
  values (answer.contributor_id, answer.consent_version, answer.is_adult, answer.may_sell,
    answer.may_train, answer.may_sell_since, answer.may_train_since, answer.agreed_at, answer.withdrawn_at)
  returning * into made;
  update public.contribution c set
    may_sell = c.may_sell and made.may_sell,
    may_train = c.may_train and made.may_train,
    consent_withdrawn_at = coalesce(c.consent_withdrawn_at, made.withdrawn_at)
  where c.contributor_id = made.contributor_id
    and ((c.may_sell and not made.may_sell) or (c.may_train and not made.may_train)
      or (made.withdrawn_at is not null and c.consent_withdrawn_at is null));
  return made;
end $$;
revoke all on function private.record_consent(public.contributor_consent)
  from public, anon, authenticated, service_role;

-- A ride's events without the words typed on its stops; a stop keeps its kind and time.
create function private.events_without_notes(events jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(case jsonb_typeof(e) when 'object' then e - 'note' else e end order by n), '[]'::jsonb)
  from jsonb_array_elements(events) with ordinality as t (e, n);
$$;
revoke all on function private.events_without_notes(jsonb) from public, anon, authenticated, service_role;

-- What is left of a person's rides when the person goes: no owner, no words of theirs, no for both
-- uses, and marked. A withdrawal made before stays on them.
create function private.unlink_rides_of(who uuid)
returns void language sql security definer set search_path = '' as $$
  update public.contribution set
    contributor_id = null, unlinked = true, start_name = null, end_name = null, description = null,
    events = private.events_without_notes(events),
    may_sell = false, may_train = false,
    account_deleted_at = now()
  where contributor_id = who;
$$;
revoke all on function private.unlink_rides_of(uuid) from public, anon, authenticated, service_role;

-- Every ride of one account, with all that hangs on it (on delete cascade). How many went.
create function private.delete_rides_of(who uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  gone integer;
begin
  delete from public.contribution where contributor_id = who;
  get diagnostics gone = row_count;
  return gone;
end $$;
revoke all on function private.delete_rides_of(uuid) from public, anon, authenticated, service_role;

-- Nothing new is drawn from a withdrawn ride. Locked, so a withdrawal committing now is seen.
create function private.refuse_withdrawn_use()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  withdrawn timestamptz;
begin
  select consent_withdrawn_at into withdrawn from public.contribution
    where id = new.contribution_id for share;
  -- A use already recorded is not a new one: a save sent again still finds it there.
  if withdrawn is null or exists (
    select 1 from public.contribution_use u
    where u.contribution_id = new.contribution_id and u.kind = new.kind and u.subject_id = new.subject_id
  ) then
    return new;
  end if;
  -- Left out, not refused: the studio sends every ride that waited in the outline at once.
  if new.kind = 'hintuan' then
    return null;
  end if;
  raise exception 'ride_withdrawn: its person withdrew their consent, so nothing new is drawn from it'
    using errcode = 'P0001';
end $$;
revoke all on function private.refuse_withdrawn_use() from public, anon, authenticated, service_role;
create trigger contribution_use_not_withdrawn
  before insert on public.contribution_use
  for each row execute function private.refuse_withdrawn_use();

-- ------------------------------------------------------------------- the calls

create function public.give_consent(
  consent_version smallint,
  is_adult boolean,
  may_sell boolean default false,
  may_train boolean default false,
  agree_again boolean default false
)
returns public.contributor_consent language plpgsql security definer set search_path = '' as $$
declare
  who uuid := private.lock_own_contributor();
  answer public.contributor_consent := private.current_consent(who);
  -- Taken once the lock is held: a choice is on from when it is recorded, not from when it began to wait.
  moment timestamptz := clock_timestamp();
  sell boolean := coalesce(give_consent.may_sell, false);
  train boolean := coalesce(give_consent.may_train, false);
begin
  if give_consent.consent_version is null or give_consent.consent_version < 5 then
    raise exception 'bad_consent_version: 5 or later' using errcode = '22023';
  end if;
  if give_consent.is_adult is distinct from true then
    raise exception 'not_adult: 18 or over is confirmed first' using errcode = '22023';
  end if;
  if answer.withdrawn_at is not null then
    if give_consent.agree_again is distinct from true then
      raise exception 'consent_withdrawn: agree_again is needed after a withdrawal' using errcode = 'P0001';
    end if;
    if give_consent.consent_version < answer.consent_version then
      raise exception 'bad_consent_version: older than the text agreed to before' using errcode = '22023';
    end if;
  elsif give_consent.consent_version <= answer.consent_version then
    -- Agreed already: only a no is taken from it.
    if not ((answer.may_sell and not sell) or (answer.may_train and not train)) then
      return answer;
    end if;
    answer.may_sell := answer.may_sell and sell;
    answer.may_train := answer.may_train and train;
    answer.may_sell_since := case when answer.may_sell then answer.may_sell_since end;
    answer.may_train_since := case when answer.may_train then answer.may_train_since end;
    return private.record_consent(answer);
  end if;
  answer.contributor_id := who;
  answer.consent_version := give_consent.consent_version;
  answer.is_adult := true;
  answer.may_sell := sell;
  answer.may_train := train;
  answer.may_sell_since := case when sell then coalesce(answer.may_sell_since, moment) end;
  answer.may_train_since := case when train then coalesce(answer.may_train_since, moment) end;
  answer.agreed_at := moment;
  answer.withdrawn_at := null;
  return private.record_consent(answer);
end $$;

-- A choice not named is kept, not read as no: the lock is held before the answer is read, so of two
-- phones changing one each, the second builds on the first.
create function public.set_consent_choices(may_sell boolean default null, may_train boolean default null)
returns public.contributor_consent language plpgsql security definer set search_path = '' as $$
declare
  who uuid := private.lock_own_contributor();
  answer public.contributor_consent := private.current_consent(who);
  moment timestamptz := clock_timestamp();
  sell boolean := coalesce(set_consent_choices.may_sell, answer.may_sell);
  train boolean := coalesce(set_consent_choices.may_train, answer.may_train);
begin
  if answer.withdrawn_at is not null then
    raise exception 'consent_withdrawn: agree again first' using errcode = 'P0001';
  end if;
  if answer.agreed_at is null then
    raise exception 'no_consent: agree first' using errcode = 'P0001';
  end if;
  if sell = answer.may_sell and train = answer.may_train then
    return answer;
  end if;
  answer.may_sell := sell;
  answer.may_train := train;
  answer.may_sell_since := case when answer.may_sell then coalesce(answer.may_sell_since, moment) end;
  answer.may_train_since := case when answer.may_train then coalesce(answer.may_train_since, moment) end;
  return private.record_consent(answer);
end $$;

create function public.withdraw_consent(delete_rides boolean default false)
returns public.contributor_consent language plpgsql security definer set search_path = '' as $$
declare
  who uuid := private.lock_own_contributor();
  answer public.contributor_consent := private.current_consent(who);
begin
  if withdraw_consent.delete_rides then
    perform private.delete_rides_of(who);
  end if;
  if answer.withdrawn_at is not null then
    return answer;
  end if;
  answer.contributor_id := who;
  answer.may_sell := false;
  answer.may_train := false;
  answer.may_sell_since := null;
  answer.may_train_since := null;
  answer.withdrawn_at := clock_timestamp();
  return private.record_consent(answer);
end $$;

create function public.delete_my_rides()
returns integer language plpgsql security definer set search_path = '' as $$
begin
  return private.delete_rides_of(private.lock_own_contributor());
end $$;

-- Taken back from anon by name: the project gives it every new function in public.
revoke all on function public.give_consent(smallint, boolean, boolean, boolean, boolean) from public, anon;
revoke all on function public.set_consent_choices(boolean, boolean) from public, anon;
revoke all on function public.withdraw_consent(boolean) from public, anon;
revoke all on function public.delete_my_rides() from public, anon;
grant execute on function public.give_consent(smallint, boolean, boolean, boolean, boolean) to authenticated;
grant execute on function public.set_consent_choices(boolean, boolean) to authenticated;
grant execute on function public.withdraw_consent(boolean) to authenticated;
grant execute on function public.delete_my_rides() to authenticated;

-- ------------------------------------------------- functions already there, edited
-- Each is whole, as schema/snapshot.sql has it but for the edit named. Grants are kept.

-- A withdrawn account also adds no points or hintos to a ride it already sent.
create or replace function private.can_contribute()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and not exists (
    select 1 from public.contributor
    where id = (select auth.uid()) and blocked_at is not null
  ) and (private.current_consent((select auth.uid()))).withdrawn_at is null;
$$;

-- The two choices are copied, and a withdrawn account refused, in the insert's own trigger, so a
-- ride inserted without save_contribution is held to it too.
create or replace function private.contribution_stamp()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  consent public.contributor_consent;
  began timestamptz;
begin
  new.contributor_id := (select auth.uid());
  new.received_at := now();
  new.hidden_at := null;
  new.hidden_by := null;
  new.hidden_note := null;
  -- Held to the end of the save: a withdrawal at the same moment waits and then marks this ride
  -- too, or this waits for the withdrawal and is refused.
  perform 1 from public.contributor where id = new.contributor_id for key share;
  consent := private.current_consent(new.contributor_id);
  if consent.withdrawn_at is not null then
    raise exception 'consent_withdrawn: this account withdrew its consent and sends no rides'
      using errcode = 'P0001';
  end if;
  new.consent_withdrawn_at := null;
  new.account_deleted_at := null;
  -- When the ride began, if that can be told: its times are the phone's clock. A clock wrong as the
  -- ride is sent, or put back since it ended, leaves this null, and one a little fast counts the
  -- ride as begun that much sooner. Texts 1 to 4 never asked about either use.
  if new.consent_version >= 5 and new.ended_at <= new.sent_at
     and new.sent_at between now() - interval '10 minutes' and now() + interval '1 minute' then
    began := least(new.started_at, new.started_at + (now() - new.sent_at));
  end if;
  -- Yes only for a ride begun with the choice already on. Anything untold is no.
  new.may_sell := coalesce(began >= consent.may_sell_since, false);
  new.may_train := coalesce(began >= consent.may_train_since, false);
  if (
    select count(*) from public.contribution
    where contributor_id = new.contributor_id and received_at > now() - interval '24 hours'
  ) >= 20 then
    raise exception 'day_cap: 20 contributions in 24 hours' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- One body for both ways a person goes, so neither can miss what the other clears.
create or replace function private.unlink_contributions()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.unlink_rides_of(old.id);
  return old;
end;
$$;

create or replace function public.delete_my_account(delete_uploads boolean default true)
returns void language plpgsql security definer set search_path = '' as $$
declare
  who uuid := (select auth.uid());
begin
  -- First, before any lock or change: only false deletes. True, null and no argument come from
  -- app versions that promise the uploads go with the account; refusing keeps that promise
  -- from being broken silently, and their screens show the usual "couldn't delete".
  if delete_uploads is distinct from false then
    raise exception 'delete_uploads_refused: only delete_uploads => false deletes an account; nothing was changed'
      using errcode = 'P0001';
  end if;
  if who is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  -- Locked first, so a claim or an upload of theirs committing meanwhile waits for this.
  perform 1 from auth.users where id = who for update;
  -- Gone already: an earlier call deleted it and its answer was lost.
  if not found then
    return;
  end if;
  perform 1 from public.contributor where id = who for update;
  if not (select private.is_account()) then
    raise exception 'not_an_account' using errcode = '42501';
  end if;
  if (select private.is_editor()) then
    raise exception 'is_editor: an editor is removed by the owner' using errcode = '42501';
  end if;
  if exists (select 1 from public.route where owner_id = who)
     or exists (select 1 from public.route_variant where owner_id = who)
     or exists (select 1 from public.stop where owner_id = who) then
    raise exception 'owns_map_rows: this account still owns rows of the map; the owner moves them first'
      using errcode = 'P0001';
  end if;
  -- Kept: unlinked before the contributor row goes, so the cascade finds none of theirs.
  perform private.unlink_rides_of(who);
  -- GoTrue's log of their sign-ins and changes, which names them by email.
  if to_regclass('auth.audit_log_entries') is not null then
    delete from auth.audit_log_entries
      where payload ->> 'actor_id' = who::text or payload -> 'traits' ->> 'user_id' = who::text;
  end if;
  delete from auth.users where id = who;
end $$;

-- Rides a withdrawn account takes over from a phone are marked withdrawn.
create or replace function public.finish_claim(token uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  who uuid := (select auth.uid());
  t private.claim_token;
  moved integer;
  theirs_retired private.contributor_retired_totals;
  withdrawn timestamptz;
begin
  if who is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if not (select private.is_account()) then
    raise exception 'not_an_account' using errcode = '42501';
  end if;

  select * into t from private.claim_token c where c.token = finish_claim.token for update;
  if not found then
    raise exception 'bad_token' using errcode = 'P0001';
  end if;
  if t.used_at is not null then
    if t.claimed_by = who then
      return 0;
    end if;
    raise exception 'bad_token' using errcode = 'P0001';
  end if;
  if t.made_at < now() - interval '10 minutes' then
    raise exception 'token_expired' using errcode = 'P0001';
  end if;
  -- Still the anonymous identity it was made for: an upgraded one is an account.
  if t.anonymous_id = who or not exists (
    select 1 from auth.users where id = t.anonymous_id and is_anonymous
  ) then
    raise exception 'bad_token' using errcode = 'P0001';
  end if;

  insert into public.contributor (id) values (who) on conflict (id) do nothing;
  -- Held so a save racing the claim cannot slip a contribution in under the
  -- row that is about to go.
  perform 1 from public.contributor where id = t.anonymous_id for update;

  update public.contributor mine
    set blocked_at = theirs.blocked_at, blocked_by = theirs.blocked_by, block_note = theirs.block_note
    from public.contributor theirs
    where mine.id = who and mine.blocked_at is null
      and theirs.id = t.anonymous_id and theirs.blocked_at is not null;

  -- An account that withdrew has withdrawn for the rides it takes over too. Held, so a
  -- withdrawal at the same moment waits and then marks them itself.
  perform 1 from public.contributor where id = who for key share;
  withdrawn := (private.current_consent(who)).withdrawn_at;
  update public.contribution
    set contributor_id = who, consent_withdrawn_at = coalesce(consent_withdrawn_at, withdrawn)
    where contributor_id = t.anonymous_id;
  get diagnostics moved = row_count;
  -- Before the row goes: its retired totals go with it (on delete cascade).
  select * into theirs_retired from private.contributor_retired_totals r
    where r.contributor_id = t.anonymous_id;
  if found then
    theirs_retired.contributor_id := who;
    perform private.add_retired_totals(theirs_retired);
  end if;
  delete from public.contributor where id = t.anonymous_id;

  update private.claim_token set used_at = now(), claimed_by = who where private.claim_token.token = t.token;
  return moved;
end $$;

-- The number is optional.
create or replace function public.set_profile(name text, phone text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  who uuid := (select auth.uid());
  clean text := btrim(set_profile.name);
  clean_phone text := nullif(btrim(set_profile.phone), '');
begin
  if who is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if not (select private.is_account()) then
    raise exception 'not_an_account' using errcode = '42501';
  end if;
  if clean is null or char_length(clean) not between 1 and 80 then
    raise exception 'bad_name: 1 to 80 characters' using errcode = '22023';
  end if;
  if clean_phone !~ '^\+639[0-9]{9}$' then
    raise exception 'bad_phone: +639 and nine digits, or none' using errcode = '22023';
  end if;
  -- Two statements: the stamp trigger on insert clears the block columns only.
  insert into public.contributor (id) values (who) on conflict (id) do nothing;
  update public.contributor
    set name = clean, phone = clean_phone, profile_updated_at = now()
    where id = who;
end $$;
-- <<< supabase/migrations/20261223090000_contributor_consent.sql

-- 3. ONE-TIME CLEAN-UP: rides left by accounts deleted before today (unlinked, so no one's).
--    Deleting an account cleared the start, end and description they typed but missed the notes on
--    their stops. The notes go; each stop's time stays. The mark's time is this clean-up's: when
--    each account was deleted is not stored.
update public.contribution
set events = private.events_without_notes(events),
    account_deleted_at = now()
where unlinked;

-- 4. After: the record is closed to all but its own reader, the calls to all but signed-in users, no
--    ride became sellable, and no unlinked ride keeps a note.
do $$
declare
  f text;
  r text;
begin
  if not (select relrowsecurity from pg_class where oid = 'public.contributor_consent'::regclass)
     or (select count(*) from pg_policy where polrelid = 'public.contributor_consent'::regclass) <> 1 then
    raise exception 'contributor_consent: row security is not as written. Nothing was changed.';
  end if;
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    if has_table_privilege(r, 'public.contributor_consent', 'insert')
       or has_table_privilege(r, 'public.contributor_consent', 'update')
       or has_table_privilege(r, 'public.contributor_consent', 'delete')
       or has_table_privilege(r, 'public.contributor_consent', 'truncate')
       or (r <> 'authenticated' and has_table_privilege(r, 'public.contributor_consent', 'select')) then
      raise exception 'contributor_consent: % holds a privilege it must not. Nothing was changed.', r;
    end if;
  end loop;
  foreach f in array array['public.give_consent(smallint, boolean, boolean, boolean, boolean)',
    'public.set_consent_choices(boolean, boolean)', 'public.withdraw_consent(boolean)', 'public.delete_my_rides()',
    'public.set_profile(text, text)', 'public.delete_my_account(boolean)', 'public.finish_claim(uuid)'] loop
    if not has_function_privilege('authenticated', f, 'execute') or has_function_privilege('anon', f, 'execute')
       or not (select prosecdef and proconfig = array['search_path=""'] from pg_proc where oid = f::regprocedure) then
      raise exception 'contributor_consent: % is not a definer for signed-in users alone. Nothing was changed.', f;
    end if;
  end loop;
  if exists (select 1 from public.contribution where may_sell or may_train) then
    raise exception 'contributor_consent: a stored ride became sellable or trainable. Nothing was changed.';
  end if;
  if exists (select 1 from public.contribution
             where unlinked and (account_deleted_at is null or jsonb_path_exists(events, '$[*].note'))) then
    raise exception 'contributor_consent: the clean-up left a note or an unmarked ride. Nothing was changed.';
  end if;
end $$;

-- 5. The ledger row, once.
insert into supabase_migrations.schema_migrations (version, name, statements)
select greatest(to_char(now() at time zone 'utc', 'YYYYMMDDHH24MISS'),
                (select (max(version)::bigint + 1)::text from supabase_migrations.schema_migrations
                 where version ~ '^[0-9]{14}$')),
       'contributor_consent', '{}'
where not exists (select 1 from supabase_migrations.schema_migrations where name = 'contributor_consent');

commit;
