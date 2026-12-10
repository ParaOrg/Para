# Commuter map load: measurements and fix plan

Status: measured, plan ready, no fixes started (the hub hands them out).
Measured 2026-12-04 on `staging` at `d9e9e7c4`, the same build staging serves.

## In plain words

The commuter map is **quick to come back to and slow to meet for the first time**. Where it feels
slow depends on the visit:

1. **The street map is always the last thing to appear, about a second or more after the
   routes.** That holds even on a return visit with nothing to download: on a mid-range Android
   phone the routes show at about 1.6–1.9 s and the streets and place names at about 2.7–3.4 s.
   Two things hold the streets back. The phone has to unpack four large map tiles on one
   background worker. And the place names' letters are only asked for once those tiles are
   unpacked.
2. **A first visit on a slow signal waits for everything in a line.** On "Slow 4G" the page shows
   its gray "Loading map…" at 1.8 s, the routes at 6.2 s and the streets at **10.2 s**. On 3G:
   routes at 18 s, streets at **34 s**. The app's code (460 kB) has to arrive before the map's style is
   even asked for. Then the style, then the tiles, then the letters each wait for the step before.
   Meanwhile the offline worker's own downloads, extra font weights and the install dialog's
   picture share the same weak signal.
3. **A tap during the first few seconds lags about a second.** On a mid-range phone, a route
   tapped while the map is still loading shows its card about 1.0 s later, and about 1.4 s later
   on a cheap phone. Most of that wait is the phone still busy drawing the map. The rest
   (0.3–0.6 s) is the tap's own work.
4. **On a return visit with a weak signal, the routes wait for the network to confirm the map is
   current**, even though the phone already holds a copy. That costs 0.7 s on Slow 4G and 2.1 s on
   3G, and up to 3 s on a signal that barely answers.
5. **On Android, the "install Para" dialog covers the map before the streets have drawn**: at
   0.6 s on a return visit and at 2.3 s on a first visit (Fast 4G). Until it is dismissed, a tap
   on the map does nothing. That is a design question for the owner, not a speed fix.

Several suspects turned out **not** to be problems. Shader compiles, fonts, the published-map
freshness check, GPS, the route line files, the number of tiles and the tiles server itself are
all fine (see "Ruled out"). Para's own tiles are 15–30% smaller than OpenFreeMap's for the same
view.

None of the fixes below changes what anything looks like, except the three marked **needs a
decision**.

## How this was measured

- **The build**: the production build of `staging`, made with `VITE_EXPOSE_MAP=1` and source
  maps (as `scripts/research/phone-speed.mjs` makes its own), its basemap pointed at a local copy
  of Para's tiles server.
- **The servers**: two local HTTP/2 servers. The site is served with `public/_headers`' caching
  (assets immutable, everything else revalidated by ETag). The second is a disk mirror of
  `tiles.para-commute.org`: every style, sprite, glyph and tile is the real file, fetched once,
  sent with the real server's `Cache-Control`. So the bytes are real and every run is the same.
- **The phone link**: all requests (the page's, MapLibre's worker's and the offline worker's)
  share one shaped link. Each request waits one round trip, then all of them share one download
  rate, as DevTools' presets define them:

  | Network     | Round trip | Download     |
  | ----------- | ---------- | ------------ |
  | Unthrottled | 0          | unlimited    |
  | Fast 4G     | 165 ms     | 8.1 Mbit/s   |
  | Slow 4G     | 563 ms     | 1.44 Mbit/s  |
  | 3G          | 2,000 ms   | 0.4 Mbit/s   |

- **The phones**: Playwright's Chromium, as a Pixel 7 ("Android", 412×915, 2.6× pixels) and an
  iPhone 13 (390×844, 3×), touch, with the CPU slowed **4×** (a mid-range phone) or **6×** (a cheap
  one).
- **The visits**, each in a fresh browser profile:
  - **First**: empty cache, no offline worker. The worker installs during the visit, and its
    downloads are counted.
  - **Return**: the same profile reopened, with its cache and offline worker warm and location
    already allowed.
  - **Offline**: the same again, with the network cut. The installed app works offline, and
    the map comes up from its stored copies.
