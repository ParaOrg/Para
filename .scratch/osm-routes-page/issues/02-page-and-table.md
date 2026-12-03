# The page and its table

Status: resolved
Blocked by: 01
Type: task

## What

`/studio/?view=osm-routes`: the design's table frame (`4997:2760`), desktop only.

- **Top bar** as drawn: Para logo and "Studio", then Map, Contributors (only where the
  Contributors map is on) and OSM routes. Map and Contributors leave the page for that map.
- **Header**: "OSM routes", the line under it, and "OSM data of 23 Nov 2026" (the extract's date).
- **Mode tabs** with counts: All, Jeepney, UV Express, Bus, Rail. Each count follows the other
  filters. The only place mode is chosen (answer 1).
- **Results and sort**: "214 routes" and "Sort: Last edited", a menu of the sortable columns.
- **Search**: name, ref, from, to, operator or relation id; case and accents ignored.
- **Filter** menu, facets: Last edited, Needs work, Network. No Mode (answer 1), no Edited by
  (answer 3, phase 5), no In Para (phase 6). Each facet in use is a chip with ✕; each not in use
  is a dashed "+ facet" chip that opens it. Clear filters.
- **Last edited** popover (`4999:3653`): Last 30 days, Last 90 days, This year, Any time, Custom
  range (From, To and a month's days), Clear and Apply, in Manila dates.
- **Needs work**: has gaps, no stops, clipped.
- **Network**: every network in the index with its count, most first.
- **Table**: Mode (icon and word), Ref, Name with "from → to" under it, Network, Last edited,
  Version, Gaps, Stops. Edited by and In Para are left out until phases 5 and 6. A clipped
  route's row carries a "Clipped" flag with an icon (answer 4). Sortable: Last edited (default,
  newest first), Name, Ref, Gaps.
- **Footer**: the data's date and the ODbL credit, "1–50 of 214", Previous and Next (answer 6).
- **States**: loading (skeleton rows), error ("Couldn't load the OSM routes", Try again), empty
  ("No routes match these filters", how many the filters hide, Clear filters).
- **Address**: `view=osm-routes` opens the page; `q`, `mode`, `edited` (a preset or `from..to`),
  `work`, `network`, `sort`, `page` and `route` (the open drawer, phase 3). Shareable; Back steps
  through them.

## Rules

- Lazy chunk, studio only; `scripts/checks/check-build.mjs` keeps it off the public page.
- The index is read with TanStack Query (`useOsmRouteIndexQuery`) and checked with Zod.
- Filtering, sorting, paging and the address are pure functions with unit checks.
- Stories: default, loading, empty, error, long content.

## Needs the owner

- **The way in from the map.** The design draws the new top bar on this page only; the map's
  top bar is still the map switch. Until the owner draws the entry there, the page is reached by
  its address and left by the top bar's Map.
- The account button on the right of the drawn top bar: the map's account pill lives on the map.

## Comments

- Built on `claude/osm-routes-page`, on top of 01 (2026-12-01). The page opens at `?view=osm-routes`; the map has no way in until the owner draws one.
- 2026-12-01, the owner's answers and the reviews: the way in is OSM routes on the map switch; a
  mode with no routes and no filters says "No OSM routes of this kind yet"; the page wears the
  redesign tokens (#a1a1a1 greys become text/tertiary); the hidden map's keys rest while the page
  covers it.
- 2026-12-03, resolved: merged into `staging` as #1350 (2026-12-01) and in the release of 2026-12-03. The own top bar this ticket describes was dropped by #1360: OSM routes is now the fourth option of the studio's shared switch, and the page has no top bar of its own.
