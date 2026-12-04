# Scale study: can Para keep up with 10,000 routes?

Status: measured and planned. No fix started. The design is a proposed ADR,
`docs/adr/0014-the-published-map-is-cut-into-route-tiles-and-area-files.md` (status Proposed).
Measured 2026-12-04 on `staging` at `6666c490`.

## In plain words

**No. Today's commuter map stops being usable long before 10,000 routes.** It was built
to read the whole map at once, and at 10,000 routes the whole map is 60 MB.

- **Today (35 routes)** a mid-range phone on a good signal shows the routes in about 3 s.
- **At about 500 routes** it is about a second slower, and on a weak signal (Slow 4G) the first
  visit passes 8 s.
- **At the old Para's size (1,750 routes)** a first visit shows the routes at 6 s on a good
  signal and **18 s** on a weak one. Even a return visit takes 4.7 s.
- **At 2,650 routes the site stops deploying.** Cloudflare serves no file over 25 MiB, and the
  older `map.json` the publish still writes passes it there.
- **At 10,000 routes** a first visit takes **23 s** on a good signal and **76 s** on a weak one,
  the phone freezes for 5 s at a time, and the tab holds 1.3–1.5 GB of memory. The publish takes
  19 minutes, writes a `map.json` of 99.5 MB (GitHub refuses a file over 100 MiB), and its
  17,110 line files fill Cloudflare's free plan's 20,000-file limit.

What does **not** break: place search's matching (2–4 ms even at 10,000 routes), tapping a route
(its card still opens in about a second), panning and zooming (their cost here is drawing, the
same at every scale), and the offline copy (it works at every scale, at up to 60 MB).

**The fix is to stop sending the whole map.** Send the route lines as map tiles, the way the
streets already come, and keep only names, stops and places in a small file. Measured, the first
screen would cost about the same at 5,000 routes as the whole map costs today at 500.
**Start when the published map reaches 250 routes** (it has 35), so it lands before 500.

## How this was measured

- **The maps.** Today's published map copied over a grid, as the scale suites do
  (`tests/e2e/lib/big-map.mjs`: 25 copies to a row, 0.03° apart), extended in a throwaway script:
  every copy has fresh random ids and its own small offset, so compression is not flattered by
  repeats; lines have a point every 20 m, as the router gives; hotspots grow at about one per ten
  directions; each copy's links and ends point at a copy of the hotspots. Six scales:

  | Name here | Routes | Directions | Hotspots | Links |
  | --- | --- | --- | --- | --- |
  | today | 35 | 69 | 210 | 662 |
  | 500 | 490 | 966 | 210 | 9,268 |
  | old Para | 1,750 | 3,450 | 420 | 33,100 |
  | 2,500 | 2,520 | 4,968 | 420 | 47,664 |
  | 5,000 | 5,075 | 10,005 | 1,050 | 95,990 |
  | 10,000 | 10,150 | 20,010 | 2,100 | 191,980 |

  The copy of today's map reproduces the real index within 2% (306.5 kB against 307.8 kB raw).
- **The publish.** The real publish's own modules (`assemble.mjs`, `shapes.mjs`,
  `write-files.mjs`) run on those rows as the database would give them; only the database read
  and the signboards were left out. Timed per step, in Node on this container (4 cores).
- **The commuter map.** The production build of `staging`, with the commuter-load harness
  (branch `claude/commuter-load-harness`, `.scratch/commuter-load/report.md`): a local HTTP/2
  site and a disk mirror of Para's tiles server, one shaped phone link, a Pixel 7 profile with
  the CPU slowed 4×, Fast 4G (165 ms, 8.1 Mbit/s) and Slow 4G (563 ms, 1.44 Mbit/s), first,
  return and offline visits. Two runs per scale on Fast 4G (medians), one on Slow 4G, one CPU
  profile. Added for this study: brotli at quality 4, as Cloudflare sends it (staging's index
  measured 50,407 bytes; brotli 4 gives 50,465), memory, a pan-and-zoom pass and the offline
  stores' sizes.
- **The studio.** The same build at `/studio/`, signed in as an editor against a stand-in of the
  database's REST API holding the generated rows (a fast stand-in for the four big tables,
  `fake-studio-db.mjs` for the rest), a bare grey basemap, 1280×800, normal CPU and 4×.
- **Search and the options' sizes.** The app's own search functions (`place-search.ts`,
  `directions-at.ts`) and index reader in Node, and the design options' files made from each
  scale's index (route tiles cut by MapLibre's own geojson-vt and vt-pbf).