- **The marks**, stamped in the page from the navigation's start: first paint; the app's first
  render; the route index parsed (the app's `data-directions`); the map made; the style in; the
  first frame; the routes drawn (`saved-routes` loaded with features in view); the hotspots
  drawn; the first basemap tiles drawn; the first basemap labels placed; MapLibre's `load` and
  first `idle`; and "page quiet" (no long task and no download for 2 s). Also: long tasks; long
  animation frames with their scripts, source-mapped; Event Timing for taps; WebGL compile and
  link time, and each GL program's first draw; geolocation calls; every request, with when it
  started, its first byte and its end.
- **Taps**: a finger on a route that is alone under it, as soon as the routes are drawn, after
  dismissing the install dialog the way a person would. Then "Turn on my location" with location
  allowed and a fixed position.
- **Runs**: three per case (two for 3G), and each figure is the median.
- **Staging**: also run once against `https://staging-para.para-ph-info.workers.dev`, read-only,
  no sign-in.

**Caveats, read before the numbers:**

- **No GPU here.** WebGL runs in software (SwiftShader), so map frames cost more than on a phone.
  As in the studio report, trust the order and the JavaScript share more than absolute frame
  times.
- **MapLibre's worker cannot be slowed.** Chrome refuses CPU throttling for a dedicated worker
  ("Operation is only supported for pages, not workers"). The tables slow the page 4× or 6× but
  run the worker at this machine's full speed. Profiled on its own, the worker does **0.9–1.0 s
  of work per load at full speed**, unpacking the tiles and the routes. On a phone 4× slower
  that is roughly 3.5–4 s, so **the tables' street-map times are optimistic.** A rough upper
  bound is the full-speed run multiplied by four: routes about 2.8 s and streets about 4.8 s on
  a return visit. Expect a mid-range phone somewhere between the two.
- **The install dialog appears at once here.** Headless Chromium offers installation straight
  away. A real Chrome on Android may wait for some engagement first, so on a real phone the
  dialog may come later than measured.
- **Staging through this container's proxy.** Requests to staging leave through a proxy whose
  own delay varied from 0.1 s to 2 s within the hour. So the staging runs confirm the order of
  events, file sizes and cache behaviour, not Cloudflare's absolute timings (see "Staging").
- **A rendering oddity, not counted.** In these headless screenshots, real staging included, the
  top third of the opening view stays undrawn, though the canvas is full size and nothing covers
  it. It is most likely the software renderer. It is worth one look on a real phone.

The harness is kept as a proposal (see "A harness worth keeping").

## Targets

What a commuter should get, per case. "Streets" means the basemap's first tiles and place names
drawn. "Tap answered" means a route tapped as soon as it shows opens its card within that time
after the tap.

| Case                          | Routes  | Streets | Tap answered | Page quiet |
| ----------------------------- | ------- | ------- | ------------ | ---------- |
| Return, Fast 4G, mid phone    | < 1.5 s | < 2.0 s | < 0.5 s      | < 5 s      |
| Return, any network, offline  | < 1.5 s | < 2.5 s | < 0.5 s      | < 5 s      |
| First, Fast 4G, mid phone     | < 2.5 s | < 3.0 s | < 0.7 s      | < 8 s      |
| First, Slow 4G, mid phone     | < 5.0 s | < 7.0 s | < 0.7 s      | —          |
| First, 3G, cheap phone        | < 15 s  | < 22 s  | < 1.0 s      | —          |

## Measurements

### a. The load, per case

Android, median of 3 runs (2 for 3G). Seconds from the navigation. "Blocked time" is total
blocking time (each long task's time over 50 ms) until the page is quiet. "Downloaded" includes
the offline worker's install.

| Case | First paint | App running | Route index in | Style in | Routes drawn | Hotspots | Streets + labels | Map idle | Page quiet | Blocked time | Longest task | Downloaded |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Unthrottled CPU, first | 0.1 | 0.1 | 0.2 | 0.2 | 1.0 | 1.1 | 1.4 | 2.3 | 5.5 | 2.1 s | 370 ms | 1,427 kB |
| Unthrottled CPU, return | 0.1 | 0.1 | 0.2 | 0.2 | 0.7 | 0.8 | 1.2 | 2.2 | 5.5 | 2.1 s | 347 ms | 0 |
| Fast 4G, 4×, first | 0.7 | 1.2 | 1.2 | 1.7 | **2.8** | 3.3 | **4.2** | 5.3 | 9.8 | 4.1 s | 563 ms | 1,427 kB |
| Fast 4G, 4×, return | 0.2 | 0.4 | 0.7 | 1.0 | **1.9** | 2.3 | **3.4** | 4.3 | 9.3 | 3.8 s | 494 ms | 0 |
| Fast 4G, 4×, offline | 0.1 | 0.3 | 0.4 | 0.7 | 1.6 | 1.8 | 2.8 | 3.9 | 7.3 | 3.4 s | 548 ms | 0 |
| Slow 4G, 4×, first | 1.8 | 4.5 | 4.6 | 5.5 | **6.2** | 6.4 | **10.2** | 11.3 | 27.0 | 4.0 s | 384 ms | 1,427 kB |
| Slow 4G, 4×, return | 0.1 | 0.4 | 1.7 | 0.7 | **2.5** | 2.7 | 3.2 | 3.5 | 8.5 | 4.2 s | 434 ms | 0 |
| Slow 4G, 4×, offline | 0.1 | 0.4 | 0.5 | 0.8 | 1.8 | 2.0 | 2.8 | 3.7 | 9.0 | 3.2 s | 502 ms | 0 |
| Fast 4G, 6×, first | 0.7 | 1.3 | 1.4 | 1.9 | 3.2 | 4.1 | 4.9 | 6.3 | 10.2 | 4.7 s | 595 ms | 1,427 kB |
| Fast 4G, 6×, return | 0.2 | 0.6 | 0.9 | 1.3 | 2.5 | 2.8 | **4.2** | 5.3 | 10.7 | 4.3 s | 577 ms | 0 |
| Fast 4G, 6×, offline | 0.2 | 0.5 | 0.7 | 1.0 | 2.2 | 2.4 | 3.6 | 4.8 | 10.0 | 4.0 s | 543 ms | 0 |
| Slow 4G, 6×, first | 1.8 | 4.6 | 4.8 | 5.7 | 6.9 | 7.2 | 10.4 | 11.6 | 26.9 | 4.8 s | 388 ms | 1,427 kB |
| Slow 4G, 6×, return | 0.2 | 0.7 | 0.9 | 1.3 | 2.7 | 3.0 | 3.7 | 4.8 | 8.3 | 4.0 s | 543 ms | 0 |
| 3G, 6×, first | 4.8 | 14.4 | 15.5 | 17.1 | **18.4** | 18.8 | **34.1** | 35.5 | 45.5 | 5.6 s | 561 ms | 1,427 kB |
| 3G, 6×, return | 0.2 | 0.6 | 3.4 | 1.1 | **4.4** | 4.8 | 3.7 | 4.9 | 10.5 | 5.7 s | 566 ms | 0 |
| 3G, 6×, offline | 0.2 | 0.5 | 0.6 | 1.1 | 2.3 | 2.6 | 4.1 | 5.5 | 9.0 | 4.7 s | 645 ms | 0 |

iPhone 13, the same method. The iPhone opens a little wider (zoom 8.8, not 9.1), on one or two
tiles (101 kB, not 306 kB). It has no install dialog.

| Case | First paint | App running | Route index in | Style in | Routes drawn | Hotspots | Streets + labels | Map idle | Page quiet | Blocked time | Longest task | Downloaded |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Fast 4G, 4×, first | 0.7 | 1.1 | 1.2 | 1.6 | 2.4 | 2.7 | 3.7 | 4.1 | 9.8 | 3.1 s | 403 ms | 1,196 kB |
| Fast 4G, 4×, return | 0.1 | 0.4 | 0.5 | 0.7 | 1.5 | 1.7 | 2.6 | 3.3 | 6.4 | 2.6 s | 367 ms | 0 |
| Fast 4G, 4×, offline | 0.1 | 0.3 | 0.4 | 0.6 | 1.4 | 1.6 | 2.6 | 3.3 | 6.4 | 2.7 s | 395 ms | 0 |
| Slow 4G, 4×, first | 1.8 | 4.5 | 4.6 | 5.4 | 6.3 | 6.5 | 8.9 | 9.6 | 26.4 | 3.6 s | 341 ms | 1,196 kB |
| Slow 4G, 4×, return | 0.1 | 0.4 | 1.6 | 0.7 | 2.4 | 2.7 | 2.7 | 3.2 | 10.7 | 3.2 s | 398 ms | 1 kB |
| Slow 4G, 4×, offline | 0.2 | 0.4 | 0.5 | 0.8 | 1.6 | 1.8 | 2.9 | 3.7 | 6.9 | 3.0 s | 464 ms | 0 |

Against the targets (Android, 4×): Fast 4G return is ✗ for streets (3.4 s against 2.0 s) and ✗
for routes (1.9 s against 1.5 s). Fast 4G first is ✗ for both (2.8 s and 4.2 s). Slow 4G first is
✗ (6.2 s and 10.2 s). 3G first is ✗ (18.4 s and 34.1 s). Offline is ✗ for streets (2.8 s against
2.5 s).

The first paint is the gray "Loading map…" that `index.html` draws itself, before any script.
That is why it is quick everywhere.

### b. What a first visit downloads

Android, Fast 4G, compressed bytes on the wire, to "page quiet":

| What                                      | kB    | Needed for the first screen?                           |
| ----------------------------------------- | ----- | ------------------------------------------------------ |
| App code (JS)                             | 461   | yes                                                    |
| App styles (CSS)                          | 29    | yes                                                    |
| Livvic fonts (regular, medium, bold, black) | 77    | regular yes; black only for the install dialog         |
| Basemap style                             | 3     | yes                                                    |
| Basemap sprite (`ofm@2x`, JSON + PNG)     | 119   | partly: few icons at zoom 9                            |
| Basemap glyphs (4 ranges)                 | 158   | yes (place names; one range is only for "→")           |
| Basemap tiles (4 at zoom 9)               | 306   | yes                                                    |
| Route index (`index.v6.json`)             | 60    | yes                                                    |
| Terminals and map landmarks               | 20    | not at zoom 9                                          |
| Pictures (route icons, install picture)   | 63    | the install picture (48) only with the dialog          |
| Offline worker and its precache           | 128   | no                                                     |
| **Total**                                 | **1,427** | 1,150 of it arrives before the routes are drawn    |

No line file is fetched at load (they come with a tap). The precache would cost about 750 kB
more if the browser's cache did not already hold the app's code. It does, because the worker
installs after the page has loaded it.

### c. Where a first visit's time goes (the waterfall)

Android, Slow 4G, 4×, run 1. Times are request start → end.

```
0.0 ─ page ───────────── 0.6
0.6 ─ CSS, font, 14 JS files and the route index, all sharing the link ─────────── 4.3
                         (the index is asked for at 0.7 by index.html, but arrives with the JS)
4.5   app running
4.6 ─ style ── 5.2          (asked only once the app runs)
5.4 ─ sprite PNG 119 kB ───────── 7.9
5.8 ─ 4 tiles, 313 kB ─────────────────── 9.5
5.2 ─ offline worker, workbox ── 6.3;  livvic bold/medium/black, install picture 48 kB,
      terminals, landmarks, establishments chunk: all between 5.2 and 9.1, sharing the link
7.7 ─ 4 glyph ranges, 162 kB ─── 10.0    (asked only once the first tile was unpacked)
10.1  streets and labels drawn
```

Three things wait in line that need not: **style after the app's code, glyphs after the tiles,
and the extra downloads alongside the tiles**. The routes need the app, the index and the style,
and come at 6.2 s.

On 3G the same chain gives the app at 14.4 s (460 kB at 0.4 Mbit/s) and then about 20 s of round
trips and shared bytes before the streets (34.1 s).

### d. Return visits: the main thread and the worker

Nothing is downloaded on a return visit. The offline worker answers everything from its stores,
and only the route index, terminals and landmarks are revalidated with a 304 each. Yet streets
take 2.7–3.4 s at 4×. Example timeline, iPhone, Fast 4G, return:

```
0.15  main module runs (110 ms task)
0.39  app's first render
0.51  route index parsed
0.55  ── 188 ms task: index JSON read (102) + map frame
0.64  map made; 0.72 style in
0.79  ── 335 ms task: React commit adding the route and hotspot layers (230) + map frame
1.10  first map frame
1.51  routes drawn
1.86  ── 173 ms task: establishments' layers added (124)
2.62  streets + labels drawn   ← 1.1 s after the routes, the page mostly idle in between
3.34  map idle
```

From 1.5 s to 2.6 s the page is mostly idle: the streets wait on **MapLibre's one worker**.
MapLibre runs one worker on Android (three on Safari). It unpacks the four zoom-9 tiles (about
150 KB each once unzipped: roads, land use, places), lays out their labels, and cuts the routes'
GeoJSON into tiles. Profiled on its own, the worker is busy **0.9–1.0 s per load at full speed**
(`loadGeometry`, `readSVarint`, line and fill buckets). It only asks for the glyphs once a tile
is unpacked.

The page's own JavaScript over a return-visit load at 4×, from long animation frames
(milliseconds per load, source-mapped):

| Work                                                                                   | 4×, Slow 4G | 6×, Fast 4G | Max single task at 6× |
| -------------------------------------------------------------------------------------- | ----------- | ----------- | --------------------- |
| MapLibre drawing frames                                                                | 700         | 1,078       | 267                   |
| React renders and commits (the layers are added in effects)                            | 174         | 618         | **646**               |
| Main module evaluation                                                                 | 165         | 185         | 208                   |
| Route index read from the stored copy (`map-file-store.ts`, `openingDirections`)        | 145         | 160         | 181                   |
| Install dialog render (`onbeforeinstallprompt`)                                        | 138         | 61          | 78                    |
| Establishments' layers added at zoom 9 (`establishment-loader.ts`)                     | 134         | 239         | 294                   |
| Route index read again from the network's answer (index.html's request)                | 102         | 90          | 139                   |

Source-mapped CPU profile, return visit, 4×, our own code (inclusive): establishments 165 ms,
hotspot layers 112 ms (of which `addSavedHotspots` 72 ms), `parseIndex` 68 ms (+40 `readable`),
install prompt 66 ms, route layers 43 ms, and the idle warm-up 108 ms (after the map is idle, so
it does not compete).

**On a return visit the route index is read and validated twice.** As the map is made,
`openingDirections` reads the stored copy for the opening framing (`storedCopy`, a full parse).
The network's answer (a 304, served by the worker as the same body) is then parsed again. That is
about 250 ms of main thread at 4× and 250–320 ms at 6×.

### e. Return visits on a weak signal

| Return visit (Android) | Route index in | Routes drawn | Offline, routes drawn | Lost |
| ---------------------- | -------------- | ------------ | --------------------- | ---- |
| Fast 4G, 4×            | 0.7            | 1.9          | 1.6                   | 0.3  |
| Slow 4G, 4×            | 1.7            | 2.5          | 1.8                   | 0.7  |
| 3G, 6×                 | 3.4            | 4.4          | 2.3                   | 2.1  |

The offline worker's map-file rule is NetworkFirst with a 3 s timeout
(`scripts/node/offline-worker-caches.ts`). A copy is on the phone, but the routes wait for the
network's 304, up to 3 s on a signal that barely answers. On 3G the streets (3.7 s) come
*before* the routes (4.4 s).

### f. Taps during the load

Event Timing, "tap → card" from the touch to the card in the page:

| Case                         | Tapped at | Card at | Tap → card | Waiting for the page | The tap's own work |
| ---------------------------- | --------- | ------- | ---------- | -------------------- | ------------------ |
| Android, Fast 4G, 4×, first  | 4.4       | 5.5     | **1.1 s**  | 785 ms               | 318 ms             |
| Android, Fast 4G, 4×, return | 3.5       | 4.5     | **1.0 s**  | 573 ms               | 359 ms             |
| Android, Slow 4G, 6×, first  | 8.2       | 9.0     | 0.7 s      | 246 ms               | 529 ms             |
| Android, Slow 4G, 6×, return | 6.9       | 7.8     | **1.4 s**  | 852 ms               | 597 ms             |

The harness tapped as soon as it could, but Playwright itself waits for a free moment on the
page, so the taps landed 1.5–4 s after the routes showed. That is itself a sign of how busy the
page is. A commuter tapping earlier meets the same wait.

The tap's own work (0.3–0.6 s) is the route card's opening. It is the same family as the
studio's route tap (`.scratch/studio-smoothness/report.md`, fix 3), and is out of this report's
scope beyond saying it adds to the load's lag.

**Location:** the map never asks for location at load. "Turn on my location", with location
already allowed, asks within 70–80 ms, gets the (simulated) fix within 80–95 ms, and the camera
arrives 1.0 s later, which is the fly animation. On a first visit, the browser's permission prompt
and the real GPS fix are outside the app's control.

### g. Staging (real servers, through this container's proxy)

Android profile, 4×, two runs per network. Staging serves the same files as the local build
(same hashes). The site's files answered within about 0.1 s once connected, the route index in
0.1 s, and tiles came from Cloudflare's edge cache (`cf-cache-status: HIT`), with 4 tiles at
zoom 9 as locally. On a first visit with no throttling, "Loading map…" left at 3.8 s, and on Fast
4G at 3.1–4.0 s. On return visits the index's revalidation took 0.4–0.7 s through the proxy, and
"Loading map…" left at 2.7–3.2 s. One cold first run took 12 s for the app's files, a proxy or
cold-edge effect that did not repeat. The tiles host's style for Positron is edge-cached. The
Bright and Fiord styles came back without a `cf-cache-status`, so they may not be cached at the
edge (not the default basemap, so not on the first screen).

## The problems, ranked by how much a commuter would feel them

1. **Streets last, on every visit (return visits are most visits).** Evidence: (a), (d). Return,
   4×: routes 1.6–1.9 s, streets 2.7–3.4 s. At 6×: streets 3.6–4.2 s. With the worker slowed as
   a phone's would be, likely a second more. Cause: the zoom-9 opening needs four dense tiles. One
   MapLibre worker unpacks them alongside the routes' GeoJSON, and the glyphs are asked for only
   after a tile is unpacked. Meanwhile the main thread spends 0.8–1.0 s at 4× on work the first
   screen doesn't need: the index read twice, the establishments' layers at zoom 9, and the
   install dialog.
2. **First visit on a slow signal: one long queue.** Evidence: (a), (b), (c). Slow 4G: routes
   6.2 s, streets 10.2 s. 3G: 18.4 s and 34.1 s. Cause: the style is asked for only once the app's
   460 kB of code has run, and the glyphs only once the tiles are unpacked. The offline worker's
   install (128 kB), three extra font weights (58 kB), the install picture (48 kB), terminals and
   landmarks (20 kB) and the establishments chunk (13 kB) share the link with the tiles.
3. **Taps lag about a second while the map loads.** Evidence: (f). 0.6–0.85 s waiting for the
   page, plus 0.3–0.6 s for the tap itself. Cause: long tasks during the load (longest 0.4–0.65 s,
   blocked time 3–5 s), above all the React commit that adds the route and hotspot layers (up to
   646 ms in one task at 6×), MapLibre's frames, and the work listed in (d).
4. **Return visits on a weak signal wait for the network.** Evidence: (e). +0.7 s on Slow 4G,
   +2.1 s on 3G, up to +3 s by design (the timeout). Cause: the map file's NetworkFirst rule.
5. **The install dialog covers the map before it is ready** (Android). Evidence: (a): "install
   dialog shown" at 0.6–1.1 s on a return visit and 2.3–6.6 s on a first visit, always before the
   streets. Taps on the map do nothing until it is dismissed. Its render costs 60–140 ms of main
   thread mid-load, and on a first visit it pulls in a 48 kB picture and the Black font. A design
   question.

## Ruled out

- **Shader compiles.** 16 GL programs per load, about 0.1 s in compile and link calls in total,
  and no program's first draw over 20 ms. The idle warm-up (`warm-programs.ts`) runs after the
  map's first idle (23–45 ms), so it never competes with the first draw.
- **The published-map freshness check.** There is no network check at load. The map's age is
  worked out from the index already loaded. The offline worker's update check is the browser's
  own and blocks nothing.
- **Fonts blocking text.** Livvic Regular is preloaded and every face is `font-display: swap`. The
  first paint (0.1–0.2 s on a return visit) never waits for a font.
- **GPS waiting.** Location is never asked for at load (see f).
- **The route index or line files being large, or fetched one by one.** One 60 kB index, asked for
  by `index.html` as it is read, and no line file until a tap. Its only cost is being parsed twice
  on a return visit (d).
- **Too many tile requests.** 4 at the opening on Android, 1–2 on iPhone. No tile is fetched and
  thrown away (the opening framing waits for the routes, as designed).
- **The tiles server.** For the same four zoom-9 tiles Para's server sends 85, 48, 66 and 113 kB,
  against OpenFreeMap's 108, 68, 90 and 135 kB. Glyph ranges are within 2% of OpenFreeMap's. The
  tiles are edge-cached.
- **More MapLibre workers.** Tried: a build with `setWorkerCount(2)`. No gain at full speed
  (return routes 0.7 → 0.8 s, streets 1.2 → 1.7 s) nor at 4× (first-visit streets 4.2 → 4.3 s,
  return 3.4 → 3.7 s). The second worker has to start and load MapLibre's code too.
- **Service-worker update blocking first render.** The worker never delays the page. On a first
  visit it registers after the app runs, and on a return visit it serves everything from its
  stores.

## Fix plan: small PRs, in order

Each is in the commuter area. None raises a budget. Note that **the shared chunks are at 415.7 of
416 kB** (`check-build.mjs`), so a fix that adds code to them must remove as much. Fixes 1 and 2
put their code in `index.html`'s inline early script instead, which no budget counts. Its
content-policy hash changes with it, and the build guard prints the new one.

### 1. Ask for the basemap's style as the page is read

- **What**: `index.html`'s early script, which already asks for the route index, also asks for
  the default design's style (the stored basemap choice, read from the same `localStorage` key
  `basemap.ts` reads). `initialStyle` takes that answer instead of fetching again, as
  `fetch-index.ts` takes the index's.
