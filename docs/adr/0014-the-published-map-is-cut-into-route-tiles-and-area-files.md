---
status: proposed
date: 2026-12-04
---

# The published map is cut into route tiles and area files as it grows

Proposed, not accepted. Written from the scale study (`.scratch/scale-study/report.md`), which measured the map at 35 routes (today), and at about 500, 1,750 (the old Para), 2,500, 5,000 and 10,000 routes. Nothing here is built. The owner decides.

## Context

The public map reads one index (ADR 0001): every route, every direction's overview line, every hotspot and every link, in one file. A phone downloads all of it on its first visit and again after every publish that changed anything. It reads all of it, validates all of it, and hands every overview to MapLibre as one GeoJSON source. That cost grows with the whole map, wherever the commuter is looking.

Measured on a mid-range Android phone (Pixel 7 profile, CPU slowed 4×), Cloudflare's own compression:

| Routes (directions) | Index sent | Routes drawn, first visit, Fast 4G | Same, Slow 4G | Return visit | Longest freeze | Tab memory |
| --- | --- | --- | --- | --- | --- | --- |
| 35 (69), today | 49 kB | 2.8 s | 6.7 s | 2.3 s | 0.7 s | 460 MB |
| 490 (966) | 369 kB | 3.6 s | 8.4 s | 3.4 s | 0.7 s | 505 MB |
| 1,750 (3,450) | 1.4 MB | 6.1 s | 18.3 s | 4.7 s | 0.8 s | 650 MB |
| 2,520 (4,968) | 2.0 MB | 7.1 s | 23.2 s | 6.0 s | 1.1 s | 770 MB |
| 5,075 (10,005) | 4.4 MB | 12.4 s | 42.0 s | 8.6 s | 2.8 s | 990 MB |
| 10,150 (20,010) | 9.3 MB | 22.9 s | 76.3 s | 15.8 s | 5.0 s | 1.3 GB |

