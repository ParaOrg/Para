# 04: Routes in search

Status: built by the pull request for branch claude/commuter-search-04-routes (matcher only; rows, pick and Recents come with 06 and 03)
Type: task
Blocked by: none. Its rows are drawn by 06; the pick and Recents come with 06 and 03.
Design: frame 3's Routes group and frame 7 (Figma `5385:2707`).

## What to build

**The matcher** (`routes/search/route-search.ts`, pure, no React):
- `searchRoutes(query, directions, hotspots)` finds a route by its signboard ends: the names of the two places it runs between, its generated name ("Cubao – Divisoria", the index's `route.name`), and its signboard text when it has one.
- It matches as place search does (`foldForSearch`, `matchFolded`, `qualityRank` from `model/place-search.ts`): case, accents and small typos ignored, the quality first, then the name.
- **One row per route,** not per direction, with:
  - the route's id and name;
  - its mode;
  - how many directions it has (a loop has one);
  - the name that matched, for the bold of ticket 06.
- Its own list, beside `SearchRow`, never inside it: the studio's switches over `SearchRow` stay as they are (`../README.md`, "What the studio keeps").
- Only the modes the map's filter shows, as Routes near does.

**The row's words** (drawn by 06's group):
- The name is the ends, "Cubao – Divisoria".
- Under it, the mode's label and the count, "Jeep · 2 directions" (one: "1 direction"). The mode's label comes from `cards/route-modes.ts`; its icon is the vehicle icon place rows already use.

**The pick** (with 06):
- A route row opens the route's cards as a tap on its line opens them, through the same code path, not a copy: one RouteCard for each direction, the route drawn on the map as today.
- "‹ Results" at the sheet's top left goes back to the list with the text kept, focus on the row.
- The field is hidden while the card is open.
- A route picked joins Recents (ticket 03).

## Acceptance checks

- **Unit checks** in `tests/unit/route-search-test.mjs`, on a made-up index:
  - by either end's informal name;
  - by an alias of an end;
  - by the whole name;
  - by signboard text;
  - accents and a typo;
  - one row for a route's two directions;
  - a loop's count is 1;
  - a mode the filter hides is left out;
  - the order by quality, then name.
- **Timed** on the published index: under 5 ms a query on a laptop, said in the PR.
- The build's guards (CI): `route-search.ts` is under `routes/search/`, so out of `shared`.
- CI green. The pick's checks (the route's cards, "‹ Results") are in 06's e2e.

## Files likely touched

New: `src/features/routes/search/route-search.ts`, `tests/unit/route-search-test.mjs`.