- **Files**: the early-request plugin (`map-file-early.ts`), `features/routes/map/basemap.ts`
  (`initialStyle`), the early-request guard in `scripts/checks/check-build.mjs` and the content
  policy's hash.
- **Gain**: one round trip before the map is made and the tiles are asked for, on a first visit:
  about 0.2 s on Fast 4G, 0.6–0.8 s on Slow 4G and about 2 s on 3G, for both routes and streets.
  The style is 3 kB, so the code's own download is not delayed. Nothing changes on a return
  visit (the worker answers it).
- **Risk**: low. If the early answer fails or isn't a style, the app fetches again, as today.
- **Visible**: no.

### 2. Ask for the place names' letters with the tiles, not after them

- **What**: once the style is in, ask for glyph range `0-255` of each font the style's labels use
  at the opening zoom, beside the tiles. MapLibre's own request then finds them in the browser's
  cache. The range for "→" (`8448-8703`, 26 kB) is better left to MapLibre, since it is needed
  only by route labels.
- **Files**: the early script (after fix 1), or `basemap.ts` if it fits in the bytes freed by fix 4.
- **Gain**: on a first visit the glyphs stop waiting for a tile to be unpacked: about 0.2 s on
  Fast 4G, 0.5–1.0 s on Slow 4G and 2–4 s on 3G for the streets.