**Caveats, as in the earlier reports:** no GPU here, so map drawing runs in software and frame
times say little; MapLibre's worker cannot be slowed in Chrome, so every time that depends on it
is optimistic on a real phone; the publish ran on one core beside the first browser runs, which
made today's return visit slower than in the commuter-load report (routes at 2.3 s against
1.9 s; first visits matched at 2.8 s). Compare scales with each other, not with
that report. All scripts are throwaway and outside the repository; "Harness" at the end says
what they were.

## Measurements

### 1. What the publish writes, and how long it takes

| Scale | Index (app) raw | gzip | brotli 4 (sent) | `map.json` raw | All six index shapes, raw | Line files | Their bytes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| today | 0.3 MB | 60 kB | 49 kB | 0.4 MB | 2 MB | 59 | 0.4 MB |
| 500 | 3.0 MB | 567 kB | 369 kB | 4.8 MB | 18 MB | 826 | 4.9 MB |
| old Para | 10.5 MB | 2.2 MB | 1.4 MB | 17.2 MB | 65 MB | 2,950 | 17 MB |
| 2,500 | 15.0 MB | 3.1 MB | 2.1 MB | 24.7 MB | 93 MB | 4,248 | 25 MB |
| 5,000 | 30.3 MB | 6.9 MB | 4.4 MB | 49.7 MB | 188 MB | 8,555 | 50 MB |
| 10,000 | 60.5 MB | 14.5 MB | 9.3 MB | 99.5 MB | 377 MB | 17,110 | 100 MB |

Every direction costs about 3 kB raw in the index: its overview about 1.7 kB, its links (about
ten, each with two ids) about 1.2 kB. Overviews are two thirds of the bytes; links most of the
rest. Hotspots are small.

| Scale | Assemble (thin and check each line) | Line files (stretches, beside stops) | Same, nothing changed | Build and check the six shapes | Whole run | Peak memory |
| --- | --- | --- | --- | --- | --- | --- |
| today | 1.9 s | 0.2 s | 0.1 s | 0.03 s | 3 s | 0.2 GB |
| 500 | 27 s | 0.6 s | 0.5 s | 0.2 s | 37 s | 0.4 GB |
| old Para | 106 s | 2.9 s | 2.4 s | 1.5 s | 2.4 min | 0.8 GB |
| 2,500 | 156 s | 3.8 s | 2.9 s | 1.3 s | 3.4 min | 1.1 GB |
| 5,000 | 338 s | 18.6 s | 15.9 s | 4.3 s | 7.7 min | 2.0 GB |
| 10,000 | 792 s | 62.6 s | 70.7 s | 6.4 s | 18.6 min | 4.0 GB |

- **Assemble is linear**, 31–40 ms per direction: `maxDeviation` measures every point of a line
  against every point of its thinned line, a cost per line, not per map.
- **The line files grow with directions × hotspots**, as each line is judged against every
  hotspot's box (`passBoxes`, `besideForFile`): 3.8 s at 2,500 routes, 63 s at 10,000. The one
  step worse than linear. Not yet a problem; at 20,000 routes and 4,000 hotspots it would be
  about 4 minutes.
