# The index carries what the table needs

Status: resolved
Type: task

## Why

The table reads only the index (`public/data/osm-routes/v1/index.json`, some 600 kB, 1,022
routes); a route's own file is read when its drawer opens. Three things the design shows are
missing from the index or wrong in it:

- **Operator.** The search field finds "name, ref, from or to, operator, relation id". The
  operator is only in each route's file.
- **Clipped.** A clipped route carries a flag in its row (answer 4), and "Needs work" covers
  clipped routes. Only the route's file says so.
- **Manila dates.** The date popover says "Last edited on OpenStreetMap, in Manila time". The
  writer keeps the first ten characters of OSM's UTC timestamp, which is the day before in
  Manila for an edit made between 00:00 and 08:00 there.

The relation's last-edit date and version are already in the index.

## What to do

- `scripts/osm-routes/osm-route-file.mjs`: two index columns, `operator` and `clipped`, before
  `coarse`; `last_edit` is the date in Manila (UTC+8, no daylight saving) in both files; the
  index check knows the new row.
- `src/features/studio/osm-routes/osm-route-schema.ts`: the index row's two new fields, as
  `operator` and `isClipped`.
- Rewrite the committed index once from the committed route files (each holds `operator` and
  `clipped`), so the reader and the data agree before the next monthly refresh. The dates already
  committed stay UTC until that refresh: their timestamps are not kept.
- The unit checks and the e2e stub index (`tests/e2e/studio-osm-start-test.mjs`) take the new row.

## Done when

- `node --test tests/unit/osm-route-file-test.mjs` passes, the committed index included.
- The index stays under its 1,500 kB limit.

## Comments

- Built on `claude/osm-routes-data` (2026-12-01).
- 2026-12-03, resolved: merged into `staging` as #1349 (2026-12-01) and in the release of 2026-12-03.