Two outside limits come before the phone gives up: Cloudflare serves no static file over 25 MiB (the older `map.json` passes it at about 2,650 routes, the app's own index at about 4,300) and no more than 20,000 files on the free plan (the line files take it at about 10,000 routes).

Of the index's bytes, the overview lines are two thirds, the links most of the rest.

## Options

Each is costed in sessions of Opus work; each is a new published shape (`map-file.ts`), so the shapes before it are kept for installed apps, as now.

### A. Split the index by area

The publish writes the index in grid cells (about 10 km), and the app fetches the cells in view.

- **Changes:** the publish (cutting, a cell list), `fetch-index.ts` and the hooks that hold the whole index (route source, hotspots, links, search), which today assume one load.
- **Cost:** about 2–3 sessions.
- **Risks:** the opening view frames every route, so it needs every cell: no gain on the first screen, which is where the time goes. A long route crosses many cells and is either cut or copied. Search and a hotspot's routes need data from cells not loaded.
- **Offline:** cells seen are kept; the rest are not, unless warmed.
- **416 kB budget:** a cell loader and cache, 1–2 kB.
- **Verdict:** right for the routes' *names and stops* (stage 2 below), wrong for their lines.

### B. Route overviews as vector tiles

The publish cuts the overviews into vector tiles, z6–z14, one PMTiles file beside the basemap's in R2, served by the tiles Worker at `/routes/<version>/{z}/{x}/{y}.pbf` (ADR 0007). MapLibre draws them as a vector source. The index keeps every route's names and stops but no line.

- **Changes:** the publish (cut with MapLibre's own geojson-vt and vt-pbf, already installed, or Planetiler as the basemap is), an upload step in `publish-map.yml`, a route in `workers/tiles/`, the route layers in `features/routes/map/` (a vector source instead of GeoJSON; lighting and taps keep `feature-state` and the feature's id), the index's shape. The line files, read on a tap, stay as they are.
- **Cost:** about 3–4 sessions, the Worker and the workflow included.
- **Measured sizes (gzipped tiles):** the opening view (zoom 9, four tiles) is 29 kB at 490 routes, 104 kB at 1,750, 145 kB at 2,520, 264 kB at 5,075 and 496 kB at 10,150, against an index of 369 kB, 1.4 MB, 2.0 MB, 4.4 MB and 9.3 MB. A street view (zoom 14) is 2–9 kB a tile. Without overviews the index is 69 kB, 206 kB, 282 kB, 601 kB and 1.27 MB.
- **Risks:** tiles cached at the edge and on phones after a publish (hence the version in the path, and the old version kept a month for installed apps). Low zooms past about 5,000 routes need generalising: a zoom-8 tile holds 311 kB at 10,150 routes, so at zoom 10 and below the tiles would draw each road once ("corridors"), not each route. The commuter app (ADR 0008) must read the new source too: easiest before its first store release.
- **Offline:** the route tiles of each view seen are kept, as the basemap's are (CacheFirst). Installing the app warms Metro Manila's route tiles to zoom 12: 1.0 MB at 1,750 routes, 1.4 MB at 2,520, 2.7 MB at 5,075 and 5.4 MB at 10,150 (gzipped, zooms 6–12).
- **416 kB budget:** no new library: the Worker serves plain z/x/y, which MapLibre reads as it reads the basemap. The code that builds the GeoJSON from the index and frames on every overview goes. Net about zero.

### C. A separate compact search index

Place search reads the hotspots and which vehicles stop at each, not the routes. The publish writes that alone: each place's names, kind, point and modes.

- **Measured:** 5 kB today, 8 kB at 1,750 routes, 33 kB at 10,150 (brotli).
- **Changes:** the publish, `use-search-rows.ts` and `place-search.ts` read it. A place's vehicles no longer walk every link: today that walk costs 205 ms on this machine for one query at 10,150 routes, about 0.8 s on a phone, at every pause in typing.
- **Cost:** about 1 session. **Offline:** one small file, kept whole. **Budget:** none.
- **Verdict:** a precondition of A for names and stops, cheap, and it fixes search's own slow part.

### D. The studio reads by area

The studio reads every direction's overview, every hotspot and every link on opening, a page of 1,000 rows at a time. It would read the directions whose box is in view (columns `west`, `south`, `east`, `north`, kept by a trigger, as contributions already have), and draw the rest from the published route tiles of B. Measured: on opening it reads 16.6 MB in 59 requests at 2,520 routes and 67 MB in 231 at 10,150, its lines show at 5.2 s and 13.2 s on a cheap laptop before any network wait, and zooming out to the whole map at 10,150 routes froze it for 31 s.

- **Cost:** about 2 sessions, a migration included. **Risks:** a direction edited but not yet published shows its old line in the background until it is in view. **Budget:** the studio has none of the public page's.

### E. A lighter index, same model

Drop what the map does not read at load (a hotspot's note and created date, the source revisions), and write links as each direction's ordered hotspot numbers. Measured: 16% smaller sent (2.0 → 1.7 MB at 2,520 routes). Worth doing in passing; it moves no breaking point far.

## Proposed decision

**B, then C, then A for the names and stops; D for the studio from 1,500 routes.** In stages, each started early enough to land before the next limit:

| Stage | What | Start when the map has | Must land by | Why then |
| --- | --- | --- | --- | --- |
| 0 | Stop writing `map.json` (due anyway, `map-file.ts`); keep the index's lookups out of each render (`directionsAtHotspots`, `linkedDirectionIds`); a nightly scale run at 2× today's map | now | 250 routes | `map.json` passes 25 MiB first; the publish's weight warning (150 kB) passes at about 80 routes |
| 1 | B: route tiles; the index without lines; C: the search index | 250 routes | 500 routes | at 500 routes a first visit on Slow 4G is 1.7 s slower and a return visit 1.1 s slower than today; past 700 routes Slow 4G passes 10 s |
| 2 | A for names and stops: a small core (search index, route names) and area files of routes and their stops, read as the map is panned; line files to R2 | 1,500 routes | 2,500 routes | the index without lines passes 300 kB at about 2,700 routes; the line files near Cloudflare's file cap at 10,000 |
| S | D: the studio by area | 1,500 routes | 2,500 routes | at 2,500 routes the studio reads 17 MB to open and its lines take 5 s on a cheap laptop, before any network wait |

The recommended trigger is **250 routes on the published map**: start stage 1 then. The map has 35 today.

## Consequences, if accepted

- Commuters still never ask the database (ADR 0001): every part is a static file, published nightly, served by Cloudflare.
- A publish writes one more artifact (the route tiles) to R2, so the publish workflow needs the tiles bucket's write token, which today only `tiles.yml` holds.
- The first screen costs the same at 5,000 routes as it does at 500: what is in view, not the whole map.
- Offline, a commuter has the routes of the places they looked at and of Metro Manila at city zoom, not every line at street zoom; the line files already work this way.
- The shapes before the new one are written for a month at least after it ships, as now, so the publish's output grows for that month.
