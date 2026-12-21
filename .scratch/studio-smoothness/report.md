# Studio smoothness: measurements and fix plan

Status: measured, plan ready, no fixes started (the hub hands them out).
Measured 2026-12-03 on `staging` at `604f39c5`.

## In plain words

The studio is quick to open, and its lists and pickers are fine. Five things make it feel slow:

1. **Snapping a line waits up to a second** before it even asks the router. The studio allows one
   router request a second, and the hover preview usually used it just before the click.
2. **The first letters typed in place search freeze the page**: about 1.3 s on a normal laptop,
   about 6 s on a cheap one. That is when it downloads and reads 6.5 MB of shop and place names.
3. **Tapping a route takes about 0.9 s to show its card** (2.2 s on a cheap laptop). Most of the
   wait is the studio working out, in one go, which hintuans and terminals the line passes.
   Switching a direction tab redoes part of that work.
4. **While a line is being drawn, its moving arrows redraw the whole map 12–15 times a second**,
   even when nothing moves. A lit route's arrows also redraw on every frame of a zoom.
5. **Every point added or undone redraws the whole studio screen**: about 93 components, the save
   panel's form fields included. Opening a menu or tapping a route does the same.

Two suspects turned out **not** to be problems. The OSM routes page and the pickers show at most
50 rows (pickers 20), so nothing renders a thousand rows. And panning, zooming and hovering trigger
**no** React re-renders at all. Panning's cost is MapLibre drawing the map's 131 layers, 56 of them Para's own.

None of the fixes below changes how anything looks, except where marked **needs a decision**.

## How this was measured

- **The build**: the production build, made with `VITE_EXPOSE_MAP=1` and source maps (as
  `scripts/research/phone-speed.mjs` makes its own), served gzipped from a local server.
- **The browser and setup**: Playwright's Chromium, signed in as an editor against the suites'
  stand-in database (`tests/e2e/lib/fake-studio-db.mjs`, `studio-session.mjs`).
- **Data, "today"**: the published map, which is 35 routes, 50 directions and 165 hotspots.
- **Data, "dense"**: the same map copied 20 times over Metro Manila's centre, a few hundred metres
  apart. That is 1,000 directions and 2,940 hotspots, with 2,495 line pieces on screen at zoom 13.
- **Outside services**: the real OSM routes (about 1,000) and old Para routes (1,737) files. The
  router's real answers came through curl, held to a fixed 300 ms so the network wait is known.
  The basemap was Para's real tiles.
- **Two CPU speeds**: "Normal" is this container's CPU (4 cores). "4×" is the same with Chrome's CPU
  slowed four times, standing in for a cheap laptop.
- **Readings taken**:
  - frame times from `requestAnimationFrame`;
  - long tasks, and long animation frames with their scripts;
  - Event Timing (INP-style: input → next paint);
  - CDP `Performance.getMetrics` for main-thread and script time, and the CDP CPU profiler,
    source-mapped to `src/`;
  - counts of every `setData`, `queryRenderedFeatures`, `setPaintProperty` and similar map call,
    and of map renders;
  - `localStorage` writes;
  - React commits, and the components each commit rendered (a dev build with a DevTools-hook
    stand-in);
  - heap, DOM nodes and listeners over 10 minutes.

**One big caveat: there is no GPU in this container.** WebGL runs in software (SwiftShader), so
anything that repaints the map is far slower here than on any real laptop. Full-screen frame rates
measured here, 3–12 fps while panning, say nothing about the owner's machine. So the tables
separate two things:

- **The app's own main-thread JavaScript per map frame.** This carries over to real hardware: on a
  real GPU, the draw calls are cheap and this JS is most of the frame.
- **How often the app makes the map repaint.** Every repaint costs GPU time on a real machine too,
  and battery on a laptop.

To keep software drawing from swamping the numbers, timings ran at 1280×800 on a plain grey basemap
with all of Para's own layers on top. Load also used the plain basemap.

