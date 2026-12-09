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
