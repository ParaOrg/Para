# The monthly workflow writes the mapper names

Status: needs-info
Blocked by: 01
Type: task

## Why

"Edited by" names the mapper of each route's last edit, from a separate public file (the owner's
decision). The extract cannot give it: Geofabrik's public extracts carry no user names or ids
(their OPL lines read `i0 u`), by design since 2018.

## What

A step in the monthly Landmarks workflow (`.github/workflows/landmarks.yml`), after the OSM route
files are written:

- `scripts/osm-routes/osm-mappers.mjs` asks the OSM API for the current version of every relation
  in the index: `GET https://api.openstreetmap.org/api/0.6/relations.json?relations=<ids>`, in
  batches of 100 ids, one request at a time, with a `User-Agent` naming Para's workflow. It
  writes `public/data/osm-routes/v1/mappers.json`: the header (licence, attribution, extract
  date) and one row per relation, `[id, version, user]`. A version that differs from the index's
  is kept as asked (OSM moved on since the extract) and the row says so.
- The file's check: every index route has a row, the user is a string, the file is under 200 kB.
- The refresh pull request's table gains a line: how many routes changed mapper.

## Rules

- A `.github/` change merges alone, after the coordinator's go-ahead (`docs/agents/how-we-work.md`).
- The script and its unit check land first, in their own pull request; the workflow step after.

## Needs the owner

- **Privacy.** OSM user names are public on osm.org, but Geofabrik leaves them out of its
  extracts because they are personal data under the GDPR. A file of names beside each route is a
  new copy of that data. Is a public file right, or should the studio fetch names live from the
  OSM API instead (no copy kept, an editor's browser asks osm.org)?
- Whether "Edited by" links to the mapper's osm.org profile.
