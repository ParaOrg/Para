# "In Para": which OSM relation a Para route was drawn from

Status: needs-info
Type: task

## Why

The page's In Para column, its facet and the drawer's row say whether an OSM route is already
drawn in Para. Nothing records it today: a drawing begun from an OSM route forgets the relation
once it is saved.

## What

1. **The table** (`supabase/migrations/<stamp>_osm_route_link.sql`, with
   `supabase/apply/<stamp>_osm_route_link_{apply,check,revert}.sql`): `osm_route_link`, one row per
   direction drawn from a relation: `route_variant_id` (the direction), `osm_relation_id`,
   `osm_version` (the version it was drawn from), `created_by`, `created_at`. Editors read and
   insert; a row goes with its direction. The owner applies it; no session applies anything.
2. **The save**: a drawing begun from an OSM route (`useOsmRouteStart`'s `route`) writes its link
   with the save (`features/studio/data/`).
3. **The page**: the In Para column and badge (`4995:2760`), the drawer's row ("Drawn as …" or
   "Not yet drawn"), the "In Para" facet (Yes, No) and `in-para` in the address.

Steps 2 and 3 wait until the owner has applied step 1 and `database.types.ts` is regenerated.

## Needs the owner

- Apply the SQL (`supabase/apply/README.md`'s steps).
- Routes drawn from OSM before this lands have no link. Leave them "Not in Para", or link them by
  hand in the studio later?