- **Risk**: low to medium. The PR must show that MapLibre's worker request is served from the
  page's fetch (same URL, same mode, `crossorigin`). Otherwise it is a double download, which
  this harness would show at once.
- **Visible**: no.

### 3. Keep a first visit's link for the first screen

- **What**: on a first visit (no controller yet), register the offline worker after the map's
  first `idle` rather than as the page starts. Its precache and `warmCaches` then run after the
  streets. Ask for terminals and map landmarks, and the establishments chunk, only once the map
  first nears their zooms. Today all three are fetched at zoom 9.
- **Files**: `app/public-map/main.tsx`, `features/published-map/pwa.ts`,
  `features/routes/map/establishment-loader.ts`, `use-terminal-dots.ts` and the landmarks hook.
- **Gain**: Slow 4G first visit, about 160 kB off the link while the tiles load: streets about
  0.7–0.9 s sooner. 3G: about 3 s sooner. Also takes the establishments' 134–294 ms main-thread
  task out of every load (fix 5).
- **Risk**: low. A commuter who leaves within the first seconds of a first visit gets no offline
  copy until the next visit, where today they'd get a partial one. `pwa-test` covers the install.
- **Visible**: no. The establishments, terminals and landmarks don't show at the opening zoom.

### 4. Read the route index once on a return visit