- **The nightly runner copes** (GitHub's runner has 16 GB). The limits are where the files go:
  - **Cloudflare serves no static file over 25 MiB** (`docs` of Workers static assets, checked
    2026-12-04). `map.json` passes it at about **5,300 directions (2,650 routes)**, and the
    deploy then fails; `index.v6.json` passes it at about 8,700 directions (4,350 routes).
  - **20,000 files per deployed version** on the Workers Free plan (100,000 on Paid). The site is
    about 2,870 files without lines; the line files take it to 19,980 at 10,000 routes.
  - **GitHub** warns at 50 MiB per file and refuses 100 MiB. `map.json` is 49.7 MB at 5,000
    routes and 99.5 MB at 10,000. Every changed publish commits all six index shapes
    (188 MB raw at 5,000 routes); how much git's delta compression saves between two nights was
    not measured.

### 2. The commuter map, on a phone

Pixel 7 profile, CPU 4×. Seconds from the navigation. "Index sent": what the network carried.
"Index in": the index read and the app holding it. "Routes": the route lines drawn. "Streets":
the basemap's first tiles and labels.

**First visit, Fast 4G** (median of 2):

| Scale | Index sent | Its download | Index in | Routes | Streets | Map idle | Main thread blocked | Longest task | Tap → card | JS heap | Tab memory |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| today | 49 kB | 0.5 | 1.3 | **2.8** | 6.7¹ | 9.0 | 8.8 s | 0.6 s | 0.8 s | 21 MB | 460 MB |
| 500 | 369 kB | 1.1 | 1.8 | **3.6** | 5.1 | 5.8 | 10.3 s | 0.6 s | 0.7 s | 22 MB | 533 MB |
| old Para | 1.4 MB | 2.6 | 4.0 | **6.1** | 7.1 | 8.4 | 12.1 s | 0.7 s | 1.2 s | 36 MB | 676 MB |
| 2,500 | 2.0 MB | 3.7 | 5.6 | **7.1** | 7.9 | 9.3 | 10.9 s | 1.4 s | 0.7 s | 50 MB | 787 MB |
| 5,000 | 4.4 MB | 7.0 | 9.7 | **12.4** | 6.1 | 7.3 | 16.2 s | 2.7 s | 0.8 s | 141 MB | 1,014 MB |
| 10,000 | 9.3 MB | 13.5 | 17.6 | **22.9** | 7.5 | 8.4 | 24.4 s | 5.6 s | 0.9 s | 271 MB | 1,493 MB |

¹ One slow run (8.3 s) while the publish shared the CPU; the other was 5.0 s.

At 5,000 routes and more the streets come *before* the routes: the index is still arriving.
At 10,000 routes even the first paint (the "Loading map…" page) slipped to 5.7 s in one run,
since `index.html`'s early request for the index shares the link with the app's code.

**First visit, Slow 4G** (one run):

| Scale | Index download | Routes | Streets |
| --- | --- | --- | --- |
| today | 3.4 | **6.7** | 10.1 |
| 500 | 6.0 | **8.4** | 10.5 |
| old Para | 15.4 | **18.3** | 12.0 |
| 2,500 | 19.6 | **23.2** | 11.6 |
| 5,000 | 35.6 | **42.0** | 13.5 |
| 10,000 | 66.1 | **76.3** | 15.8 |

**Return visit, Fast 4G** (nothing downloaded: the index is unchanged and answered 304):

| Scale | Index in | Routes | Streets | Map idle | Main thread blocked | Longest task | Tap → card | Tap's input delay to paint | Tab memory |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| today | 0.9 | **2.3** | 3.9 | 5.2 | 9.5 s | 0.7 s | 1.2 s | 1.5 s | 460 MB |
| 500 | 1.8 | **3.4** | 4.5 | 5.7 | 10.4 s | 0.7 s | 0.9 s | 1.1 s | 505 MB |
| old Para | 2.9 | **4.7** | 6.0 | 8.7 | 11.0 s | 0.8 s | 0.7 s | 1.0 s | 651 MB |
| 2,500 | 3.7 | **6.0** | 6.0 | 8.3 | 11.1 s | 1.1 s | 0.5 s | 0.9 s | 771 MB |
| 5,000 | 5.7 | **8.6** | 9.8 | 11.1 | 15.9 s | 2.8 s | 1.2 s | 1.6 s | 993 MB |
| 10,000 | 9.4 | **15.8** | 14.1 | 18.8 | 26.3 s | 5.0 s | 1.6 s | 2.3 s | 1,309 MB |

A return visit after a publish that changed anything downloads the whole index again, so it
costs a first visit's index download on top.

**Offline** (the installed app, no network): routes at 2.1 s today, 2.8 s at 500, 6.4 s at the
old Para, 5.0 s at 2,500, 6.9 s at 5,000, **12.1 s** at 10,000. The offline copy worked at every
scale. Its store (`map-file`) held 0.3, 2.9, 10.2, 14.6, 29.5 and 59.1 MB; the whole site's
storage was 3 MB today and 60.5 MB at 10,000 routes, far under the browser's quota (10 GB here).
The precache is the app's code (2.1 MB, the same at every scale); the index is not in it.

**Where the time goes**, return visit at 4×, the CPU profile's main thread:

| | old Para | 10,000 |
| --- | --- | --- |
| Native work: the response read as JSON, the lines copied to MapLibre's worker | 5.2 s | 14.1 s |
| MapLibre on the main thread | 2.0 s | 7.4 s |
| zod, validating the index (twice on a return visit) | 0.6 s | 2.4 s |
| Para's own code (`routesBounds` alone 0.55 s at 10,000) | 0.5 s | 2.0 s |
| Garbage collection | 0.3 s | 1.5 s |

MapLibre's worker also cuts every overview into tiles at every zoom it is shown (geojson-vt);
it ran here unslowed, so a real phone would be slower still.

**Pan and zoom**: eight jumps between zooms 9 and 15 took 22–25 s in all at every scale, the
long tasks 19–24 s, the longest 0.3–0.7 s. In software drawing that is the drawing; the route
count barely moves it. On a real GPU it may matter more, through the worker's tiling, which this
container cannot slow.

**Tap → card** held at 0.5–1.6 s at every scale. The taps landed after the load; a tap during
the load waits out the long tasks above (up to 5 s at 10,000 routes).

### 3. Search

The app's own functions in Node at full speed (a phone at 4× is about four times these):

| Scale | Read and validate the index | Match one query | List the vehicles of the top 8 places (worst query) |
| --- | --- | --- | --- |
| today | 16 ms | 0.2–0.6 ms | 0.2 ms |
| 500 | 62 ms | 0.3–0.7 ms | 2.5 ms |
| old Para | 139 ms | 0.4–1.6 ms | 11 ms |
| 2,500 | 193 ms | 0.3–1.1 ms | 18 ms |
| 5,000 | 337 ms | 0.6–1.7 ms | 45 ms |
| 10,000 | 926 ms | 1.1–3.7 ms | **205 ms** |

Matching names never becomes a problem: it reads hotspots, and there are few. **Listing each
place's vehicles walks every link** (`linkedDirectionIds` filters the whole link list per place;
`directionsAtHotspots` also builds a lookup of every direction on every render of the public
map while place search is shown). At 10,000 routes that is about 0.8 s on a phone after each pause in typing. Breaking
point: about 5,000 routes (45 ms here, about 0.2 s on a phone).

