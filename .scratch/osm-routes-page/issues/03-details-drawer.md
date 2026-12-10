# The details drawer

Status: resolved
Blocked by: 02
Type: task

## What

The drawer frame (`4998:3111`): a row's click (or Enter) opens it over the table's right side;
the table keeps its width (answer 2). The open route is `route=<id>` in the address.

- **Header**: the mode's icon, the ref, "Jeepney · OSM relation", ✕.
- **Title**: the name, "from → to", and a "Needs work · 2 gaps" pill when it has gaps, no stops
  or is clipped. The "In Para" badge waits for phase 6.
- **Actions**: "Start a Para route from it" (the Playground, drawing from this route as the
  picker's "Start" does), "Open in OSM" (osm.org/relation/<id>, a new tab), "Copy link" (the
  studio's link to this route, answer 5).
- **Line sketch**: the route's own line, fitted to the box, not to scale: violet line, orange
  dashed gaps, green start, red end, its stops as dots, the first and last stops' names (answer
  10, colour tokens). Read from the route's file (`useOsmRouteQuery`), with its own loading and
  error.
- **Details**: Relation (a link), Version and last edit, Network, Operator, From, To, Stops,
  Gaps, Clipped. Edited by and In Para wait for phases 5 and 6.
- **Credit**: the data's date and the ODbL credit.

## Rules

- Not modal: a labelled panel beside the table, which keeps working. Focus moves in when it opens,
  Escape and ✕ close it, and focus returns to the row that opened it.
- Stories: default, loading, error, long content, needs work.

## Needs the owner

- The drafted external-link and copy-link icons.
- The Gaps row: the design names each gap's street ("near Zabarte Rd"); the files hold only each
  gap's place in the line and its width in metres. Shown as a count with the metres until the
  owner decides whether street names are worth a lookup.
- "edited 28 Nov 2026, 14:02": the files keep the date only; shown as "28 Nov 2026" (answer 7).

## Comments

- Built on `claude/osm-routes-drawer`, on top of 02 (2026-12-01). Start a Para route goes through `?map=playground&osm-start=<id>`. The external-link and copy-link icons are drafts (`osm-drawer-icons.tsx`).
- 2026-12-01, the owner's answers and the reviews: the drawer is not modal (a labelled panel, no
  Tab trap; focus still moves in and back), closing it replaces the history step, its top follows the
  page's top bar, its sketch wears the redesign tokens (direction start and end fills), and a start
  from the address that fails says so in the Playground's toast.
- 2026-12-03, resolved: merged into `staging` as #1351 (2026-12-01) and in the release of 2026-12-03.