- **What**: when the network's answer is the same file as the stored copy (same ETag, or the
  same text), reuse the stored copy's parse instead of parsing and validating it again.
- **Files**: `features/routes/published/fetch-index.ts`,
  `features/routes/map/map-file-store.ts`.
- **Gain**: about 250 ms of main thread at 4× (250–320 ms at 6×) on every return visit with a
  signal, during the routes' drawing. Routes about 0.1–0.2 s sooner, and taps less delayed.
- **Risk**: low. The unit checks for `fetch-index` cover the shapes.
- **Visible**: no.

### 5. Take the first screen's other main-thread work out of the load

- **What**:
  - (a) build the establishments' layers when the map first nears their lowest zoom, not at
    the zoom-9 opening (folds into fix 3);
  - (b) split the React commit that adds the route and hotspot layers (`use-saved-routes-layers`,
    `use-saved-hotspots-layers`, `addSavedHotspots`) so the hotspots' layers are added in a later
    task, after the routes are drawn;
  - (c) measure the main module's evaluation (165–308 ms) and see what runs at import time.
- **Files**: `features/routes/map/` hooks named above.
- **Gain**: blocked time −0.3 to −0.6 s at 4× and longest task under 300 ms. A tap during the
  load waits about half as long.
- **Risk**: medium for (b): the layer order is guarded by `layer-order.ts` and the suites.
- **Visible**: no. The hotspots may appear a frame later than the routes, as they already do
  (a).

