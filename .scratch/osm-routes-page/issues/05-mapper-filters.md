# "Edited by": the column, the drawer row and the filter

Status: ready-for-agent
Blocked by: 04
Type: task

## What

Once `mappers.json` exists (ticket 04):

- Read it with the index (Zod, one more query, `osmRouteKeys.mappers()`); the page works without
  it, as before, when it fails.
- The table's "Edited by" column, between Last edited and Version, in the brand's link colour.
- The drawer's "Edited by" row, linking to `https://www.openstreetmap.org/user/<name>` if the
  owner wants the link (ticket 04).
- The filter menu's "Edited by" facet: every mapper with a count, most first; search finds a
  mapper's name too.
- `edited-by` in the address, as `network` is.

## Done when

- The unit checks cover the facet and its address.
- Stories show the column and the facet.
