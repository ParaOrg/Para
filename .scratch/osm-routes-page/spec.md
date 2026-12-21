# OSM routes page

A full studio page where an editor browses OpenStreetMap's jeepney, UV Express, bus and rail
routes, checks one in a details drawer, and starts a Para route from it. It reads the same files
"Start from OSM route" reads (`public/data/osm-routes/v1`, `.scratch/osm-route-start/plan.md`).

Design: Figma `MGPQFPjemLbzjNqAI5Ny4D`, page "OSM routes (proposal)" (`4995:2707`): table
`4997:2760`, drawer `4998:3111`, filter menu `4999:3476`, date popover `4999:3653`, empty, loading
and error `5001:4599`, `5001:5024`, `5001:5613`, Read me `5001:6036`, new pieces `4995:2708`.

## The owner's decisions

- A separate full-page table with a details drawer.
- 2026-12-02 (#1360): "OSM routes" is the fourth option of the studio's shared switch (Contributors,
  Playground, Public, OSM routes), not a link beside it, and the page has no top bar of its own.
- Mapper names are asked from osm.org live, in the studio, when a route's drawer opens (phase 4,
  2026-12-01). Para stores and publishes none, and nothing filters routes by mapper.
- An "In Para" link table from now on: a migration the owner applies (phase 6).
- The Read me's ten questions, answered 2026-12-01:
  1. Mode is only the count tabs; the filter menu has no Mode facet.
  2. The drawer lies over the table's right side; the table keeps its width. It is not modal: the
     table, filters and search keep working while it is open (2026-12-01).
  3. "Edited by" is the drawer's row only, asked live (phase 4); no column and no filter.
  4. A clipped route carries a small text-and-icon flag in its row.
  5. "Copy link" copies the studio's link to the route; "Open in OSM" opens osm.org.
  6. 50 rows a page, with Previous and Next.
  7. Dates read "28 Nov 2026" everywhere, the data-age line too.
  8. The drafted search icon is approved. External-link and copy-link icons: an existing one if
     the design system has it, else drafted in the same style, kept in the feature folder and
     flagged in the PR.
  9. Desktop only: no phone layout.
  10. The line sketch keeps its look (violet line, orange dashed gaps, green start, red end), in
      colour tokens.
- Answered 2026-12-01: the way in is "OSM routes" on the studio's map switch; Last edited starts at
  Any time; where design and data disagree, the page keeps the data's honest version (gap widths, the date alone, the raw network tag, no "Metro
  Manila", Manila days); Figma's light grey #a1a1a1 becomes text/tertiary #525252; a mode with no
  routes and no filters says "No OSM routes of this kind yet".

## Phases

| # | Ticket | What | Needs the owner | State |
| --- | --- | --- | --- | --- |
| 1 | `issues/01-index-data.md` | The index carries what the table needs: operator, clipped, Manila dates | No | Resolved (#1349) |
| 2 | `issues/02-page-and-table.md` | The page, the table, search, mode tabs, filters, sort, pages, states | Review of the screens; the entry from the map (see the ticket) | Resolved (#1350, #1360) |
| 3 | `issues/03-details-drawer.md` | The drawer, its sketch and its three actions | Review of the screens; the drafted icons | Resolved (#1351) |
| 4 | `issues/04-mapper-names.md` | The drawer asks osm.org who last edited the route | No | Ready for an agent; the owner said later |
| 5 | `issues/05-mapper-filters.md` | Dropped: no Edited by column or filter | — | Dropped |
| 6 | `issues/06-in-para-links.md` | The "In Para" link table, its migration and the page's badge | Yes: the owner applies the SQL | Resolved (#1367, #1372, #1373) |

Phases 1 to 3 build in order, each its own pull request on the one before. Phase 4 builds on 3.
Phase 6's SQL can land any time; the page reads it only after the owner applies it.

## Where it lives

`src/features/studio/osm-routes/`, beside the picker it shares the files and their reader with.
The page is a lazy chunk the studio loads when the address asks for it
(`/studio/?view=osm-routes`), never the public page (`scripts/checks/check-build.mjs`).