### 6. Later: the route tap's own work

The card's opening costs 0.3–0.6 s after the tap (f). This is the same code family as the
studio's fix 3 (the pass-stretch walk out of the tap's render). Take that fix first, then
re-measure the commuter tap with this harness.

### Needs a decision (visible changes, for the owner)

- **D1. When the install dialog appears.** Today, on Android, it appears as soon as the route
  index is in (0.6 s on a return visit), over a map without streets. Each visit until installed,
  it blocks taps on the map until dismissed. Options: after the map is idle and quiet for a few
  seconds; after the first card is closed; or from the second visit only. The dialog's picture
  and Black font then also leave the first screen's link (about 70 kB on a first visit).
- **D2. Show the stored map at once on a return visit.** Draw the routes from the phone's copy
  straight away, and update them if the network has a newer map a moment later. Gains: Slow 4G
  +0.7 s, 3G +2.1 s, a weak signal up to +3 s (e). What changes: right after a publish, a
  commuter could see the previous map for a few seconds before it updates in place. The app
  already reads the stored copy for its opening framing (`openingDirections`), so the change is
  small in code. It is a product call about freshness.
- **D3. The opening's tiles.** The four zoom-9 tiles (306 kB, about 1 s of worker time at full
  speed) dominate both first-visit bytes and return-visit streets. Opening framed a little tighter
  (two tiles), or with a lighter low-zoom basemap layer set (fewer road classes and land use at
  zoom 9, a tiles-build change), would halve that. Both change what the commuter sees first.