### 4. The studio

Laptop, 1280×800, bare basemap. "Normal" is this container's CPU; "4×" stands in for a cheap
laptop. The stand-in answers at once, so these times have **no network in them**: against the
real database each request also waits its round trip, and the link pages are many.

**Opening** (seconds from the navigation):

| Scale | Requests at open | Read at open | of which links | Lines on screen, normal / 4× | Hotspots in, normal / 4× | Main thread blocked, 4× | JS heap | Tab memory |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| today | 6 | 0.4 MB | 0.1 MB | 1.1 / 2.6 | 1.2 / 2.8 | 2.8 s | 18 MB | 330 MB |
| 500 | 15 | 3.3 MB | 1.1 MB | 1.4 / 2.0 | 1.5 / 2.2 | 2.6 s | 22 MB | 404 MB |
| old Para | 43 | 11.6 MB | 4.1 MB | 2.2 / 4.9 | 2.3 / 5.1 | 4.7 s | 27 MB | 599 MB |
| 2,500 | 59 | 16.6 MB | 5.9 MB | 2.7 / 5.2 | 2.8 / 5.5 | 4.1 s | 83 MB | 658 MB |
| 5,000 | 118 | 33.6 MB | 11.8 MB | 3.8 / 8.2 | 4.1 / 8.5 | 6.7 s | 57 MB | 860 MB |
| 10,000 | 231 | 67.2 MB | 23.6 MB | 6.6 / **13.2** | 7.0 / **13.8** | 10.5 s | 102 MB | 1,331 MB |

Every table is read whole, 1,000 rows a page: at 10,000 routes 22 pages of directions (39 MB of
overviews), 192 of links, 11 of routes' edit stamps.

**Using it** (4×; normal in brackets):

| Scale | Route tap → lit | Place search, last key → results | Drawing's hover, per mouse move, zoom 13 | Zoom out to zoom 10 |
| --- | --- | --- | --- | --- |
| today | 0.46 s (0.17) | 0.02 s (0.00) | 120 ms (23) | 1.1 s (0.8) |
| 500 | 0.42 s (0.18) | 0.02 s (0.00) | 78 ms (22) | 1.5 s (1.1) |
| old Para | 0.44 s (0.18) | 0.01 s (0.00) | 136 ms (27) | 1.7 s (2.0) |
| 2,500 | 0.35 s (0.17) | 0.05 s (0.00) | 127 ms (21) | 2.0 s (1.8) |
| 5,000 | 0.49 s (0.23) | 0.45 s (0.00) | 258 ms (62) | 2.3 s (2.7) |
| 10,000 | 0.59 s (0.23) | **1.2 s** (0.00) | **331 ms** (247) | **31 s** (7.0) |

Drawing's hover runs 16 `queryRenderedFeatures` per mouse move (studio-smoothness report, b);
it reads every route line under the cursor, so it grows with how many lines stack on a road.
The tap stays quick: it reads one line. Zooming out to the whole map at 10,000 routes makes
MapLibre's worker cut every overview again; on a cheap laptop the studio froze for 31 s.

## The breaking points

"Breaking" is where a budget or a fair phone limit is crossed. Routes are about half the
directions.

