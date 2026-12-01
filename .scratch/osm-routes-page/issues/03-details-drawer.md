# The details drawer

Status: ready-for-agent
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

- A dialog: focus moves in when it opens, Tab stays inside, Escape and ✕ close it, and focus
  returns to the row that opened it.
- Stories: default, loading, error, long content, needs work.

## Needs the owner

- The drafted external-link and copy-link icons.
- The Gaps row: the design names each gap's street ("near Zabarte Rd"); the files hold only each
  gap's place in the line and its width in metres. Shown as a count with the metres until the
  owner decides whether street names are worth a lookup.
- "edited 28 Nov 2026, 14:02": the files keep the date only; shown as "28 Nov 2026" (answer 7).

## Comments

- Built on `claude/osm-routes-drawer`, on top of 02 (2026-12-01). Start a Para route goes through `?map=playground&osm-start=<id>`. The external-link and copy-link icons are drafts (`osm-drawer-icons.tsx`).