### Order and parallelism

- 1 and 2 go in that order, by one session (the same early script). 3 and 4 are independent of
  them and of each other. So up to three sessions can work at once: {1, 2}, {3}, {4}.
- 5 comes after 3 (5a is in 3) and after 4 (same hooks' timing).
- D1, D2 and D3 wait for the owner. D1 is cheap once decided.
- Each is Opus work (offline worker, early script, map hooks). 4 is small enough for Sonnet
  with this brief.

Expected result after 1–5, Android at 4×: Fast 4G return routes about 1.6 s and streets about
2.8 s (still ✗ against 2.0 s without D2 and D3). Slow 4G first: streets about 8 s. 3G first:
streets about 26 s. Tap lag about 0.4 s. Getting streets under 2 s on a return visit needs D3.

## Keeping load fast: automated checks (a later PR)

The idea is a browser suite, `tests/e2e/commuter-load-test.mjs`, built from this study's harness.
It runs in the merge queue beside `phone-test`, against a production build and the local tiles
mirror, so it reaches no outside service. It checks **counts and order** wherever it can, because
they don't flake. It checks **times** only on the shaped link, at 1× CPU, with wide margins.

| What                                                                   | How                                   | Threshold                                     | Flakiness |
| ---------------------------------------------------------------------- | ------------------------------------- | --------------------------------------------- | --------- |
| Requests in a line between "app running" and "streets drawn"           | the waterfall: waves of requests each waiting on the one before | ≤ 2 after fixes 1–2 (today 3: style → tiles → glyphs) | none |
| Style asked for before the app's code has finished                     | request start times                   | yes, after fix 1                              | none      |
| Glyphs asked for before the last opening tile is in                    | request start times                   | yes, after fix 2                              | none      |
| Offline worker or precache requests before the map's first idle, first visit | request referers                | 0, after fix 3                                | none      |
| Route index parsed per load                                            | count `parseIndex` calls (exposed build) | 1, after fix 4                             | none      |
| Opening tiles; line files at opening                                   | request count                         | ≤ 4; 0                                        | none      |
| Bytes before the streets are drawn, first visit                        | server log                            | ≤ 1,200 kB after fix 3 (today 1,150 before the routes, 1,310–1,355 before the streets); lower after D1 | none |
| Long tasks over 300 ms, return visit, 4×                               | long tasks                            | 0–1 after fix 5 (today 2–4)                   | low       |
| Streets drawn, first visit, Slow 4G link, 1× CPU                       | marks                                 | < today's run on the runner + 30%, first set from five runner runs | low–medium |
| Shared chunks and fonts                                                | existing `check-build.mjs` budgets    | unchanged                                     | none      |

Not checked in CI: absolute frame times, blocked time at 4× or 6× and INP in milliseconds. A
GitHub runner draws WebGL in software, as this container does, and cannot slow MapLibre's worker.
Those numbers belong to a manual run, on the owner's phone through Chrome's remote DevTools, or
with this harness and `PARA_BASE` pointed at a local build.

A nightly, non-gating run against staging, the first-visit and return marks at Fast 4G, appended
to a JSON log, would catch tiles-host or CDN regressions that the local mirror cannot see.

## A harness worth keeping

Throwaway scripts, kept outside the repo:

- `servers.mjs`: HTTP/2 site and tiles mirror, the shared phone link, the request log.
- `instr.js`: the page's marks, long tasks and frames, Event Timing, GL timing, geolocation.
- `run.mjs`: device × network × CPU, first / return / offline visits, taps, CPU profile, staging
  mode.
- `wprof.mjs`: MapLibre's worker profiled over raw CDP.
- `analyze.mjs`, `table.mjs`, `tl.mjs`, `where.mjs`: tables, timelines, source-mapped profiles and
  long-frame scripts.

These would become `scripts/research/commuter-load.mjs`, next to `phone-speed.mjs`, which covers
some of the same ground on OpenFreeMap with one link per host. Then each fix PR can quote
before-and-after numbers from the same tool.

Two lessons for whoever builds it:

- Trust the certificate by SPKI (`--ignore-certificate-errors-spki-list`), never with
  `--ignore-certificate-errors`. With the latter, Chrome keeps nothing in its HTTP cache, so every
  repeat download is counted twice. That first made the precache look like 750 kB.
- MapLibre's worker cannot be CPU-throttled in Chrome. Profile it separately and report its time,
  or every "streets" figure is optimistic.
