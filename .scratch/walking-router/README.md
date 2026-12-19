# Plan: our own walking router

Status: approved by the owner on 2026-12-19, with the answers in "The owner's answers" below. PR 1, the spike ([#1585](https://github.com/ParaOrg/Para/pull/1585), [its results](spike/README.md) on its branch), chose `basic`; nothing is deployed.

## Why

A commuter taps a route in Routes near, and the "from you" view draws the walk to where they board. Today the phone works the walk out from the basemap's own tiles (`src/features/routes/geo/street-walk.ts`, `src/features/routes/map/walk-ways-around.ts`, branch `claude/route-from-you`, [the spike](../street-walk-spike/README.md)). When that fails, the walk is a lighter straight dotted line.

The owner tried it. It fails in parks, deep inside blocks, and on small streets and paths. Example: a straight line through Ninoy Aquino Parks & Wildlife Center, by Quezon Avenue and Elliptical Road.

The tiles are the cause, not the search:

- The tiles keep only what a map draws. At zoom 14 they drop corner points, so streets that meet often share no point, and some paths go.
- The phone reads only 200 m round the two ends, and gives up past 150 m from any street.
- OpenStreetMap itself has the park's paths. A check of OpenStreetMap's own API on 2026-12-19, for a box of about 750 m round the park, found 34 footways, 6 paths, 3 sets of steps and about 140 service roads. Many of those service roads are `access=private` or `access=destination`, which matters (Rules, below).

A router reads the whole of OpenStreetMap, with every junction joined, so it can use all of that.

The owner's decisions so far:

- It runs on our own server, not an outside service such as Google or Mapbox.
- The Cloudflare account is on Workers Paid ($5 a month), so Cloudflare Containers can be used.
- A walk never uses a trunk road, and crosses a trunk or primary road by a footbridge first (section 6).
- The commuter's location goes only to our own service.

## 1. Which router

Three open-source routers fit. All three read OpenStreetMap, walk footways, paths, steps and footbridges, and keep bridges apart from what runs under them (by `bridge` and `layer`). Only OSRM can walk across an open square (a plaza mapped as an area): its foot profile has an experimental switch for it (`foot_area.lua`, off by default). The other two follow the square's mapped paths or its edge. The spike measures what the switch costs.

| | OSRM, foot profile | Valhalla, pedestrian costing | GraphHopper, foot |
| --- | --- | --- | --- |
| Licence | BSD-2-Clause | MIT | Apache-2.0 |
| Kept up | Monthly releases (v26.11.0, 2026-11-01) | Active (3.9.3, 2026-11-17) | Active (11.1, 2026-09-29) |
| Trunk roads, as it comes | **Not walked.** The stock `foot.lua` has no speed for `trunk` or `motorway`, so they are left out, unless a way says `foot=yes` | **Walked.** Its `graph.lua` gives `trunk` `pedestrian_forward = true` | **Walked.** Its foot parser adds `trunk` to the allowed roads |
| Making "never trunk" hold | A few lines in our own copy of `foot.lua`: keep `trunk` and `trunk_link` only as a class every walk excludes (`exclude=trunk`), whatever their `foot` tag says | A custom `graph.lua` at build time. No request option does it (`search_filter` only limits snapping) | A custom model: `road_class == TRUNK` → priority 0. Clean, and can even be sent per request |
| Memory at run time | Everything in memory (or memory-mapped). The most of the three | Low: it memory-maps its tiles and reads them as asked | The most in practice: a Java heap |
| Start time | Seconds: it loads its files, or maps them | About a second | Slowest: Java, then the graph |
| Preparing the data | `osrm-extract`, `osrm-partition`, `osrm-customize` | `valhalla_build_tiles` | `import` |
| Extras for later | `table` (walking distance to many places at once, for Routes near by real walk) | Isochrones, matrices | Isochrones |

**Recommendation: OSRM with the foot profile, our own copy of it.**

- It is the only one where "never trunk" is already the default. Our copy makes the rule strict, and adds the owner's crossing rules (section 6).
- The rules live in one short file we keep in the repo (`router/para-foot.lua`), which a test can read.
- Its HTTP interface is one GET (`/route/v1/foot/{start};{end}`). The studio already uses OSRM's public demo for snapping, so the team knows it.
- Walks are short (under about 2 km), so speed is not a problem for any of the three. OSRM is fastest, and its `table` service gives a later "Routes near, by real walk".
- What it costs us: it holds the whole graph in memory. Our area is small (below), so that is about a gigabyte at most.

Valhalla is the runner-up: lighter in memory, but walks trunk roads unless we change its build-time Lua, which is harder to read and test. GraphHopper is the nicest to configure, but Java makes it the heaviest and slowest to start, which matters on a container that sleeps.

### Coverage

**The same box as the tiles:** the box the public map can be panned across (`METRO_MANILA` in `map-view.tsx`, 120.6–121.5 E, 13.6–15.05 N), read by `scripts/tiles/area.mjs`. It already reaches into Bulacan, Pampanga, Bataan, Rizal, Cavite, Laguna and Batangas, so it is Mega Manila. A walk can only start where the map can show it. All of Luzon would add data and memory for walks nobody can open.

### How big the graph is, from published figures (estimates)

- Para's own count: Metro Manila's walkable network is about 164,000 ways and 550,000 nodes, 13 MB as PBF (`.scratch/footbridges/issues/05-walk-routing-research.md`).
- The whole box, cut from the Philippines extract (589 MB at Geofabrik today), is about 300 MB with everything in it, buildings included (`.scratch/extract-mirror/plan.md`).
- OSRM's published planet figures (November 2021, 61 GiB of PBF): the foot profile's extract step peaks at 476 GiB of memory; the car profile runs in about 123 GiB. Scaled down to 300 MB, that is about 2.5 GiB to prepare and about 0.7 GiB to run, at most. Buildings are much of our extract and never enter the graph, so the real figures should be lower.
- So: preparing fits a GitHub runner easily (16 GB of memory for a public repository; 8 GB if the repo ever goes private). Running fits a 1 GiB `basic` container only if it stays under about 700 MiB, so the spike (PR 1) measures it and picks between `basic` and `standard-1`.

## 2. Running it on Cloudflare Containers

### Shape

- **A Worker of its own, `para-walk`** (`workers/walk/`), holding the container. It has to be its own Worker: Cloudflare gives no preview addresses to a Worker with containers, and the site Worker `para` needs its previews.
- **The site Worker answers `/api/walk`** and passes the request on through a service binding (`WALK`). The phone asks its own site, so the content policies need no new host, there is no CORS, and the coming commuter app (ADR 0008) asks the same address. Staging and every Preview reach production's `para-walk`: a walk writes nothing, so that is safe.
- **The container** runs `osrm-routed` from OSRM's own image, pinned by digest, with the prepared files inside the image. It has no internet access (`enableInternet: false`, the default).
- **The Durable Object scheduling policy**, as Cloudflare now recommends (the older `default` policy is deprecated). A fixed pool of named instances (`walk-0`, `walk-1`), one picked per request, as in Cloudflare's "Stateless instances" example. `max_instances` caps how many can ever run, which also caps the bill.

### Size and sleep

- **Instance:** `basic` (1/4 vCPU, 1 GiB, 4 GB disk). The spike measured `osrm-routed` at 342 MiB of its own memory with our graph, plus page cache the system can take back. `standard-1` (1/2 vCPU, 4 GiB, 8 GB disk) stays the fallback if the graph grows.
- **Cold start:** Cloudflare says a cold start is "often in the 1–3 second range", more for a bigger image. Ours carries about 1 GB of data, so expect a few seconds, up to about 10. The commuter never waits on it: the phone shows its own walk first (section 4).
- **Before launch:** sleep after 30 minutes with no walk. It costs about nothing, and a tester's first walk may come from the phone.
- **From launch:** an inactivity timeout of 6 hours, the most Cloudflare allows. Walks keep it awake all day. At worst the first walk after a quiet night comes from the phone. No keep-warm pings.
- **At 100×:** a second instance, for headroom and a spare.

### What it costs (Cloudflare's published rates, read 2026-12-19)

Workers Paid includes, each month: 25 GiB-hours of container memory, 375 vCPU-minutes of CPU, 200 GB-hours of disk, 10 million Worker requests, and 1 million Durable Object requests. Past that: $0.0000025 a GiB-second, $0.00002 a vCPU-second (counted only while busy), $0.00000007 a GB-second of disk, $0.15 a million Durable Object requests. Memory and disk are billed while the instance runs, busy or not; CPU only while busy.

So the cost is the hours an instance is awake, not the walks. A walk takes about 0.02 vCPU-seconds (an estimate: OSRM answers a short walk in milliseconds). Even 30,000 walks a day stay inside the included CPU, Worker and Durable Object requests.

| | Today (before launch: a few hundred walks a day at most, owner to confirm; awake ~4 h a day) | 10× (launch: always awake) | 100× (two instances, always awake) |
| --- | --- | --- | --- |
| On `basic` | about $1 | about $7 | about $14 |
| On `standard-1` | about $4 | about $27 | about $27 with one (its CPU is enough), $54 with two |

These are on top of the $5 a month already paid. The worst case, an attack that keeps two `basic` instances' CPU full all month, is about $40; `max_instances` and the rate limit keep it there.

Workings (30-day month, 2,592,000 s): one `basic` always awake is 1 GiB × 2,592,000 s − 90,000 GiB-s included = 2,502,000 × $0.0000025 = $6.26 for memory, plus (4 GB × 2,592,000 − 720,000) × $0.00000007 = $0.68 for disk. One `standard-1` is $25.70 + $1.40.

### Abuse and rate limits

In the site Worker, before anything reaches the container:

1. **Method and type:** a POST of JSON, or 405 / 415. The ends go in the body, never the address, so no coordinate ever sits in a URL or a request log.
2. **Rate limit:** a `WALK_LIMIT` binding, 30 walks a minute from one sender, or 429 `too_many`. Keyed as `/api/report` is: the sender's address is handed to Cloudflare's limiter, in memory, and never stored or logged.
3. **Size:** a body over 1 KB is 413.
4. **Shape** (Zod, the same schema the page uses), or 400.
5. **Where:** both ends inside the panning box, and no more than 2 km apart in a straight line, or 422 `out_of_area` / `too_far`. That keeps the router to what Para needs, and makes it useless as a free router for others.
6. **Time:** the Worker gives the container 4 seconds, then answers 503 `unavailable`.

No Turnstile: it would slow every walk, and the rest already bounds the cost.

## 3. The data

1. **The extract:** Para's own weekly copy of Geofabrik's Philippines extract at `osm.para-commute.org`, with Geofabrik and openstreetmap.fr behind it (`scripts/osm-mirror/fetch-extract.sh`). The tiles build reads the same copy.
2. **The cut:** `osmium extract -b` to the panning box (`scripts/tiles/area.mjs`), as the landmarks build does. Then `osmium tags-filter` keeps what a walk can use (ways with `highway`, `railway=platform`, `public_transport=platform`, and the nodes with `barrier`), to make the next steps quicker.
3. **The graph:** `osrm-extract -p router/para-foot.lua`, `osrm-partition`, `osrm-customize` (MLD), in OSRM's pinned image, in Docker on the runner.
4. **The check:** the walk suite (section 8) runs against the new graph before anything is deployed.
5. **The image:** OSRM's pinned image plus the prepared files. `wrangler deploy` builds it on the runner and pushes it to Cloudflare's registry, and rolls the instances over to it.

**In the image, not in R2.** The files are about a gigabyte, so they fit an image. A new month is a new image, rolled out whole, and an old image is a rollback. Reading them from R2 at each start would add seconds to every cold start, and a container's reads from R2 are billed as egress. The account holds 50 GB of images; the workflow deletes all but the last two.

**How often:** monthly, right after the tiles build (the 3rd, 18:00 UTC), from the same week's copy, so a walk follows the streets the map draws. Plus "Run workflow" by hand.

**Time and memory:** the spike measures them. From the figures above, under about 20 minutes and under 4 GB of memory, well inside a free runner.

**Credit (ODbL):** checked. The map's corner already shows "© OpenStreetMap contributors" with its link (`src/features/routes/map/map-attribution.ts`), and every walk is drawn on that map. The router's graph is a derivative database; the public repo holds exactly how it is made (the workflow, the cut and `para-foot.lua`), which is what the ODbL asks of a derivative used in public. The API's answer also carries `attribution: "© OpenStreetMap contributors, ODbL"`, for the commuter app and anyone else who reads it.

## 4. The app

### The request

```json
POST /api/walk
{ "from": [121.04352, 14.65181], "to": [121.04190, 14.65523] }
```

- `from` is where the walk starts (the commuter's place, or the middle in sight), **rounded to a grid of about 20 m** (0.0002°) before it leaves the phone.
- `to` is the place to board: a point of the published map, sent to about 1 m. On a trunk road it is the right-kerb point (section 6).
- The answer is the walk along the ways, from where `from` meets them to where `to` meets them, plus its metres and how far each end is from its way:

```json
{ "walk": { "line": [[121.0435, 14.6518], "…"], "metres": 640, "fromStepMetres": 12, "toStepMetres": 4 }, "attribution": "…" }
```

or `{ "walk": null, "because": "no-path" }`. The phone draws the first step from the commuter's real place to the walk's first point, and the last from its end to the place to board. So the server never needs the real place.

### Order of things

1. The trip opens. The phone draws the straight line, as today, and sends the request at once.
2. When the map settles, the phone works out its own walk along the tiles (today's code) and draws it, unless the router's walk is already there.
3. The router's walk arrives and replaces whatever is drawn, once, unless it breaks the spike's detour rule (more than three straight lines plus 100 m), which is more likely a gap in the map.
4. No answer in 5 seconds, an error, or offline: the phone's own walk stays, or the straight line where it has none. A late answer is dropped.

### Weight

The public page's shared code has about 0.6 kB of room. Everything new goes into the street walk's own lazy chunk (`street-walk-around.ts`, loaded with `retryingImport`): the request, its Zod schema, the rounding, the timeout and the cache. `use-street-walk.ts` only calls one more function from that chunk, a few dozen bytes. `check-build.mjs` already holds the budgets.

### Caching

- In the phone's memory only, for the open page: the last 20 walks, keyed by the rounded `from` and the `to`. Never written to storage.
- No cache at Cloudflare's edge: it would need the ends in a cache key, and two commuters rarely start at the same 20 m square.
- The offline worker never answers `/api/walk`; a test holds it.

## 5. Privacy

**What is sent:** the start of the walk, rounded to about 20 m, and the place to board, a public point of the map. Nothing else: no account, no id, no time of day beyond the request itself.

**What is logged:** nothing that places a commuter.

- The ends travel in a POST body, never in a URL, so Cloudflare's request logs and analytics see only `/api/walk`.
- Workers Logs are off on both Workers (`para-walk` says `"observability": { "enabled": false }`, as `para` already has none), and the container's logs are off.
- `osrm-routed` runs with `--verbosity WARNING`, so it prints no request lines.
- The sender's address goes only to the rate limiter, in Cloudflare's memory, for its one-minute window, as for `/api/report`.
- Errors are logged by kind (`unavailable`, `too_far`), never with the ends.

**Retention:** none. The server keeps nothing after it answers. The phone keeps the last walks in memory until the page closes.

**Rounding, honestly:** 20 m blurs a front door, not a neighbourhood. Coarser rounding would move some starts across a road or a wall and draw the wrong walk. The real protection is that nothing is kept.

**The line for the privacy notice (draft, for the owner):**

> When you open a route, Para sends where your walk starts, rounded to about 20 metres, and the place you board to Para's own walking service, which works out the walk along the streets. It is used only for that walk and is never stored, logged or shared. With no connection, your phone works out the walk itself.

This changes two records: ADR 0001 ("no request to a backend, so no coordinate can ever be sent") and ADR 0004 (a location leaves the phone only on the contributor page). The draft ADR beside this plan says how ([0018](0018-walks-are-worked-out-by-para-s-own-router.md)). CONTEXT.md's Routes near ("the place never leaves it") changes with it.

## 6. The rules: trunk roads and the kerb

### Never along a trunk road; across a big road, footbridges first

The owner's rules (2026-12-19):

- A walk never goes along a trunk road. Its sidewalks drawn as their own ways may be walked.
- **Footbridges first.** A walk crosses a big road (trunk or primary: EDSA, Roxas Boulevard, Commonwealth Avenue, España Boulevard, Taft Avenue) by a footbridge or underpass, when that adds no more than about 200 m of walking. Otherwise it crosses on the ground at a junction, never mid-block.
- Small streets (secondary and below) are crossed directly.
- A walk may go along a primary road.

This tightens the owner's first answer, which covered trunk roads only.

How `para-foot.lua` does it:

- **Along:** `para-foot.lua` keeps `highway=trunk` and `trunk_link` in the graph only as the class `trunk`, and every walk is asked with `exclude=trunk`, so no walk ever runs along one. The walk Worker adds `exclude=trunk` to every request itself, and a unit test holds it. Motorways stay out of the graph, as in the stock profile. Keeping trunk roads in the graph, excluded, is what lets the rules below see them at a junction. For the same reason, a trunk or primary road whose sidewalks are drawn as their own ways stays in the graph, in the same excluded class. The stock profile drops such a road, and then a junction would not see it.
- **Sidewalks:** a sidewalk drawn as its own way (`footway=sidewalk`) is a footway, not the trunk, so it is walked. A sidewalk only tagged on the trunk road itself (`sidewalk=both`) is not: it has no line of its own.
- **What a junction knows.** `process_turn` cannot read tags. So `process_way` gives every road a number from 0 to 15, its `highway_turn_classification`:
  - a street;
  - a footway;
  - a primary road, or one half of a dual carriageway primary (`oneway=yes`);
  - a trunk road, or one half of a dual carriageway trunk.

  At every turn, OSRM lists the other roads on the walk's left and on its right (`roads_on_the_left`, `roads_on_the_right`). Each comes with that number and its length to the next junction (`distance`).
- **Crossing on the ground** is a turn with a big road on both sides, when the walk itself is not on that road. It costs 144 s, the time of 200 m at 5 km/h. Each half of a dual carriageway costs half, so the whole road costs it once. Footbridges and underpasses are ordinary footways and cost nothing extra, so one that adds less than 200 m wins. Otherwise the walk crosses at a junction. 200 m is the owner's figure. PR 2 tunes the cost so the walk suite keeps to it.
- **At a junction or mid-block.** A ground crossing is at a junction when another street meets the big road at that point, or when the big road reaches a junction within 30 m. Crosswalks are often mapped a few metres up each arm of a junction, which is why the 30 m.
  - A crossing with its own traffic signals between junctions (`highway=traffic_signals`, `crossing=traffic_signals` or `crossing:signals=yes` on the crossing point) counts as a junction (the owner, answer 7). It is allowed, and a footbridge still wins when it adds no more than about 200 m.
  - Any other ground crossing is mid-block, and costs 50 minutes.
  - 50 minutes is close to the most a turn can cost. OSRM keeps a turn cost in 16 bits of tenths of a second, about 54 minutes, and the spike's first try at an hour stopped the build.
  - The walk Worker treats a walk whose time is more than 30 minutes over its length at walking speed as no walk, so the phone's own walk stays.
  - We use a turn cost, not a barrier on the crossing point. A barrier would stop junction crossings too, and it cannot tell a junction from mid-block.
- **Small streets** cost nothing beyond the stock profile's 2 s at traffic signals.
- **The limit is centre lines.** A walk can follow a primary road's centre line and leave it on the far side. That crosses the road without the graph seeing it, because the graph does not know which kerb the walker is on. The kerb rule (below) handles this at the place to board. Elsewhere, PR 2's suite measures how often it happens.
- **What the spike measures** (its `para-cross` variant, `.scratch/walking-router/spike/`):
  - how many trunk and primary ways the box has, how many are halves of a dual carriageway, and how many have their sidewalks drawn as their own ways;
  - that OSRM builds the rule and what it costs in time and memory;
  - for every walk, with and without the rule: its ground crossings of big roads (at a junction, how far from it, or mid-block) and the footbridges it uses;
  - three new walks: across España at UST (the Frassati Link Bridge is near), across Taft Avenue at Vito Cruz, and from the park across Quezon Avenue.
- **What the spike found** (run 50426698604, [the spike's results](spike/README.md) on its branch):
  - OSRM builds the rule, for 7 s more and 2 MiB more memory.
  - Where a walk goes from a street on one side to a street on the other, the rule works. From Malate, the walk no longer crosses Roxas Boulevard mid-block: it takes the Filipino-American Friendship Footbridge, 233 m longer. At Vito Cruz it crosses Taft once instead of twice.
  - The gap is a walk that steps onto the big road's line for a few metres to cross it, as at Vito Cruz and on Quezon Avenue by the park. `process_turn` reads that as walking along the road, so the crossing goes free. PR 2 closes it in one of two ways:
    - getting onto and off a big road's line costs half a crossing each;
    - or walks along a primary road's line are stopped where its sidewalks are mapped.

    The suite must show the gap is closed.
- EDSA's main lanes join no side street, so EDSA is crossed by its footbridges, as the spike found.
- Kept from the spike: roads closed to the public (`access=private`) are walkable at three times the cost, so a walk uses them only to leave the place it starts in, a campus or a park. OSRM's stock profile refuses them outright, which would trap a start inside the Parks & Wildlife Center, where many service roads are private.

### The right-hand kerb

The owner wants boarding on the right-hand kerb in the direction of travel (CONTEXT.md, Beside and Babaan side), with the walk crossing the road if needed.

No router can do this alone. OpenStreetMap draws most Manila roads as one centre line, and sidewalks are rarely mapped, so the graph does not know which kerb a walker is on. So Para works it out itself, on the phone, from the direction's own line. A new pure rule in `src/features/routes/geo/` (`kerb-side.ts`) does it for every walk, the router's, the phone's or the straight line:

1. **Where the walk reaches the boarding road:** its first point within about 12 m of the direction's line, before the place to board.
2. **Which side it comes from:** the side of the line, in its travel, where the walk was just before. A walk that runs along the road from its start takes the start's side.
3. **Right side:** the walk's last stretch is drawn along the right kerb, a few metres off the centre line.
4. **Left side:** the walk crosses, then follows the right kerb to the place to board. Where it crosses (the owner left this to us; this is our rule): at the nearest mapped crossing on the boarding road (`highway=crossing`, a `footway=crossing` way, or traffic signals) when going there adds no more than about 60 m to the walk; otherwise where the walk first reaches the road, which is a junction.
   - **On a primary road** footbridges come first, as above. A footbridge or underpass over the boarding road is taken when it adds no more than about 200 m. Otherwise the walk crosses at the nearest junction, never mid-block.
   - **On a trunk road** the walk may not cross on the ground; see below.

The mapped crossings come with the walk: the walk Worker answers with the mapped crossings within 150 m of the place to board, and the footbridges and underpasses within 250 m, read from a small file built with the graph. The place to board is a public point of the map, so this tells the server nothing more. The spike counts how many crossings the box has, to size that file.

**On a trunk road** (a bus on EDSA, a jeep on Roxas Boulevard) the walk may not cross on the ground. So the phone sends the router a `to` moved about 15 m to the right of the line. With trunk roads out of the graph, that point meets the nearest walkable way on the right side (a service road, a sidewalk, a side street), and the router has to find a footbridge or an underpass to reach it from the other side. If the point meets no way within 40 m, or the walk breaks the detour rule, the walk stays the phone's own. The tiles the phone already holds say whether the boarding road is a trunk road (their `class`).

This rule is its own PR (step 8).

## 7. The ADR

Drafted beside this plan, not yet in `docs/adr/`: [0018-walks-are-worked-out-by-para-s-own-router.md](0018-walks-are-worked-out-by-para-s-own-router.md). Number 0017 is taken by the route confidence branches (`claude/route-confidence-backend`, `claude/route-confidence-ui`), so this is 0018.

## 8. Steps

### The owner's steps

1. Done 2026-12-19: the plan approved, and the questions answered.
2. **Only if the first deploy says the token can't deploy containers:** Cloudflare → My Profile → API Tokens → the token GitHub's deploys use → Edit → add the account permission for Containers (Edit) → Save. The value doesn't change, so nothing in GitHub changes. (Owner to confirm the permission's exact name on that page.)
3. **A billing alert:** Cloudflare → Notifications → Add → Usage Based Billing → Containers, at $20 a month → your email. (Owner to confirm the product list there shows Containers.)
4. **Add the privacy line** (section 5) to the privacy policy you hold, before the walks reach production.

No new keys or secrets: the router needs none, and the service binding is inside Cloudflare.

### Our PRs, in order, each small

1. **Spike** (draft, `.scratch/walking-router/` and a throwaway workflow): cut the box from the mirror, build the graph with the stock foot profile and then ours, and report the sizes, peak memory, time, and `osrm-routed`'s memory once loaded. Run the walk suite against `osrm-routed` on the runner. Nothing deployed. Picks `basic` or `standard-1`.
2. **The profile and the walk suite:** `router/para-foot.lua`, `router/walk-cases.json`, and a Node checker (`scripts/router/check-walks.mjs`). A unit test reads the profile and holds the trunk rule.
3. **The router workflow** (`.github/workflows/walk-router.yml`): on a PR that changes `router/`, build the graph and run the suite. A `.github/` change merges alone.
4. **The walk Worker** (`workers/walk/`): the Durable Object, the start and readiness check, the inactivity timeout, the Dockerfile, the `/walk` handler and its unit tests with a stand-in container. Not deployed yet.
5. **The deploy** (`.github/workflows/deploy-walk.yml`): monthly after the tiles, and by hand. Builds, checks, `wrangler deploy` from `main`, prunes old images, then asks production for one known walk. Merges alone.
6. **`/api/walk` on the site Worker:** the checks in section 2, the `WALK_LIMIT` and `WALK` bindings in `wrangler.jsonc`, and unit tests. Answers 503 until the walk Worker is live.
7. **The app:** the request, rounding, timeout, memory cache and swap-in, in the lazy chunk; unit tests; a browser check with `/api/walk` stubbed (the walk swaps in; with the stub failing, the phone's walk stays).
8. **The kerb rule** (`kerb-side.ts`), with the crossings file and its place in the walk Worker's answer.
9. **The records:** ADR 0018 into `docs/adr/`, the amendments to 0001 and 0004, CONTEXT.md (Routes near, the walk), and `docs/operations.md` (the services table, Costs and limits with Workers Paid confirmed, a runbook "Walks are straight again", and the watch checking `para-walk`'s health).

### How we prove it works

A walk suite, `router/walk-cases.json`, run in CI on every change to the router and before every monthly deploy. Each case gives a start, a place to board, and what the walk must do:

- **The park case:** from inside the Ninoy Aquino Parks & Wildlife Center to Quezon Avenue, and to Elliptical Road. The walk follows the park's paths and leaves by a gate: at least half its points inside the park's outline, and under 1.5 times the straight line.
- **The spike's seven walks** (Quiapo Church to Quezon Boulevard and to Rizal Avenue, Lawton, UST, Dapitan, Port Area, Cubao): each within 25% of the spike's length, along the same named streets.
- **Across EDSA at Cubao:** the walk passes within 15 m of the Araneta–Cubao footbridge's middle.
- **Deep in a block:** a start in a Sampaloc alley the tiles leave out; the walk takes the alley.
- **Never a trunk road:** for every case, no stretch of the walk longer than 20 m runs within 3 m of a trunk road's line (the trunk lines cut from the same extract).
- **Crossing a big road:**
  - across EDSA at Cubao and across España at UST: the footbridge, not the ground;
  - across Taft Avenue at Vito Cruz: at the junction;
  - across Roxas Boulevard where no footbridge is near: at a junction.
  - No case crosses a trunk or primary road mid-block.
- **Boarding on Roxas Boulevard** (once the kerb rule lands): the walk ends on the right-hand side.

The privacy rules get unit tests too: the site Worker refuses ends outside the box or too far apart, puts no end in a log line or an error, and the phone rounds `from` before it sends it.

### Risks

- **Gaps in OpenStreetMap stay gaps.** An unmapped path or gate, or a park road tagged private, still gives a poor walk. Mapping it in OpenStreetMap fixes it for everyone, a month later.
- **Centre lines.** A walk can still cross a road where a fence or a centre island stops people, at any junction the map has.
- **Containers are young.** The scheduling policy we use is in beta, and the older one is deprecated. We pin wrangler and OSRM. If the service fails, the phone's own walk takes over, so a failure is a worse walk, not a broken page.
- **Memory.** If OSRM needs more than the spike measures, `standard-1` costs about $27 a month instead of $7.
- **The bill.** Abuse is bounded by the rate limit, the box and distance checks, `max_instances`, and the billing alert.
- **Two extracts.** If the router's graph and the tiles come from different weeks, a walk can leave a drawn street. Both read the mirror's copy in the same week.
- **Privacy.** This is the first time the public map sends anything about where a commuter is. The rounding, the POST body, no logs and the notice line are the answer; the owner chose the notice line with no extra prompt.
- **A private repo** would halve the runner's memory (8 GB, still enough) and bill Actions minutes.

## The owner's answers (2026-12-19)

1. **The router:** OSRM on our own server, as planned, not "walk tiles" searched on the phone.
2. **Asking first:** no prompt. A line in the privacy notice (section 5) says what is sent.
3. **Trunk roads:** never walked along; their separately mapped sidewalks may be. To cross one: a footbridge or an underpass when one is near, otherwise on the ground at a junction, signalled or not; never mid-block (section 6). Later the same day the owner widened this crossing rule to primary roads (answer 6).
4. **The rounding:** about 20 m.
5. **Where the walk crosses to the right-hand kerb:** not answered, so our recommendation stands: the nearest mapped crossing when it adds no more than about 60 m, else where the walk first reaches the road (section 6).
6. **Footbridges first, for trunk and primary roads:**
   - To cross a big or main road (trunk or primary: EDSA, Roxas, Commonwealth, España, Taft), a walk uses a footbridge or underpass when it adds no more than about 200 m of walking.
   - Otherwise it crosses at a junction on the ground, never mid-block.
   - Small streets are crossed directly.
   - This tightens answer 3, which covered trunk roads only (section 6).
7. **Signalled crossings between junctions:** a pedestrian crossing with its own traffic signals counts as a junction. It may be used, and a footbridge is still preferred when it adds 200 m or less. An unsignalled mid-block crossing stays forbidden.
8. **Build it:** the owner said go on 2026-12-19. A private test service comes first, kept hidden from commuters until the owner tries the preview and says OK. The owner sets a billing alert at $20 a month.

## Sources

- Cloudflare Containers: pricing, limits and instance types, the FAQ (cold starts, previews), scheduling policies, the Durable Object Container API (`setInactivityTimeout`, 6 hours at most), the "Stateless instances" example, placement; Durable Objects pricing; the Workers Rate Limiting binding. developers.cloudflare.com, read 2026-12-19.
- OSRM: `profiles/foot.lua`, `profiles/lib/way_handlers.lua`, the wiki's "Disk and Memory Requirements". github.com/Project-OSRM/osrm-backend.
- Valhalla: the route API reference (pedestrian costing, `search_filter`, `preferred_side`, `exclude_polygons`), `lua/graph.lua`, `COPYING`. valhalla.github.io, github.com/valhalla/valhalla.
- GraphHopper: `docs/core/custom-models.md`, `FootAccessParser.java`. github.com/graphhopper/graphhopper.
- GitHub-hosted runners: docs.github.com, "GitHub-hosted runners".
- Geofabrik's Philippines page (589 MB, 2026-12-19). The park's ways: OpenStreetMap's API, `map` for 121.040–121.047 E, 14.647–14.654 N, 2026-12-19.
- Para: [the street walk spike](../street-walk-spike/README.md) (branch `claude/route-from-you`), `.scratch/footbridges/issues/05-walk-routing-research.md`, `.scratch/extract-mirror/plan.md`, `workers/site/README.md`, ADRs 0001, 0004, 0007 and 0016.
