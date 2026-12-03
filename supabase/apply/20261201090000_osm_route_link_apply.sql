-- Para — apply 20261201090000_osm_route_link.sql to the live project, in one run.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it once. One transaction: it
-- checks the migration has not run, applies supabase/migrations/20261201090000_osm_route_link.sql (copied below
-- unchanged), checks the result, and writes the ledger row. If any check fails it raises, and
-- nothing at all is changed, ledger included. A second run stops at step 1 and changes nothing.
-- Afterwards: 20261201090000_osm_route_link_check.sql, then regenerate src/shared/types/database.types.ts. Undo:
-- 20261201090000_osm_route_link_revert.sql.
--
-- Safe to apply at any time: it adds one empty table that nothing reads yet. No other row changes.

begin;

-- 1. Before: this has not run, the table is not there, and the editor check is.
do $$
begin
  if exists (select 1 from supabase_migrations.schema_migrations where name = 'osm_route_link') then
    raise exception 'osm_route_link: already applied. Nothing was changed.';
  end if;
  if to_regclass('public.osm_route_link') is not null then
    raise exception 'osm_route_link: already applied (the table is there, though the ledger has no row for it). Nothing was changed.';
  end if;
  if to_regprocedure('private.is_editor()') is null then
    raise exception 'osm_route_link: private.is_editor() is missing (is 0005 applied?). Nothing was changed.';
  end if;
end $$;

-- >>> supabase/migrations/20261201090000_osm_route_link.sql, unchanged
-- Para — osm_route_link: which OpenStreetMap relation a Para route was drawn from
--
-- The OSM routes page (.scratch/osm-routes-page, ticket 06) says of each OSM route whether it is
-- already in Para: its In Para column, its filter and its drawer's row. Nothing records that
-- today: a drawing begun from an OSM route forgets the relation once it is saved. This table
-- keeps the link, one row for each relation and Para route.
--
-- `route_id` is the route's id as its draft names it (draft.subject_id): a new route has its id
-- from its first draft, before it is published, so the link holds no foreign key to `route`. A
-- link whose route is gone, or was never published, reads as not in Para (the page checks the
-- route is there). `osm_version` is the relation's version the drawing started from, so the page
-- can say a route was drawn from an older version than OSM's.
--
-- Editors read every link, add their own, and remove any (a link made by mistake); nobody
-- changes one in place. `anon` gets nothing: the public map never asks. Additive: no row of any
-- other table changes.
--
-- Written, not applied: the owner applies it, as postgres, from
-- supabase/apply/20261201090000_osm_route_link_apply.sql, then records the ledger version and
-- regenerates src/shared/types/database.types.ts. Undo:
-- supabase/apply/20261201090000_osm_route_link_revert.sql.

create table public.osm_route_link (
  osm_relation_id bigint not null check (osm_relation_id > 0),
  route_id uuid not null,
  osm_version integer not null check (osm_version > 0),
  linked_by uuid default auth.uid() references auth.users (id) on delete set null,
  linked_at timestamptz not null default now(),
  primary key (osm_relation_id, route_id)
);

create index osm_route_link_route_id_idx on public.osm_route_link (route_id);

comment on table public.osm_route_link is
  'Which OpenStreetMap route relation a Para route was drawn from (the studio''s OSM routes page). route_id is the route''s id as its draft names it: no foreign key, since a new route has no row until it is published.';

alter table public.osm_route_link enable row level security;

-- Every API role is named. Since 0017 the project's defaults give anon and authenticated nothing
-- on a new table in public, but still give service_role everything (TRUNCATE, which row security
-- never sees, among it); naming all of them keeps this table's grants from leaning on a default.
-- Only the studio's signed-in editors use it, through the rules below.
revoke all on table public.osm_route_link from public, anon, authenticated, service_role;
grant select, insert, delete on table public.osm_route_link to authenticated;

create policy osm_route_link_select on public.osm_route_link
  for select to authenticated
  using ((select private.is_editor()));

create policy osm_route_link_insert on public.osm_route_link
  for insert to authenticated
  with check ((select private.is_editor()) and linked_by = (select auth.uid()));

create policy osm_route_link_delete on public.osm_route_link
  for delete to authenticated
  using ((select private.is_editor()));
-- <<< supabase/migrations/20261201090000_osm_route_link.sql

-- 2. After: the table, its row security and its three rules (select, insert, delete), and only
--    the grants it should have: authenticated exactly select, insert and delete; anon and
--    service_role nothing. Each privilege is asked on its own.
do $$
begin
  if not (select relrowsecurity from pg_class where oid = 'public.osm_route_link'::regclass) then
    raise exception 'osm_route_link: row security is off. Nothing was changed.';
  end if;
  if (select array_agg(cmd::text || ' ' || array_to_string(roles, ',') order by cmd::text)
      from pg_policies where schemaname = 'public' and tablename = 'osm_route_link')
     is distinct from array['DELETE authenticated', 'INSERT authenticated', 'SELECT authenticated'] then
    raise exception 'osm_route_link: its rules are not one each for select, insert and delete, for authenticated. Nothing was changed.';
  end if;
  if exists (select 1 from unnest(array['anon', 'service_role']) as r(role),
                  unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references',
                               'trigger']) as p(privilege)
             where has_table_privilege(r.role, 'public.osm_route_link', p.privilege)) then
    raise exception 'osm_route_link: anon or service_role holds a privilege on it. Nothing was changed.';
  end if;
  if not has_table_privilege('authenticated', 'public.osm_route_link', 'select')
     or not has_table_privilege('authenticated', 'public.osm_route_link', 'insert')
     or not has_table_privilege('authenticated', 'public.osm_route_link', 'delete')
     or exists (select 1 from unnest(array['update', 'truncate', 'references', 'trigger']) as p(privilege)
                where has_table_privilege('authenticated', 'public.osm_route_link', p.privilege)) then
    raise exception 'osm_route_link: authenticated has not exactly select, insert and delete. Nothing was changed.';
  end if;
end $$;

-- 3. The ledger row, once.
insert into supabase_migrations.schema_migrations (version, name, statements)
select greatest(to_char(now() at time zone 'utc', 'YYYYMMDDHH24MISS'),
                (select (max(version)::bigint + 1)::text from supabase_migrations.schema_migrations
                 where version ~ '^[0-9]{14}$')),
       'osm_route_link', '{}'
where not exists (select 1 from supabase_migrations.schema_migrations where name = 'osm_route_link');

commit;
