# "In Para": which OSM relation a Para route was drawn from

Status: resolved
Type: task

## Why

The page's In Para column, its facet and the drawer's row say whether an OSM route is already
drawn in Para. Nothing records it today: a drawing begun from an OSM route forgets the relation
once it is saved.

## What

1. **The table**, written on `claude/osm-routes-in-para` (`supabase/migrations/20261201090000_osm_route_link.sql`,
   with `supabase/apply/20261201090000_osm_route_link_{apply,check,revert}.sql`): `osm_route_link`, one row
   per relation and Para route: `osm_relation_id`, `route_id` (the route's id as its draft names it, so no
   foreign key: a new route has no row until it is published), `osm_version` (the version it was drawn
   from), `linked_by`, `linked_at`. Editors read, add their own and remove any; nobody updates one;
   `anon` gets nothing. The owner applies it; no session applies anything.
2. **The save**: a drawing begun from an OSM route (`useOsmRouteStart`'s `route`) writes its link
   with the save (`features/studio/data/`), keyed by the draft's `subject_id`. The page counts a link
   as In Para only while its route is in `route`.
3. **The page**: the In Para column and badge (`4995:2760`), the drawer's row ("Drawn as …" or
   "Not yet drawn"), the "In Para" facet (Yes, No) and `in-para` in the address.

Steps 2 and 3 wait until the owner has applied step 1 and `database.types.ts` is regenerated.

## Needs the owner

- Apply the SQL (`supabase/apply/README.md`'s steps).
- Routes drawn from OSM before this lands have no link. Leave them "Not in Para", or link them by
  hand in the studio later?

## Comments

- 2026-12-03, the owner (through the hub) approved step 1 only, the table. Its pull request carries the migration, its apply, check and revert files and the ledger row ("not applied live"); the SQL was run on a local Postgres 16 (apply, a second apply refused, check with and without editors, revert refused over a link, revert twice, schema as before, re-apply) and reviewed by a second session. Steps 2 and 3 wait until the owner has applied it and `database.types.ts` is regenerated. The owner answered on 2026-12-03: a route may be linked to several relations (one per direction, say), so the key stays relation and route; that the weekly R2 backup does not cover the links is fine for now.
- 2026-12-03: step 1 is done. The owner applied the table (ledger `20261203054744`) and its check passed (6 rows, all true); the ledger row, the schema snapshot and `APPLIED` record it. Steps 2 and 3 still wait for the owner's go.
- 2026-12-03: `src/shared/types/database.types.ts` regenerated from the live Para project (`osm_route_link` and the `waitlist` table now in it). Steps 2 and 3 still wait for the owner's go.
- 2026-12-03: step 2 is in (#1372). A drawing begun from an OSM route (New +, the page's drawer, "+ Add route" → "Start from an OSM route") writes its link after its draft is stored, keyed by the draft's `subject_id`, with the relation's version; a re-save is an upsert that ignores the duplicate (no UPDATE grant), checked on Postgres 16 with the table's rules; a refused link is said in the toast and the drawing stays saved. Not covered yet: a drawing kept over a reload forgets its OSM route, as it did before, so its save links nothing; and Publish in one press whose publish is refused leaves its stored draft unlinked if the editor then exits.
- 2026-12-03, the owner (through the hub) on step 3's undrawn states, all as recommended:
  - the In Para cell is a grey bar while the links are read and a dash ("Unknown") if they fail; the drawer row says "Checking…" or "Couldn't check"; the facet shows its error with Try again;
  - "Drawn as" the Para route's name, plain text, one per line;
  - the In Para facet is a checkbox list like Needs work;
  - routes drawn from OSM before step 2 stay "Not in Para";
  - In Para means linked to a route that is approved (on the map): a taken-down route or a draft not yet approved reads "Not in Para".
- 2026-12-03: step 3 is built on `osm-in-para-page`. Its PR waits, with #1372, for the size-check fix (a trim of the public page's shared code, measured without content-hash names; the ceiling unchanged).
- 2026-12-03: step 2 merged (#1372, merge commit 12cd692) once the size-check fix (#1374, #1375) gave the public page headroom. Step 3 lands with #1373: the In Para column and badge, the drawer's row, the In Para facet and `in-para` in the address. Resolved.