| Part | Limit | Crossed at | Cause |
| --- | --- | --- | --- |
| The publish's index warning | 150 kB gzipped (`index-weight.mjs`) | ~85 routes | every direction adds about 0.9 kB gzipped |
| Commuter, return visit | 1 s slower than today | ~450 routes | the whole index read, validated twice and handed to MapLibre on every visit |
| Commuter, first visit, Slow 4G | routes within 10 s | ~700 routes | the whole index downloaded before any route is drawn |
| Commuter, first visit, Fast 4G | routes within 5 s (the scale suite's own budget, on a runner) | ~1,200 routes | the same |
| The site's deploy | Cloudflare's 25 MiB per file | **~2,650 routes** (`map.json`) | the oldest shape, every route in full; then `index.v6.json` at ~4,350 |
| Commuter, frozen page | no task over 1 s | ~2,000 routes | one read and one copy of the whole index |
| Search | vehicles listed within 0.2 s on a phone | ~5,000 routes | every link walked per place |
| Commuter, memory | tab under 1 GB | ~5,000 routes | the whole index in the page and in MapLibre's worker |
| GitHub | 50 MiB warning, 100 MiB refused | ~5,000 and ~10,000 routes | `map.json` |
| The site's deploy | 20,000 files (Workers Free) | ~10,000 routes | one line file per direction |
| The publish | nightly run under 30 min | not crossed (18.6 min at 10,000) | line files grow with directions × hotspots |
| Studio | lines within 5 s on a cheap laptop; under 20 MB read to open | ~2,500 routes (5.2 s, 16.6 MB, before any network wait) | every direction, hotspot and link read on opening; drawing's hover and zooming out grow with the lines on screen |

So: **the commuter map's practical limit is about 500–700 routes** on a weak signal and about
1,200 on a good one, the deploy's about 2,650 routes, and the studio's about 2,500. The old
Para's 1,737 routes are past the commuter's limit already.

## The plan

The options, their costs, risks, effect on offline use and on the 416 kB budget, and the staged
migration are in the proposed ADR,
`docs/adr/0014-the-published-map-is-cut-into-route-tiles-and-area-files.md`. In short:

| Option | What it buys | Cost | Verdict |
| --- | --- | --- | --- |
| A. Index split by area | names and stops loaded as panned | 2–3 sessions | for names and stops, later; no help for the first screen, which frames every route |
| B. Route overviews as vector tiles (PMTiles in R2, served by the tiles Worker) | the first screen costs what is in view: 29 kB at 500 routes, 145 kB at 2,500, 264 kB at 5,000 (zoom 9, four tiles) instead of 0.4, 2.0 and 4.4 MB | 3–4 sessions | **first** |
| C. A compact search index | search reads 5–33 kB, never the links | 1 session | **with B** |
| D. The studio by area | the studio reads what is in view | 2 sessions | start at 1,500 routes, before its limit at ~2,500 |
| E. A trimmed index | 16% less sent | 1 session | in passing, with B's new shape |

Without lines, the index is 69 kB at 500 routes, 282 kB at 2,500, 601 kB at 5,000 and 1.27 MB at
10,000 (brotli): B alone holds up to about 2,700 routes, then A for names and stops.

**Recommendation: B with C, started at 250 routes on the published map, landed by 500.** Before
that, stage 0 at once: stop writing `map.json` (its retirement is already due, `map-file.ts`) so
the deploy limit moves from 2,650 to 4,350 routes, and keep the whole-map lookups out of each
render.

## What this study did not settle

- A real phone's GPU and MapLibre worker. Every worker-side figure here is optimistic.
- Git's growth: how much the repository grows per changed publish at scale.
- The generated maps put copies of today's routes on a grid. Real routes would overlap more on
  the main roads, which makes low-zoom route tiles heavier and corridors more worthwhile.
- Copies of routes past the hotspots' copies link to hotspots elsewhere on the grid; their cards'
  timelines are geographically wrong. Byte counts and load times are unaffected; a few orange
  stretches are missing from those copies' line files.

## Harness

Throwaway, kept outside the repository (this session's scratchpad):

- `gen.mjs`: database-shaped rows at a scale, and the publish's own modules run on them.
- `search.mjs`: the index reader and place search, timed.
- `options.mjs`: the design options' files, sized; route tiles cut with geojson-vt and vt-pbf.
- `studio.mjs`: the studio at a scale against a stand-in REST API.
- The commuter-load harness (branch `claude/commuter-load-harness`) with: a site per scale
  (`mksite.sh`), brotli 4, memory, a pan-and-zoom pass, the offline stores' sizes
  (`run.mjs`, `servers.mjs`), and `scale-matrix.sh`, `scale-table.mjs`.

If stage 1 is built, these become a `scripts/research/scale.mjs` so each PR can quote the same
numbers before and after.
