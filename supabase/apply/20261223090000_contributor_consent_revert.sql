-- Para — undo 20261223090000_contributor_consent.sql on the live project.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it. One transaction: the
-- table, the four columns and the new functions go, the six edited functions come back as they
-- were, and so does the ledger's state. Safe to run twice.
--
-- Refuses, changing nothing, once anyone has agreed or withdrawn, or a ride carries a yes or a
-- withdrawal: that is what people told Para, and it is kept nowhere else. A ride left by a deleted
-- account does not stop it: such a ride stays marked `unlinked`, and applying again marks it anew.
--
-- What it cannot bring back: rides people deleted, and the notes erased from rides of deleted
-- accounts. An account saved with no phone number keeps none, and must give one the next time it saves its profile.

begin;
set local lock_timeout = '5s';

do $$
begin
  if to_regclass('public.contributor_consent') is null then
    return;
  end if;
  lock table public.contributor_consent, public.contribution in share row exclusive mode;
  if exists (select 1 from public.contributor_consent) then
    raise exception 'contributor_consent revert: people have agreed or withdrawn. Nothing was changed.';
  end if;
  if exists (select 1 from public.contribution
             where may_sell or may_train or consent_withdrawn_at is not null
               or (account_deleted_at is not null and not unlinked)) then
    raise exception 'contributor_consent revert: rides carry a choice or a withdrawal. Nothing was changed.';
  end if;
end $$;

create or replace function private.can_contribute()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and not exists (
    select 1 from public.contributor
    where id = (select auth.uid()) and blocked_at is not null
  );
$$;

create or replace function private.contribution_stamp()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.contributor_id := (select auth.uid());
  new.received_at := now();
  new.hidden_at := null;
  new.hidden_by := null;
  new.hidden_note := null;
  if (
    select count(*) from public.contribution
    where contributor_id = new.contributor_id and received_at > now() - interval '24 hours'
  ) >= 20 then
    raise exception 'day_cap: 20 contributions in 24 hours' using errcode = 'P0001';
  end if;
  return new;
end $$;

create or replace function private.unlink_contributions()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.contribution
    set contributor_id = null, unlinked = true, start_name = null, end_name = null, description = null
    where contributor_id = old.id;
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
  if delete_uploads is false then
    update public.contribution
      set contributor_id = null, unlinked = true, start_name = null, end_name = null, description = null
      where contributor_id = who;
  end if;
  -- GoTrue's log of their sign-ins and changes, which names them by email.
  if to_regclass('auth.audit_log_entries') is not null then
    delete from auth.audit_log_entries
      where payload ->> 'actor_id' = who::text or payload -> 'traits' ->> 'user_id' = who::text;
  end if;
  delete from auth.users where id = who;
end $$;

create or replace function public.finish_claim(token uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  who uuid := (select auth.uid());
  t private.claim_token;
  moved integer;
  theirs_retired private.contributor_retired_totals;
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

  update public.contribution set contributor_id = who where contributor_id = t.anonymous_id;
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

-- Dropped first: a default cannot be taken off an argument in place.
drop function if exists public.set_profile(text, text);
create function public.set_profile(name text, phone text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  who uuid := (select auth.uid());
  clean text := btrim(set_profile.name);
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
  if set_profile.phone is null or set_profile.phone !~ '^\+639[0-9]{9}$' then
    raise exception 'bad_phone: +639 and nine digits' using errcode = '22023';
  end if;
  -- Two statements: the stamp trigger on insert clears the block columns only.
  insert into public.contributor (id) values (who) on conflict (id) do nothing;
  update public.contributor
    set name = clean, phone = set_profile.phone, profile_updated_at = now()
    where id = who;
end $$;
revoke all on function public.set_profile(text, text) from public, anon;
grant execute on function public.set_profile(text, text) to authenticated;

drop function if exists public.give_consent(smallint, boolean, boolean, boolean, boolean);
drop function if exists public.set_consent_choices(boolean, boolean);
drop function if exists public.withdraw_consent(boolean);
drop function if exists public.delete_my_rides();
drop function if exists private.delete_rides_of(uuid);
drop trigger if exists contribution_use_not_withdrawn on public.contribution_use;
drop function if exists private.refuse_withdrawn_use();
drop function if exists private.unlink_rides_of(uuid);
drop function if exists private.events_without_notes(jsonb);
drop function if exists private.lock_own_contributor();
do $$
begin
  -- Named by the table's type, so there is nothing to name once the table is gone.
  if to_regclass('public.contributor_consent') is not null then
    drop function if exists private.record_consent(public.contributor_consent);
    drop function if exists private.current_consent(uuid);
  end if;
end $$;
alter table public.contribution
  drop constraint if exists contribution_withdrawn_uses,
  drop column if exists may_sell,
  drop column if exists may_train,
  drop column if exists consent_withdrawn_at,
  drop column if exists account_deleted_at;
drop table if exists public.contributor_consent;
drop function if exists private.consent_not_edited();

delete from supabase_migrations.schema_migrations where name = 'contributor_consent';

commit;