Throwaway scripts, kept outside the repo: `lib.mjs`, `instr.mjs`, `pan.mjs`, `interact.mjs`,
`draw.mjs`, `react.mjs`, `load.mjs` and `soak.mjs`. "A harness worth keeping" at the end proposes
what to turn into a suite.

## Measurements

### a. Map pan and zoom

Readings are per map frame, from 3 s of drag-panning and 2 s of wheel zoom over Metro Manila at
zoom 13. "Lit" means one route tapped, with its arrows flowing.

| Metric                                         | Normal, today | 4×, today | Normal, dense | 4×, dense | Target          |
| ---------------------------------------------- | ------------- | --------- | ------------- | --------- | --------------- |
| Main-thread JS per map frame, panning          | 3.1 ms        | 14.7 ms   | 3.8 ms        | 15.9 ms   | < 8 ms (55+ fps) |
| Main-thread JS per map frame, zooming          | 4.0 ms        | 17.7 ms   | 4.5 ms        | 25.2 ms   | < 8 ms          |
| Same, a route lit, zooming                     | 3.7 ms        | 15.9 ms   | 3.6 ms        | 19.2 ms   | < 8 ms          |
| React renders during pan, zoom, hover          | 0             | 0         | 0             | 0         | 0               |
| App `setData` per pan                          | 0             | 0         | 0             | 0         | 0               |
| Arrow `setData` during a 2 s zoom, route lit   | 139           | 107       | —             | —             | ≤ 1 per frame, and none once it rests |
| Map layers in the style (Para's own)           | 131 (56)      |           |               |           | fewer           |
| Repaints while idle, nothing lit               | 0             | 0         | 0             | 0         | 0               |

Where panning's JS goes, at 4× (source-mapped profile): it is all MapLibre's own `_render`.

- `renderLayer` and `draw` for the 131 layers, about 1.0 s of 4.5 s.
- Symbol placement (`_updatePlacement`), about 0.8–1.1 s. These are labels: hotspot names,
  landmarks, establishments.
- Tile clipping masks, about 0.6 s.
- No studio function is in the top 25.

So "work during map 'move' events" is **ruled out** as a cause. The `move` listeners exist
(`direction-arrows.ts`, `station-labels.tsx`, `locator-on-map.tsx`), but they cost nothing
measurable while panning.

### b. Drawing

Today's data, a new route drawn at zoom 16 in Pasig. Router answers were held at 300 ms.

| Metric                                                            | Normal                     | 4×                         | Target |
| ----------------------------------------------------------------- | -------------------------- | -------------------------- | ------ |
| Draw: click → line source updated                                 | 8–15 ms                    | 45–120 ms                  | < 50 ms |
| Draw: click → next paint (INP)                                    | 100–250 ms¹                | 170–340 ms¹                | < 100 ms |
| React components rendered per point added                         | 93 per commit, 3 commits   | same                       | < 20   |
| Snap: click → router asked                                        | 11 ms, then **740–950 ms** | 60 ms, then **340–865 ms** | < 50 ms |
| Snap: click → snapped line (router 300 ms)                        | **1.0–1.6 s**              | **1.3–1.6 s**              | ≈ router time + 50 ms |
| Hover while drawing: `queryRenderedFeatures` per mouse move       | **16**                     | 16                         | ≤ 3    |
| Hover while drawing: `setData` per mouse move                     | 4 (ghost, cursor, preview, arrows) | 4                  | ≤ 2    |
| Point drag: `setData` per mouse move                              | 1 line, 1 handles, 3 hover, ~3 arrows | same            | 1–2    |
| Point drag: React commits for the whole drag                      | 2                          | 2                          | ✓      |
| Point drag: `localStorage` writes                                 | 1 (2 KB)                   | 1                          | ✓      |
| Idle with a line drawn: arrow `setData` and full repaints per second | **12–15, forever**       | 8–9 (the "too slow" brake) | 0 once it has flowed |
| Undo: key → line updated                                          | 3–5 ms (93 components)     | 13–44 ms                   | < 50 ms |
| Box select, Move: React renders                                   | 0                          | 0                          | ✓      |

¹ Most of this INP is the software map repaint. Only the JS share carries over to real hardware.

The point-drag suspect ("the whole Workshop re-renders on every mouse move") is **ruled out**: a
drag writes straight to the map and commits to React only when it lets go. Undo is fast.

### c. Interactions

Today's data. "Done" is from the input to the thing being on screen.

| Interaction                                                      | Normal: INP / done                                    | 4×: INP / done                          | Target |
| ---------------------------------------------------------------- | ----------------------------------------------------- | --------------------------------------- | ------ |
| Tap a route line → its detail                                    | 368–400 ms / **894–935 ms**, of which **~230 ms blocking JS** | 920 ms / **2.2 s**, of which **~970 ms JS** | < 100 ms INP, < 300 ms done |
| The same route tapped again (cached)                             | 256–288 ms / 500 ms                                   | 544 ms / 916 ms                         | < 100 / 300 ms |
| Switch direction tab                                             | 216–256 ms / 525–562 ms (~100 ms JS)                  | 464 ms / 1.3 s                          | < 100 ms |
| Edit route (open its drawing)                                    | 360 ms / 1.2 s (~150 ms JS)                           | 488 ms / 1.8 s                          | < 300 ms done |
| Tap empty map (card closes and the camera flies back)            | 104–176 ms                                            | 280 ms                                  | < 100 ms |
| New menu, Map data sources, Map design                           | 16–32 ms                                              | 56–80 ms                                | ✓      |
| Open old Para picker / OSM picker                                | 24 ms / 26–50 ms                                      | 48 ms / 80–160 ms                       | ✓      |
| Open the OSM routes page                                         | 24–32 ms / 340 ms                                     | 144 ms / 545 ms                         | < 100 ms INP ✓ |
| OSM page: open a route's drawer                                  | 32 ms / 34–50 ms                                      | 80 ms / 127 ms                          | ✓      |
| OSM page: Filter, Sort, next page                                | 16–32 ms                                              | 40–224 ms                               | < 100 ms |

React renders per interaction, from the dev build:

| Interaction                  | Components rendered                                                              |
| ---------------------------- | -------------------------------------------------------------------------------- |
| Tap a route                  | 58, the whole Workshop tree                                                      |
| Open the New menu            | 65, the whole Workshop tree                                                      |
| Open the OSM page            | 336                                                                              |
| An OSM page keystroke        | 232: all 50 rows and their icons                                                 |
| Pan, zoom, hover             | 0                                                                                |

Where the route tap's JS goes:

- It is one synchronous React render, through `useMemo`. At normal speed that is 214 ms of the
  render's 233 ms.
- The time is in `haversine`, `passRuns` / `nearBox` / `take` (`routes/geo/pass-runs.ts`),
  `bboxContains`, `besideStops` / `besideFrom` (`routes/model/stops-along.ts`) and
  `rightOfLine`.
- That is `usePassStretches` → `stretchesOf` (`routes/map/pass-stretches.ts:162`). The studio works
  out each lit direction's pass stretches itself, walking every hotspot along the full line. The
  public map reads them from the line file. The result is kept per direction, which is why a
  second tap is faster.
- A direction tab spends ~64 ms in `besideStops`.

### d. Search

Keystroke → results on screen. Today's data.

| Search                         | Normal: INP / to results                                        | 4×: INP / to results                                      | Target |
| ------------------------------ | --------------------------------------------------------------- | --------------------------------------------------------- | ------ |
| Place search, first letter     | 16 ms / **1.3 s**, 1.0 s of long tasks                          | 24–88 ms / **0.8 s, then 5.6 s of long tasks on the 2nd letter** | < 200 ms |
| Place search, later letters    | median 48 ms / median 95 ms (long tasks 50–117 ms)              | median 208 ms / median 400 ms                             | < 50 ms / < 100 ms |
| Old Para picker (1,737)        | 16 ms / 4–7 ms                                                  | 32 ms / 20–36 ms                                          | ✓      |
| OSM picker (~1,000)            | 16 ms / 8–11 ms                                                 | 48 ms / 36–50 ms                                          | ✓      |
| OSM routes page search         | 16–24 ms (max 56) / 6–23 ms                                     | 80 ms (max 136) / 38–73 ms                                | < 50 ms at 4× |

What place search does on the first letter: it fetches and parses `data/search/v1/overture.json`
(4.5 MB) and `osm.json` (2.0 MB) on the main thread (`studio/maps/use-stores.ts`). Every later
letter scans every store linearly. It is behind `useDeferredValue`, but the scan itself is one
50–120 ms task at normal speed.

The pickers re-fold every name on each keystroke (`search-old-para-routes.ts:40`,
`search-osm-routes.ts:22`), but at 1–2 thousand rows that is still well under budget.

### e. Load: `/studio/`, signed in, cold cache

| Metric                                | Normal, today | 4×, today | Normal, dense | 4×, dense | Target |
| ------------------------------------- | ------------- | --------- | ------------- | --------- | ------ |
| First paint                           | 164–264 ms    | 412–716 ms | 180–260 ms   | 808 ms    | —      |
| Route lines on screen                 | 0.8–1.3 s     | 2.2–2.6 s | 2.5–3.1 s     | **7.8 s** | < 2 s / < 4 s |
| Main thread quiet (2 s with no long task) | 1.8–2.2 s | 3.7–4.1 s | 4.0–4.5 s     | **9.7 s** | < 3 s / < 5 s |
| Long tasks while opening              | 1.2–1.5 s     | 2.7–3.2 s | 2.8–3.4 s     | 8.1 s     | —      |
| JS downloaded (gzip), 27 files        | 630 KB        | same      | same          | same      | ≤ today |

The biggest chunks loaded at start, with the share of each that runs while opening (JS coverage):

| Chunk                          | Size (gzip) | Runs while opening |
| ------------------------------ | ----------- | ------------------ |
| maplibre                       | 138 KB      | 41%                |
| maplibre-gl-shared             | 135 KB      | 29%                |
| studio                         | 91 KB       | 21%                |
| shared                         | 77 KB       | 44%                |
| react                          | 58 KB       | —                  |
| supabase                       | 54 KB       | 14%                |
| osm-routes-page                | 15 KB       | 6%                 |
| establishment-drawing          | 13 KB       | —                  |
| zod                            | 10 KB       | —                  |
| tanstack-query                 | 10 KB       | —                  |

Notes on what loads:

- `osm-routes-page` is preloaded on purpose, 3 s after opening (`studio-pages.tsx:49`). That is
  fine.
- The studio chunk itself carries the whole drawing stack, the save sheets and both start-from
  pickers. 79% of it does not run while opening.
- The data read at start is only `index.v6.json` (61 KB) and `map-landmarks` (8 KB).

The dense map's slower open is the route lists and line rows, which are 14 MB uncompressed from
the stand-in. The studio-scale suite already budgets that.

### f. Ten minutes of use

Today's data, normal speed. This is 10.7 minutes of a scripted loop, repeated 18 times:

- tap a route, switch its tab, close it;
- pan and zoom;
- open Map data sources;
- type in place search;
- every other loop, a round trip to the OSM routes page (search, then back);
- start a route, draw 5 points, drag one, undo all, discard.

Readings were taken every 3 loops, after a forced garbage collection.

| Metric                                         | Start   | After loop 3 | After loop 18 (10.7 min) | Target         |
| ---------------------------------------------- | ------- | ------------ | ------------------------ | -------------- |
| JS heap                                        | 13.4 MB | 66.4 MB      | 69.9 MB                  | no growth      |
| DOM nodes (attached and detached)              | 306     | 1,737        | 438 (it rises and falls) | no growth      |
| JS event listeners                             | 209     | 363          | 363                      | no growth      |
| Map layers / sources / images                  | 56 / 24 / 22 | 52 / 24 / 22 | 52 / 24 / 22         | no growth      |
| Map event listeners / delegated layer listeners | 88 / 11 | 88 / 11     | 88 / 11                  | no growth      |
| Main-thread JS per map frame, panning          | 3.3 ms  | 2.9 ms       | 2.7 ms                   | no growth      |
| Repaints while idle, nothing lit               | 0       | 0            | 0                        | 0              |

What this shows:

- **No leaks of listeners, timers, map layers or sources**, and no slowdown over time.
- The heap's jump to 66 MB is place search's store names, read at the first letter: 6.5 MB of
  JSON becomes about 50 MB in memory and stays for the session. Fix 2 moves it into a worker.
- After that the heap creeps 3.5 MB over 9 minutes. That is small, likely caches (pass stretches
  kept per direction, the query cache); watch it, but it is not a fix.

A first soak run seemed to leak about 2,450 DOM nodes per visit to the OSM page. A heap snapshot
showed the detached tables were held by "DevTools console" handles: the measuring script's own
`waitForSelector`, which keeps an element handle alive. With a handle-free wait, the same 6
visits leave nothing behind. The future CI check should use locators, not `waitForSelector`, for
the same reason.

## The problems, ranked by how much the owner would feel them

1. **Snapping waits for the router's turn.** Evidence: click → router asked 740–950 ms, and click →
   snapped line 1.0–1.6 s with a 300 ms router (b). Cause: `snap.ts:34` sets
   `REQUEST_GAP_MS = 1000`, one request a second page-wide, through `router-queue.ts`. The hover
   preview (`use-snap-preview.ts`, after a 120 ms pause) takes the turn, and the click then waits
   for the next one. It is felt on every snapped point.
2. **Place search's first letters freeze the page for 1.3 s, or 6 s at 4×.** Cause: 6.5 MB of
   store names are fetched and parsed on the main thread at the first letter (`use-stores.ts`).
   Later letters take 95–400 ms each because of a linear scan.
3. **Tapping a route takes 0.9 s, or 2.2 s at 4×. About a quarter of that, ~45% at 4×, is one
   blocking render.** Cause: `usePassStretches` / `stretchesOf` walk each lit direction against
   every hotspot during render (`pass-runs.ts`, `stops-along.ts`, `geo.ts:83`). This grows with
   hotspots × line length, so it gets worse as the map fills up. The direction tab and Edit route
   pay part of it again.
4. **The drawing's arrows never rest.** They cause 12–15 `setData` calls and full-map repaints a
   second for as long as a line is drawn. Cause: `draw-arrows.ts:89` calls `flowChevrons` with no
   `flowForMs` and no `isPaused`, unlike the lit routes' 3 s flow. On a real laptop this is the GPU
   redrawing the whole map continuously: fans, battery, and every other frame competing with it.
   Also, a lit route's arrows `setData` on every zoom frame (`direction-arrows.ts:409`).
5. **Hovering while drawing queries the map 16 times per mouse move.** Cause: the explicit
   `queryRenderedFeatures` in `use-cursor-line.ts:110`, `use-snap-preview.ts:148` and
   `use-ghost-dot.ts:69`, plus MapLibre's own layer-delegated `mouseenter` / `mouseleave` handlers
   (`use-draw-events.ts`, `draft-lines.tsx`, `tap.ts`). Each of these queries per move. There are
   also 3–4 `setData` calls per move.
6. **Every drawing edit, a route tap or a menu re-renders the whole studio.** That is ~93
   components per point added, including the save panel's fields and the place picker. Cause: all
   state lives in `app/studio/workshop.tsx`. `useDrawing` returns a new object every render, and
   nothing below is memoised. It is cheap at normal speed (a few ms in production) and grows at
   4×. It also multiplies the cost of 3 and 4.
7. **Panning at 4× costs 15–25 ms of JS per frame, which is over the 16.7 ms budget.** Cause:
   MapLibre drawing 131 layers and placing labels, not studio code. It is the least actionable
   item: fewer layers, or fewer collision-checked labels at mid zooms, would mean a decision about
   what is shown.

Ruled out: leaks (section f: listeners, layers and sources flat over 10 minutes, DOM back to its size); long lists (the OSM page shows 50 rows, pickers 20); React re-renders on pan, zoom or
hover (0); point drag re-rendering per move (2 commits per drag); `localStorage` writes per drag
move (1 per drag).

## Fix plan: small PRs, in order

Each PR is one purpose and changes nothing visible unless marked. "Gain" uses the numbers above.

### 1. Snap: let the click's request skip the hover preview's turn, or reuse the preview's answer

- **Files**: `studio/drawing/snap.ts`, `router-queue.ts`, `use-snap-preview.ts`,
  `use-router-requests.ts`, plus unit tests in `tests/unit/`.
- **How**: when the click lands where the preview just asked, use the preview's answer, whether it
  is already in or still on its way. Otherwise let a click cancel a waiting preview and take its
  turn first.
- **Gain**: click → snapped line from 1.0–1.6 s down to about the router's own time.
- **Risk**: medium. The 1 s gap exists for the public OSRM demo server's usage policy, so the gap
  itself must stay.
- **Needs a decision**: if the owner wants the gap removed, that means Para's own router. That is
  an ops decision, not a code one.

### 2. Place search: read the store files off the main thread, and start before the first letter

- **Files**: `studio/maps/use-stores.ts`, `store-search-data.ts`, a new worker module.
- **How**: parse and fold the files in a Web Worker, and search there. Start the load when the
  field gets focus, or when the browser is idle after opening. Answer each keystroke from the
  worker.
- **Gain**: the 1.3 s (6 s at 4×) freeze goes. Later letters drop from 95–400 ms to under 50 ms of
  main-thread time.
- **Risk**: low to medium. A worker is new to the studio; Vite bundles it. It needs a check that
  the public page carries none of it (`check-build.mjs` already guards the studio).
- **Visible**: no.

### 3. Route tap: take the pass-stretch walk out of the tap's render

- **Files**: `routes/map/pass-stretches.ts`, `routes/geo/pass-runs.ts`,
  `routes/model/stops-along.ts`, `shared/utils/geo.ts`, unit tests.
- **How**, in two steps. First, make the walk cheaper: prefilter hotspots by the line's bounding
  box and per-segment boxes before any `haversine`; the profile shows `haversine` and
  `bboxContains` called per vertex × hotspot. Second, if that is not enough, work the stretches out
  after the card shows (the next frame or idle), as the line itself arrives.
- **Gain**: tap → detail JS drops from ~230 ms (~970 ms at 4×) to under 50 ms. The tab switch and
  Edit route speed up too.
- **Risk**: medium. The pass rules are domain rules and the unit checks hold them. A deferred
  version would show the green stretches a frame later, which the owner may see.
- **Needs a decision**: only the deferred step does.
- **Alternative**: store the stretches with the direction at save time, as the publish does for the
  line file. That means a data change.

### 4. Drawing arrows: rest like the lit routes' arrows, and draw once per zoom frame at most

- **Files**: `studio/drawing/draw-arrows.ts`, `routes/map/direction-arrows.ts`.
- **How**: pass `flowForMs` (the lit routes' 3 s) and `isPaused` to the drawing's `flowChevrons`,
  restarting the flow on each edit. In `direction-arrows.ts`, coalesce `move`-driven redraws to
  one per animation frame.
- **Gain**: idle repaints while drawing go from 12–15 a second to 0. Arrow `setData` during a zoom
  halves or better.
- **Risk**: low.
- **Needs a decision**: yes, in a small way. Today the drawing's arrows flow forever; after this
  they would stop after 3 s, as the lit routes' arrows do. The owner should confirm that.

### 5. Hover while drawing: one query per mouse move, shared

- **Files**: `use-cursor-line.ts`, `use-snap-preview.ts`, `use-ghost-dot.ts`, `use-draw-events.ts`,
  and a small new hook that queries once per frame and hands the result to all three.
- **How**: replace the layer-delegated `mouseenter` / `mouseleave` with one `mousemove` that
  queries the drawing's hit layers once per frame. Batch the hover sources' `setData` per frame.
- **Gain**: 16 → 1–2 queries per move, and 4 → ≤ 2 `setData` calls.
- **Risk**: medium. The hover and cursor rules have many cases; the drawing suites cover them.
- **Visible**: no.

### 6. Stop the whole studio re-rendering on each drawing edit

- **Files**: `app/studio/workshop.tsx`, `studio/drawing/use-drawing.ts`, and the heavy children:
  the save sheets, `PlaygroundCards`, `StudioSearch`, `OtherMaps`, `AccountDialogs`.
- **How**:
  - Give `useDrawing`'s return a stable shape: split what changes per edit from the actions.
  - Pass the children only what they read.
  - Wrap the few heavy children in `React.memo`. `.claude/CLAUDE.md` allows memoising "a memoized
    child" for a stable reference, and the numbers above are the measured reason.
  - Compute `directionsAtHotspots` and the merged directions list once per change, not per render.
- **Gain**: ~93 → under 20 components per point added. It also makes 3 and 4 cheaper.
- **Risk**: medium, because Workshop is wide. Split it into 2–3 PRs, one per child.
- **Visible**: no.

### 7. Load: keep the drawing stack and pickers out of the opening chunk

- **Files**: `features/studio/index.ts` (barrel) and the drawing and start-from components'
  imports in `app/studio`.
- **How**: `React.lazy` the save sheets, the old Para and OSM start tools, and the drawing
  toolbar, then preload them after the map's first idle, as the OSM page already is.
- **Gain**: roughly 30–50 KB of the studio's 91 KB gzip chunk moves off the opening path. At 4×
  that is ~0.3–0.5 s.
- **Risk**: low. The first tap on + could wait for its chunk if the preload hasn't finished.
- **Visible**: no. `supabase-js` (54 KB, 14% used at start) stays: sign-in needs it.

**Tried and dropped (2026-12-03).** Built on branch `perf/studio-lazy-drawing` (not merged). The
toolbar, the route and hotspot save forms and both start pickers became chunks of their own,
fetched ahead 3 s after opening. Measured with this report's method:

| Studio opening                                  | Before  | After   |
| ----------------------------------------------- | ------- | ------- |
| Studio chunk (gzip)                             | 95.1 KB | 78.0 KB |
| JS fetched before the search field shows (gzip) | 734 KB  | 717 KB  |
| Field shows, normal CPU (median of 6)           | 278 ms  | 272 ms  |
| Field shows, 4× (median of 6)                   | 700 ms  | 762 ms  |
| Script time to the field, 4× (CDP, median)      | 326 ms  | 354 ms  |
| Field shows on a ~1.6 Mbit/s link (median of 4) | 3.83 s  | 3.69 s  |

Only 17 KB left the opening, not 30–50: most of the drawing stack is hooks the workshop runs at
open (`useDrawing` and its layers). The gain is download time only. V8 compiles a function when it
first runs, so code that does not run at opening costs bytes, not CPU, and the 4× readings show no
gain within their noise.

What it cost, found by an independent review and the browser suites:

- **Done on a phone could freeze the screen.** `isSaving` makes the map and toolbar inert at once.
  The sheet, with its Cancel, was a chunk away. After a failed fetch, `retryingLazy` waits 10 s
  before every ask, and each remount (every new drawing, each form's `reading` → `read` key) waits
  the full 10 s again.
- **The toolbar's icons could go blank until a reload.** Their CSS
  (`draw-toolbar-icons.css`) moved to the lazy chunk. Vite's preload helper never asks again for a
  stylesheet that failed once.
- **There was no loading look.** The toolbar and the forms have none, so a drawing started before
  the preload showed nothing for a moment. The pickers' fallback frame differs from their own
  loading state.
- **Two browser suites failed.** In studio-osm-start and studio-old-para-start, the check that "the
  picker reads the index once it opens" failed.
- **A build change was needed.** The beside rule had to be kept out of `shared` by name in
  `vite.config.ts`, because two studio chunks now imported it. The public page was unchanged
  either way.

The hub dropped it: correctness first, for 17 KB. If it comes back, it needs these first:

1. A loading look the owner names, for the save sheet and the toolbar.
2. `retryingLazy` asking at once on mount and waiting only between failures.
3. `retryingImport` retrying only `.js` addresses.
4. The icon CSS kept with the opening.
5. A build guard proving the parts stay out of the first chunk.

### 8. Later, only if the owner decides: fewer layers and labels at mid zoom

The panning cost is MapLibre's 131 layers and its label placement. Merging the studio's own
layers, or not placing establishment and landmark labels below some zoom, would cut the 15–25 ms
per frame at 4×. It changes what is shown, so it needs a design decision. Measure on the owner's
laptop first, since this container has no GPU.

Order and parallelism:

- 1, 2, 3 and 4 are independent, and each is in different folders, so up to four sessions can
  take them at once.
- 5 and 6 touch the drawing hooks, so they come after 4.
- 7 comes last, because it moves imports that 6 touches.

Each PR is Opus work, except 4, which is small enough for Sonnet once the owner has confirmed the
arrows may rest.

## Keeping it smooth: automated checks (a later PR)

The idea is a browser suite, `tests/e2e/studio-smooth-test.mjs`, built from this study's scripts.
It would run in the merge queue beside `studio-scale-test`, against the dev server and the existing
stand-ins. It checks **counts** wherever it can, because counts don't flake, and loose **times**
only as ratios inside one run.

| What                                                                                  | How                                              | Threshold                       | Flakiness |
| ------------------------------------------------------------------------------------- | ------------------------------------------------ | ------------------------------- | --------- |
| Repaints and arrow `setData` while idle, with a line drawn and with a route lit, after 4 s | count map `render` events and `setData`      | 0                               | none      |
| `queryRenderedFeatures` per mouse move while drawing                                  | wrap the map's method                            | ≤ 3                             | none      |
| React components rendered per point added, and per route tap                          | DevTools-hook stand-in (as `react.mjs`)          | ≤ 25 / ≤ 30                     | none (dev build, StrictMode doubled consistently) |
| React renders during pan, zoom, hover                                                 | same                                             | 0                               | none      |
| Snap: click → router asked                                                            | stand-in router timestamps                       | < 200 ms                        | low       |
| Place search: longest task from the first letter to results                           | long tasks                                       | < 200 ms (after fix 2)          | low–medium: 2–3× headroom on a runner |
| Route tap: longest task                                                               | long tasks                                       | < 150 ms on a runner (after fix 3) | medium: run 3 times, take the median |
| Heap, DOM nodes, listeners, map layers and sources after 20 scripted cycles vs after 2 | CDP `getHeapUsage` after GC, `Memory.getDOMCounters` | layers, sources, listeners equal; heap < +20% | low |
| Studio opening chunk size                                                             | existing build budget (`npm run health`)         | add a per-chunk line for `studio`: ≤ today | none |

These would not be checked in CI: frame rates and INP in absolute milliseconds. A GitHub runner
draws WebGL in software, as this container does, so those numbers measure the runner. They belong
to a manual run on the owner's laptop. The kept harness can do that with `PARA_BASE` pointed at a
local build.

**A harness worth keeping.** `lib.mjs` (build with `VITE_EXPOSE_MAP=1`, the stand-in database,
basemap through a disk cache) and `instr.mjs` (frames, long animation frames, Event Timing, map-call
counts, React hook, source-mapped profile) would become `scripts/research/studio-speed.mjs`, next to
`phone-speed.mjs`. Then each fix PR can quote before-and-after numbers from the same tool.
