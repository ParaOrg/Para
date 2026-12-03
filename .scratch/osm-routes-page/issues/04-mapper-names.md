# The drawer asks osm.org who last edited the route

Status: ready-for-agent
Blocked by: 03
Type: task

## Why

The drawer's Edited by names the mapper of the route's last edit. The extract cannot give it:
Geofabrik's public extracts carry no user names or ids (their rows read `i0 u`). The owner
(2026-12-01): ask OpenStreetMap's API live, from the studio, when a route's drawer opens. Para
stores and publishes no mapper name, and nothing lists or filters routes by mapper.

## What

- `src/features/studio/osm-routes/`: a fetcher, `fetchOsmLastEditor(id)`, that asks
  `https://api.openstreetmap.org/api/0.6/relation/<id>.json`, checks the answer with Zod (the
  element's `version`, `user`, `uid` and `timestamp`) and throws on an error, with its key in
  `osmRouteKeys` and a `useOsmLastEditorQuery(id)` hook (TanStack Query, kept for the visit).
- The drawer's Edited by row, between Version and Network: the user's name, linked to
  `https://www.openstreetmap.org/user/<name>` in a new tab. While it is asked, a quiet line says
  so; when it fails, it says so with Try again; when OSM's version is newer than the files', it
  says that too. The words go to the owner with the screens.
- No table column, no filter, no file, no `.github/` change.

## Rules

- The studio only: the public page and the contributor page never ask
  (`scripts/checks/check-build.mjs` finds no `api.openstreetmap.org` in them).
- One request a drawer opened; nothing asked in the background.
- Stories: the name, asking, failed, a newer version on OSM.

## Done when

- A unit check reads a recorded API answer through the schema.
- The drawer's e2e step stubs the API and finds the name.
