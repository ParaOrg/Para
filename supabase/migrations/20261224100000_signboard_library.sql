-- Para — signboard_library: each signboard picture once, and the hotspots it is offered at
--
-- The studio's signboard library (.scratch/signboard-library, ADR 0022). A direction still keeps
-- its own ordered list of file names (route_variant.signboards, 0010), and that list alone decides
-- what commuters see. These two tables say which pictures there are and where each belongs, so an
-- editor on another route is offered the picture that is already there.
--
-- signboard: one row a picture. `fingerprint` is the SHA-256 of the cleaned SVG (model/
-- signboard-svg.ts), in hex, and is unique: the same picture is never kept twice. `file_name` is
-- the file in the `signboards` bucket that switching it on adds to a direction's list.
-- `other_file_names` are the further copies of the same picture uploaded before the library was
-- there; a direction that lists any of them shows this signboard. A file name belongs to one
-- signboard only, across both columns. `taken_out_at` hides it from the library; its file stays,
-- and so does every direction that lists it.
--
-- signboard_stop: the hotspots a signboard is offered at, each once. A hotspot deleted takes its
-- rows with it, and so does a signboard.
--
-- Editors read both, add, rename, take out and put back a signboard, and change its hotspots;
-- nobody deletes one, or changes its picture or its file names. `anon`, an account that is no
-- editor and `publish_reader` read nothing: the publish never asks. The weekly backup reads both
-- (20261022100000_backup_reader.sql names them; run that file again after this one).
-- Additive: no row of any other table changes, and no route.
--
-- Written, not applied: the owner applies it, as postgres, from
-- supabase/apply/20261224100000_signboard_library_apply.sql. Undo:
-- supabase/apply/20261224100000_signboard_library_revert.sql.

create table public.signboard (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> '' and char_length(name) <= 80),
  file_name text not null unique
    check (file_name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.svg$'),
  fingerprint text not null unique check (fingerprint ~ '^[0-9a-f]{64}$'),
  other_file_names text[] not null default '{}',
  made_by uuid default auth.uid() references auth.users (id) on delete set null,
  made_at timestamptz not null default now(),
  taken_out_at timestamptz
);

comment on table public.signboard is
  'The studio''s signboard library: one row a picture. What a direction shows is still route_variant.signboards.';
comment on column public.signboard.fingerprint is
  'SHA-256 of the cleaned SVG, in hex: the same picture is kept once.';
comment on column public.signboard.other_file_names is
  'Other files in the signboards bucket that hold the same picture, from before the library.';
comment on column public.signboard.taken_out_at is
  'When an editor took it out of the library; null while it is in. Directions that list it keep it.';

create table public.signboard_stop (
  signboard_id uuid not null references public.signboard (id) on delete cascade,
  stop_id uuid not null references public.stop (id) on delete cascade,
  primary key (signboard_id, stop_id)
);

create index signboard_stop_stop_id_idx on public.signboard_stop (stop_id);

comment on table public.signboard_stop is
  'The hotspots a signboard is offered at: a direction that passes one is offered it, never shown it.';

-- A file name belongs to one signboard, whichever of the two columns holds it. A unique index sees
-- one column's whole value, so a trigger asks, one writer at a time.
create function private.signboard_file_once() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  names constant text[] := new.file_name || new.other_file_names;
begin
  perform pg_advisory_xact_lock(pg_catalog.hashtextextended('public.signboard file names', 0));
  if (select count(distinct n) from unnest(names) as n) <> cardinality(names)
     or exists (select 1 from public.signboard s
                where s.id <> new.id and (s.file_name || s.other_file_names) && names) then
    raise exception 'a signboard file name belongs to one signboard'
      using errcode = 'unique_violation', constraint = 'signboard_file_once';
  end if;
  return new;
end $$;

revoke all on function private.signboard_file_once() from public, anon, authenticated, service_role;

create trigger signboard_file_once
  before insert or update of file_name, other_file_names on public.signboard
  for each row execute function private.signboard_file_once();

alter table public.signboard enable row level security;
alter table public.signboard_stop enable row level security;

-- Every API role is named: since 0017 a new table still gives service_role everything by default.
-- An editor's insert and update are held to the columns the studio writes.
revoke all on table public.signboard, public.signboard_stop
  from public, anon, authenticated, service_role;
grant select, insert (name, file_name, fingerprint), update (name, taken_out_at)
  on table public.signboard to authenticated;
grant select, insert, delete on table public.signboard_stop to authenticated;

create policy signboard_select on public.signboard
  for select to authenticated
  using ((select private.is_editor()));

create policy signboard_insert on public.signboard
  for insert to authenticated
  with check ((select private.is_editor()) and made_by = (select auth.uid()));

create policy signboard_update on public.signboard
  for update to authenticated
  using ((select private.is_editor()))
  with check ((select private.is_editor()));

create policy signboard_stop_select on public.signboard_stop
  for select to authenticated
  using ((select private.is_editor()));

create policy signboard_stop_insert on public.signboard_stop
  for insert to authenticated
  with check ((select private.is_editor()));

create policy signboard_stop_delete on public.signboard_stop
  for delete to authenticated
  using ((select private.is_editor()));

-- A signboard's name and its hotspots, saved together or not at all: a new one with p_file_name and
-- p_fingerprint, or the one p_id names. What an editor changed, not what the page then held: a name
-- left out stays as it is, and the hotspots come as those added and those removed, so two editors on
-- one signboard keep each other's. It runs as the editor, under the rules above. A hotspot deleted
-- meanwhile is left out, as its row would have gone with it. Answers the signboard's id.
create function public.save_signboard(
  p_name text default null,
  p_added uuid[] default '{}',
  p_removed uuid[] default '{}',
  p_id uuid default null,
  p_file_name text default null,
  p_fingerprint text default null
) returns uuid
language plpgsql
set search_path = ''
as $$
declare
  saved uuid;
begin
  if p_id is null then
    insert into public.signboard (name, file_name, fingerprint)
    values (btrim(p_name), p_file_name, p_fingerprint)
    returning id into saved;
  else
    update public.signboard set name = coalesce(btrim(p_name), name) where id = p_id
    returning id into saved;
    if saved is null then
      raise exception 'no such signboard' using errcode = 'no_data_found';
    end if;
  end if;
  delete from public.signboard_stop l
  where l.signboard_id = saved and l.stop_id = any (p_removed);
  insert into public.signboard_stop (signboard_id, stop_id)
  select saved, s.id from public.stop s where s.id = any (p_added)
  on conflict do nothing;
  return saved;
end $$;

revoke all on function public.save_signboard(text, uuid[], uuid[], uuid, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.save_signboard(text, uuid[], uuid[], uuid, text, text) to authenticated;
