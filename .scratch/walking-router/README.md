# Plan: our own walking router

Status: approved by the owner on 2026-12-19, with the answers in "The owner's answers" below. PR 1, the spike ([#1585](https://github.com/ParaOrg/Para/pull/1585), [its results](spike/README.md) on its branch), chose `basic`; nothing is deployed.

## For the owner, in short

**What commuters see.** Nothing changes until you try the preview and say OK (step 11). The request sits behind a flag that is off on the production site, and today para.ph shows Coming soon anyway. Once it is on:

- When a trip opens, the phone draws its own walk at once, as today. A moment later Para's walking service sends a walk along the real streets, paths, park paths and footbridges, and it takes the phone's place.
- The service sleeps when nobody walks. Before launch it sleeps after 10 quiet minutes, so it stays inside what Workers Paid already includes. The first walk after that will often be the phone's own: the service takes a few seconds to wake, and the phone stops waiting after 5. The next walk is the service's.
- The service's walks keep your rules: never along a trunk road; across a trunk or primary road by a footbridge first, else at a junction or a signalled pedestrian crossing, never mid-block. The phone's own walk, which still shows whenever the service is slow or out of reach, does not know these rules.

**What it costs**, on top of the $5 a month for Workers Paid: about $0 a month before launch (up to about $1 in a heavy testing month), about $7 a month at launch. The worst case, an attack that keeps the service busy all month, is about $70–80 a month (section 2). Your $20 budget alert tells you long before that.

**Your to-dos** (section 8 has the clicks):

1. Add the Containers permission to the deploy token in Cloudflare.
2. Set the $20 budget alert.
3. Merge PRs 4 and 5 to `main` and run the walk service's first deploy. Only step 8 (`/api/walk`) waits for it; the other PRs may merge before.
4. Add the privacy line (section 5) to your privacy policy.
5. Try the preview and say OK.

Sections 1–3 and "For the build" in section 6 are for the sessions that build it.

## Why

A commuter taps a route in Routes near, and the "from you" view draws the walk to where they board. Today the phone works the walk out from the basemap's own tiles (`src/features/routes/geo/street-walk.ts`, `src/features/routes/map/walk-ways-around.ts`, branch `claude/route-from-you`, [the spike](../street-walk-spike/README.md)). When that fails, the walk is a lighter straight dotted line.

The owner tried it. It fails in parks, deep inside blocks, and on small streets and paths. Example: a straight line through Ninoy Aquino Parks & Wildlife Center, by Quezon Avenue and Elliptical Road.

The tiles are the cause, not the search:

- The tiles keep only what a map draws. At zoom 14 they drop corner points, so streets that meet often share no point, and some paths go.
- The phone reads only 200 m round the two ends, and gives up past 150 m from any street.
- OpenStreetMap itself has the park's paths. A check of OpenStreetMap's own API on 2026-12-19, for a box of about 750 m round the park, found 34 footways, 6 paths, 3 sets of steps and about 140 service roads. Many of those service roads are `access=private` or `access=destination`, which matters (section 6).

A router reads the whole of OpenStreetMap, with every junction joined, so it can use all of that.

The owner's decisions so far:

- It runs on our own server, not an outside service such as Google or Mapbox.
- The Cloudflare account is on Workers Paid ($5 a month, since 2026-12-18), so Cloudflare Containers can be used.
- A walk never uses a trunk road. It crosses a trunk or primary road by a footbridge first, else at a junction or a signalled pedestrian crossing, never mid-block (section 6).
- The commuter's location goes only to our own service.

## 1. Which router

Three open-source routers fit. All three read OpenStreetMap, walk footways, paths, steps and footbridges, and keep bridges apart from what runs under them (by `bridge` and `layer`). Only OSRM can walk across an open square (a plaza mapped as an area): its foot profile has an experimental switch for it (`foot_area.lua`, off by default). The other two follow the square's mapped paths or its edge. The spike measured the switch (its `para-areas` variant).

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
- What it costs us: it holds the whole graph in memory. Our area is small (below): the spike measured 342 MiB.

Valhalla is the runner-up: lighter in memory, but walks trunk roads unless we change its build-time Lua, which is harder to read and test. GraphHopper is the nicest to configure, but Java makes it the heaviest and slowest to start, which matters on a container that sleeps.

### Coverage

**The same box as the tiles:** the box the public map can be panned across (`METRO_MANILA` in `map-view.tsx`, 120.6–121.5 E, 13.6–15.05 N), read by `scripts/tiles/area.mjs`. It already reaches into Bulacan, Pampanga, Bataan, Rizal, Cavite, Laguna and Batangas, so it is Mega Manila. A walk can only start where the map can show it. All of Luzon would add data and memory for walks nobody can open.

### What the spike measured

From [the spike's results](spike/README.md), with our profile and the whole box:

- The graph is 558 MiB on disk. OSRM's image with the graph is about 320 MiB compressed.
- The build takes under 2 minutes on a GitHub runner, at most 1.7 GiB of memory. A runner has 16 GB for a public repository (8 GB if the repo ever goes private).
- `osrm-routed` holds 342 MiB of its own memory once loaded, with a peak of 703 MiB counting page cache the system can take back. That fits `basic`'s 1 GiB.
- `osrm-routed` answers 1.2 s after it starts. A walk takes 1–3 ms on the runner.

## 2. Running it on Cloudflare Containers

### Shape

- **A Worker of its own, `para-walk`** (`workers/walk/`), holding the container. It has to be its own Worker: Cloudflare gives no preview addresses to a Worker with containers, and the site Worker `para` needs its previews.
- **The site Worker answers `/api/walk`** and passes the request on through a service binding (`WALK`). The phone asks its own site, so the content policies need no new host, there is no CORS, and the coming commuter app (ADR 0008) asks the same address. Staging and every Preview reach production's `para-walk`: a walk writes nothing, so that is safe.
- **Walks come only through the binding.** `para-walk`'s own address answers `/health` and `/check` (the deploy's one known walk) and nothing else, and both only to a request whose `x-walk-check` header holds the check token, the Worker secret `WALK_CHECK_TOKEN`; without it, or with the secret unset, everything is `404` before any Durable Object is asked. Every call to a Durable Object renews its container's inactivity timeout, so an open address pinged every few minutes by a stranger or an uptime monitor would keep `walk-0` awake, and billed, all day. A walk is a method the site Worker calls through the binding. So nobody can skip the site Worker's checks (below).
- **The container** runs `osrm-routed` from OSRM's own image, pinned by digest, with the prepared files inside the image. It has no internet access (`enableInternet: false`).
- **The Durable Object scheduling policy**, as Cloudflare now recommends (the older `default` policy is deprecated). Each Durable Object starts its own container with `ctx.container.start()`, giving the image (`ctx.container.images`) and the instance size (`basic`).
- **A fixed pool of named instances**, one picked per request, as in Cloudflare's "Stateless instances" example. Before launch and at launch the pool is one name, `walk-0`. With two, a test session would wake both, and half its walks would come from the phone while the second woke. At 100× it grows to two (`walk-0`, `walk-1`). This policy has no `max_instances` (wrangler refuses it), so the pool is the cap: the names are a fixed list in the code, and a unit test holds its length for each phase. Running instances also count toward the account's limits.
- **Near Manila.** The Worker gets each Durable Object with the location hint `apac`. A Durable Object stays where it is first made, and the first request to each name is the deploy's check walk, from a runner in the United States; without the hint the pool would live there.
- **A new image needs a restart.** Under this policy a deploy does not restart a running container: it keeps the image it started with. So on every request, and on `/health`, the Durable Object compares the running container's image with the deployed one (`ctx.container.images`). When they differ it stops the container and starts it on the new image, as Cloudflare's "Roll out a named image update" guide shows. It sets its inactivity timeout again at the same time, since a deploy restarts the Durable Object.

### Size and sleep

- **Instance:** `basic` (1/4 vCPU, 1 GiB, 4 GB disk). The spike measured `osrm-routed` at 342 MiB of its own memory with our graph, plus page cache the system can take back. `standard-1` (1/2 vCPU, 4 GiB, 8 GB disk) stays the fallback if the graph grows.
- **Cold start:** Cloudflare's container start is "often in the 1–3 second range", more for a bigger image, and ours is about 320 MiB compressed. Then `osrm-routed` takes 1.2 s to answer. So a cold walk takes a few seconds, and often more than the site Worker's 4 s.
  - The Durable Object starts the container and waits for it to be ready on its own, apart from the request. When the site Worker gives up at 4 s, the start goes on, and the next walk finds the service ready.
  - The commuter never waits: the phone shows its own walk first (section 4). But the walk that woke the service is often the phone's own.
- **One setting:** `SLEEP_AFTER` in `workers/walk/` (the Durable Object's inactivity timeout), changed at launch in one small PR.
- **Before launch:** `SLEEP_AFTER` is 10 minutes. Workers Paid includes 25 GiB-hours of container memory and 200 GB-hours of disk a month. That is 25 hours awake for one `basic` instance (1 GiB, 4 GB of disk), or about 100 test sessions: a session is the testing time, plus the 10-minute timer, plus 1–2 minutes before the Durable Object unloads. A month inside that costs $0. A heavy testing month of 50 hours awake costs about $0.25 for memory and $0.00 for disk, so about $1 is the safe ceiling. The first walk after 10 quiet minutes will often be the phone's own. `SLEEP_AFTER` before launch must stay well under the watch's 15 minutes, or the watch's `/health` keeps the container awake, about $7 a month.
- **From launch:** `SLEEP_AFTER` becomes 6 hours, the most Cloudflare allows. Walks keep it awake all day. At worst the first walk after a quiet night comes from the phone. No keep-warm pings.
- **At 100×:** a second name in the pool, `walk-1`, for headroom and a spare.

### Watching it

The watch (`.github/workflows/watch.yml`, every 15 minutes) asks `para-walk`'s `/health`, sending the check token from the GitHub secret `WALK_CHECK_TOKEN`. `/health` says, for each name in the pool, whether its container is awake and on the deployed image. `/health` never wakes a sleeping container; it may restart an awake one onto a new image. So the watch does not keep the service awake, which would cost about $7 a month from the first day. Asleep is healthy; awake on an old image is not. The watch's only cost is a few thousand Durable Object requests a month, inside the included million.

### What it costs (Cloudflare's published rates, read 2026-12-19)

Workers Paid includes, each month: 25 GiB-hours of container memory, 375 vCPU-minutes of CPU, 200 GB-hours of disk, 10 million Worker requests, and 1 million Durable Object requests. Past that: $0.0000025 a GiB-second, $0.00002 a vCPU-second (counted only while busy), $0.00000007 a GB-second of disk, $0.30 a million Worker requests, $0.15 a million Durable Object requests. Memory and disk are billed while the instance runs, busy or not; CPU only while busy.

So the cost is the hours an instance is awake, not the walks. A walk takes about 0.02 vCPU-seconds (an estimate: OSRM answers a short walk in milliseconds). Even 30,000 walks a day stay inside the included CPU, Worker and Durable Object requests.

| | Before launch (testing; one name, sleeps after 10 quiet minutes, under 25 hours awake a month) | 10× (launch: one name, always awake) | 100× (two names, always awake) |
| --- | --- | --- | --- |
| On `basic` | about $0 (up to about $1 in a heavy testing month) | about $7 | about $14 |
| On `standard-1` | about $0 up to 6 hours awake, then about $0.40 for every 10 hours more | about $27 | about $27 with one (its CPU is enough), $54 with two |

These are on top of the $5 a month already paid. The 100× figure leaves out Durable Object duration (400,000 GB-s included, then $12.50 a million GB-s), a few dollars at most.

**The worst case** is an attack from many addresses at once that keeps both `basic` instances' CPU full all month, once the pool has two names (with one name, the instances' share is half): about 65 million walks. That is about $40 for the two instances, about $16 for the site Worker's requests past 10 million, about $10 for the Durable Object requests past 1 million, about $12.50 for Durable Object duration under constant use (rounded up to the next million GB-s), and a little Worker CPU time: about $70–80 a month in all. The pool, the rate limit and the box and distance checks keep it there. The owner is setting a $20 a month budget alert for the whole account, which says so by email the day after the month's spend passes it.

Workings (30-day month, 2,592,000 s): one `basic` always awake is 1 GiB × 2,592,000 s − 90,000 GiB-s included = 2,502,000 × $0.0000025 = $6.26 for memory, plus (4 GB × 2,592,000 − 720,000) × $0.00000007 = $0.68 for disk. One `standard-1` is $25.70 + $1.40. Two `basic` busy all month add (2 × 0.25 × 2,592,000 − 22,500) × $0.00002 = $25.47 of CPU to their $12.74 of memory and $1.40 of disk. At 0.02 vCPU-s a walk, that CPU is 12.5 walks a second per instance.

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

1. **The extract:** Para's own weekly copy at `osm.para-commute.org`, whose origin today is openstreetmap.fr's Philippines extract. If the copy fails, Geofabrik, then openstreetmap.fr itself (`scripts/osm-mirror/fetch-extract.sh`). The tiles build reads the same copy.
2. **The cut:** `osmium extract -b` to the panning box (`scripts/tiles/area.mjs`), as the landmarks build does. Then `osmium tags-filter` keeps what a walk can use (ways with `highway`, `railway=platform`, `public_transport=platform`, and the nodes with `barrier`), which halves the extract step.
3. **The graph:** `osrm-extract -p router/para-foot.lua`, `osrm-partition`, `osrm-customize` (MLD), in OSRM's pinned image, in Docker on the runner.
4. **The check:** the walk suite (section 8) runs against the new graph before anything is deployed.
5. **The image:** OSRM's pinned image plus the prepared files. `wrangler deploy` builds it on the runner and pushes it to Cloudflare's registry. Running containers keep their old image until their Durable Object restarts them (section 2, Shape), and the deploy's check after it proves they did.

**In the image, not in R2.** The graph is 558 MiB and the image about 320 MiB compressed, well inside `basic`'s 4 GB of disk. A new month is a new image, and an old image is a rollback. Reading the files from R2 at each start would add seconds to every cold start, and a container's reads from R2 are billed as egress. The account holds 50 GB of images; the workflow deletes all but the last two.

**How often:** monthly, right after the tiles build (the 3rd, 18:00 UTC), from the same week's copy, so a walk follows the streets the map draws. Plus "Run workflow" by hand.

**Time and memory:** the spike's build took under 2 minutes, at most 1.7 GiB of memory, well inside a free runner.

**Credit (ODbL):** checked. The map's corner already shows "© OpenStreetMap contributors" with its link (`src/features/routes/map/map-attribution.ts`), and every walk is drawn on that map. The router's graph is a derivative database; the public repo holds exactly how it is made (the workflow, the cut and `para-foot.lua`), which is what the ODbL asks of a derivative used in public. The API's answer also carries `attribution: "© OpenStreetMap contributors, ODbL"`, for the commuter app and anyone else who reads it.

## 4. The app

### The request

```json
POST /api/walk
{ "from": [121.0436, 14.6518], "to": [121.04187, 14.65523] }
```

- `from` is where the walk starts (the commuter's place, or the middle in sight), **rounded to a grid of about 20 m** (0.0002°) before it leaves the phone. Here the place 121.04352, 14.65181 is sent as 121.0436, 14.6518.
- `to` is the place to board: a point of the published map, sent to about 1 m. On a trunk road it is the right-kerb point (section 6).
- The answer is the walk along the ways, from where `from` meets them to where `to` meets them, plus its metres and how far each end is from its way:

```json
{ "walk": { "line": [[121.04354, 14.65174], "…"], "metres": 640, "fromStepMetres": 12, "toStepMetres": 4 }, "attribution": "…" }
```

or `{ "walk": null, "because": "no-path" }`. The phone draws the first step from the commuter's real place to the walk's first point, and the last from its end to the place to board. So the server never needs the real place.

### Order of things

1. The trip opens. The phone draws the straight line, as today, and sends the request at once.
2. When the map settles, the phone works out its own walk along the tiles (today's code) and draws it, unless the router's walk is already there. The spike's detour rule (more than three times the straight line plus 100 m, more likely a gap in the tiles) still applies to the phone's own walk.
3. The router's walk arrives and replaces whatever is drawn, once. The detour rule does not apply to it: a walk that keeps off a trunk road can be long and right. From Port Area the router's walk is 1,192 m against 331 m in a straight line.
4. The router's walk is not used, and the phone's own stays, when its first point is more than 40 m from the commuter's real place, or a trunk or primary road lies between the two (the tiles the phone holds say so). Rounding to 20 m can put the start across a road, and then the walk would start on the wrong side.
5. No answer in 5 seconds, an error, or offline: the phone's own walk stays, or the straight line where it has none. A late answer is dropped.

**The phone's own walk does not follow the owner's rules.** It walks what the tiles hold, so it can go along a trunk road, cross a big road mid-block, or skip a footbridge. It is the fallback for a walk the service cannot give in time, not a second router.

### The gate

The request sits behind a build flag, `VITE_WALK_ROUTER=1`, read once in `src/shared/config/env.ts` (`isWalkRouterOn`) like the other flags there. Without it, the build drops the request's code and the phone keeps today's walk.

- **Production:** off. The flag is not in `.env.production`.
- **Staging and every Preview:** on. The deploy workflow sets it for every build that is not `main`. Vite lets a variable already set when it runs win over the `.env` files, so `.env.production` still gives the rest.
- **After the owner's OK** (step 11), one line in `.env.production` turns it on for production.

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
- An error is stored nowhere. It is only the code in the answer to the phone (`unavailable`, `too_far`), and the ends never go in it. The watch sees an outage through `/health`, not through logs.

**Retention:** none. The server keeps nothing after it answers. The phone keeps the last walks in memory until the page closes.

**Rounding, honestly:** 20 m blurs a front door, not a neighbourhood. Coarser rounding would move some starts across a road or a wall and draw the wrong walk. The real protection is that nothing is kept.

**The line for the privacy notice (draft, for the owner):**

> When you open a route, Para sends where your walk starts, rounded to about 20 metres, and the place you board to Para's own walking service, which runs on Cloudflare and works out the walk along the streets. It is used only for that walk and is not stored or logged. As with any page, Cloudflare sees your internet address; Para uses it only to limit how many walks one sender can ask for in a minute, and does not keep it. With no connection, your phone works out the walk itself.

This changes two records, ADR 0001 and ADR 0004, and CONTEXT.md's Routes near ("the place never leaves it"). Section 7 says how.

## 6. The rules: trunk roads and the kerb

### Never along a trunk road; across a big road, footbridges first

The owner's rules (2026-12-19):

- A walk never goes along a trunk road. Its sidewalks drawn as their own ways may be walked.
- **Footbridges first.** A walk crosses a big road (trunk or primary: EDSA, Roxas Boulevard, Commonwealth Avenue, España Boulevard, Taft Avenue) by a footbridge or underpass, when that adds no more than about 200 m of walking.
- **Otherwise on the ground, at a junction or a signalled pedestrian crossing**, never mid-block. A signalled crossing is a pedestrian crossing with its own traffic signals between junctions (answer 7).
- Small streets (secondary and below) are crossed directly.
- A walk may go along a primary road.

### For the build: how `para-foot.lua` does it

- **Along:** `para-foot.lua` keeps `highway=trunk` and `trunk_link` in the graph only as the class `trunk`, and every walk is asked with `exclude=trunk`, so no walk ever runs along one. The walk Worker adds `exclude=trunk` to every request itself, and a unit test holds it. Motorways stay out of the graph, as in the stock profile. Keeping trunk roads in the graph, excluded, is what lets the rules below see them at a junction. For the same reason, a trunk or primary road whose sidewalks are drawn as their own ways stays in the graph, in the same excluded class. The stock profile drops such a road, and then a junction would not see it.
- **Sidewalks:** a sidewalk drawn as its own way (`footway=sidewalk`) is a footway, not the trunk, so it is walked. A sidewalk only tagged on the trunk road itself (`sidewalk=both`) is not: it has no line of its own.
- **Weight, not time.** The profile uses OSRM's `weight_name = 'routability'`. The crossing costs below go into the weight only, so a walk's duration stays its walking time.
- **What a junction knows.** `process_turn` cannot read tags. So `process_way` gives every road a number from 0 to 15, its `highway_turn_classification`:
  - a street;
  - a footway;
  - a primary road, or one half of a dual carriageway primary (`oneway=yes`);
  - a trunk road, or one half of a dual carriageway trunk.

  At every turn, OSRM lists the other roads on the walk's left and on its right (`roads_on_the_left`, `roads_on_the_right`). Each comes with that number and its length to the next junction (`distance`).
- **Crossing on the ground** is a turn with a big road on both sides, when the walk itself is not on that road. It costs 144 s, the time of 200 m at 5 km/h. Each half of a dual carriageway costs half, so the whole road costs it once. Footbridges and underpasses are ordinary footways and cost nothing extra, so one that adds less than 200 m wins.
- **Stepping onto the road's line.** A walk that steps onto a big road's line and off it again within 30 m pays half a crossing each way. This closes the gap the spike found (below): crossing by a few metres along the road's line is no longer free.
- **At a junction, a signalled crossing, or mid-block.** A ground crossing is allowed, at 144 s, when:
  - another street meets the big road at that point (a junction); or
  - the crossing point has traffic signals: `highway=traffic_signals`, `crossing=traffic_signals` or `crossing:signals=yes` on the node. The turn there carries `turn.has_traffic_light` in `process_turn`. A footbridge still wins when it adds no more than about 200 m.

  Any other ground crossing is mid-block, and costs 3000 s (50 minutes). That is just under the most a turn can cost: OSRM keeps a turn cost in 16 bits of tenths of a second, about 54 minutes, and the spike's first try at an hour stopped the build. The walk Worker treats a walk whose weight is more than 1800 s over its duration as no walk, so the phone's own walk stays.

  We use a turn cost, not a barrier on the crossing point. A barrier would stop junction crossings too, and it cannot tell a junction from mid-block.
- **Small streets** cost nothing beyond the stock profile's 2 s at traffic signals.
- **The limit is centre lines.** A walk can follow a primary road's centre line and leave it on the far side. That crosses the road without the graph seeing it, because the graph does not know which kerb the walker is on. The kerb rule (below) handles this at the place to board. Elsewhere, PR 2's suite measures how often it happens.
- **What the spike found** (run 50426698604, its `para-cross` variant, [the spike's results](spike/README.md) on its branch):
  - OSRM builds the rule, for 7 s more and 2 MiB more memory.
  - Where a walk goes from a street on one side to a street on the other, the rule works. From Malate, the walk no longer crosses Roxas Boulevard mid-block: it takes the Filipino-American Friendship Footbridge, 233 m longer. At Vito Cruz it crosses Taft once instead of twice.
  - The gap was a walk that steps onto the big road's line for a few metres to cross it, as at Vito Cruz and on Quezon Avenue by the park. `process_turn` read that as walking along the road, so the crossing went free. The stepping-on cost above closes it; the suite must show it is closed.
- EDSA's main lanes join no side street, so EDSA is crossed by its footbridges, as the spike found.
- Kept from the spike: roads closed to the public (`access=private`) are walkable at three times the cost, so a walk uses them only to leave the place it starts in, a campus or a park. OSRM's stock profile refuses them outright, which would trap a start inside the Parks & Wildlife Center, where many service roads are private.

### The right-hand kerb

The owner wants boarding on the right-hand kerb in the direction of travel (CONTEXT.md, Beside and Babaan side), with the walk crossing the road if needed.

No router can do this alone. OpenStreetMap draws most Manila roads as one centre line, and sidewalks are rarely mapped, so the graph does not know which kerb a walker is on. So Para works it out itself, on the phone, from the direction's own line. A new pure rule in `src/features/routes/geo/` (`kerb-side.ts`) does it for every walk, the router's, the phone's or the straight line:

1. **Where the walk reaches the boarding road:** its first point within about 12 m of the direction's line, before the place to board.
2. **Which side it comes from:** the side of the line, in its travel, where the walk was just before. A walk that runs along the road from its start takes the start's side.
3. **Right side:** the walk's last stretch is drawn along the right kerb, a few metres off the centre line.
4. **Left side:** the walk crosses, then follows the right kerb to the place to board. Where it crosses (the owner left this to us; this is our rule): at the nearest mapped crossing on the boarding road (`highway=crossing`, a `footway=crossing` way, or traffic signals) when going there adds no more than about 60 m to the walk; otherwise where the walk first reaches the road, which is a junction.
   - **On a primary road** footbridges come first, as above. A footbridge or underpass over the boarding road is taken when it adds no more than about 200 m. Otherwise the walk crosses at the nearest junction or signalled crossing, never mid-block.
   - **On a trunk road** the walk may not cross on the ground; see below.

The mapped crossings come with the walk: the walk Worker answers with the mapped crossings within 150 m of the place to board, and the footbridges and underpasses within 250 m, read from a small file built with the graph. The place to board is a public point of the map, so this tells the server nothing more.

**On a trunk road** (a bus on EDSA, a jeep on Roxas Boulevard) the walk may not cross on the ground. So the phone sends the router a `to` moved about 15 m to the right of the line. With trunk roads out of the graph, that point meets the nearest walkable way on the right side (a service road, a sidewalk, a side street), and the router has to find a footbridge or an underpass to reach it from the other side. If the point meets no way within 40 m, or the router finds no walk, the walk stays the phone's own. The tiles the phone already holds say whether the boarding road is a trunk road (their `class`).

This rule is its own PR (step 10).

## 7. The records

The walk is the first request from the public map that carries a location. Four records change, in one PR (step 7), merged before the PR that ships the request (step 8):

- **ADR 0018**, drafted beside this plan: [0018-walks-are-worked-out-by-para-s-own-router.md](0018-walks-are-worked-out-by-para-s-own-router.md). It moves to `docs/adr/`, as accepted. Number 0017 is taken by the route confidence branches (`claude/route-confidence-backend`, `claude/route-confidence-ui`).
- **ADR 0001, an amendment.** The public map already sends one request, the route report (`/api/report`), when a commuter taps Send. ADR 0017's own amendment to 0001, of 2026-12-17 (on its branch), adds a signed-in commuter's vote, and ends "a commuter who does not sign in sends nothing". The walk changes that sentence: opening a trip sends the rounded start of the walk to Para's walking service. Everything the map shows is still read from the published map, never the database. If 0017 has merged first, the amendment says so in its words; if not, it says the same of the report alone.
- **ADR 0004, an amendment.** A rounded start of a walk now leaves the phone on the public map too, to Para's own service only, for that one answer, and is never kept.
- **CONTEXT.md, Routes near:** "the place never leaves it (ADR 0004)" becomes: worked out on the phone; only the rounded start of a walk leaves it, when a trip opens (ADR 0018).
- **`docs/operations.md`:** Workers Paid in Costs and limits (it says Free, owner to confirm); `para-walk` and its container in the services table; the Containers permission on `CLOUDFLARE_API_TOKEN`; a runbook "Walks are straight again", with `/health` as its first check and a running old image among its causes; and the watch's check of `/health`.

### A proposed edit to CLAUDE.md, for the owner to decide

The walk is a read from a server that is neither TanStack Query nor the published map, made in an effect. `.claude/CLAUDE.md` allows neither today. This plan does not edit it; the owner decides.

The lines now:

> | Data from Supabase or any server | TanStack Query, nowhere else. The one exception is the published map (see Hooks and effects) |

> - The public map's only data source is the published map (the index and the line files), read by `features/routes/published/` the way any fetcher reads: fetch, validate, throw on error. Commuters never read the database (ADR 0001).

> - The one exception is the published map's reads (`features/routes/published/` and the hooks that load them, such as `use-saved-routes.ts`). They load in an effect because the public page carries no TanStack Query, to keep it small; `scripts/checks/check-build.mjs` proves it.

The proposed wording:

> | Data from Supabase or any server | TanStack Query, nowhere else. The exceptions are the published map and the walk (see Hooks and effects) |

> - The public map's data sources are the published map (the index and the line files), read by `features/routes/published/`, and the walk, asked of Para's walking service at `/api/walk` by the street walk's lazy chunk (ADR 0018). Both read the way any fetcher reads: fetch, validate, throw on error. Commuters never read the database (ADR 0001).

> - The exceptions are the published map's reads (`features/routes/published/` and the hooks that load them, such as `use-saved-routes.ts`) and the walk's request (the street walk's lazy chunk, called by `use-street-walk.ts`). They load in an effect because the public page carries no TanStack Query, to keep it small; `scripts/checks/check-build.mjs` proves it.

## 8. Steps

### The owner's steps

1. Done 2026-12-19: the plan approved, and the questions answered.
2. Done 2026-12-18: Workers Paid. To check it: Cloudflare → Manage Account → Billing → Subscriptions shows Workers Paid. The records PR (step 7) writes it into `docs/operations.md`.
3. **The deploy token, before the first deploy (step 6).** The deploys use one token, the repository secret `CLOUDFLARE_API_TOKEN` (deploy.yml, deploy-tiles.yml). It was made from the "Edit Cloudflare Workers" template, which has no Containers permission, so the same token needs one more. No new token: its value does not change, so nothing in GitHub changes. Do it in Cloudflare yourself; never paste a token into a chat.
   1. Cloudflare, the Para account → My Profile → API Tokens.
   2. On the token the deploys use (made from "Edit Cloudflare Workers"), open ⋯ → Edit.
   3. Under Permissions, Add more → Account → Workers Containers → Edit. (Cloudflare's list of permissions calls it "Workers Containers Write"; some of its pages say "Containers".)
   4. Continue to summary → Update token.
4. **A budget alert, for the whole account:** Cloudflare → Manage Account → Billing → Billable Usage → Set Budget Alert → $20 → Create. The email comes the day after the month's spend passes it. If Cloudflare already made a $10 alert, keep it or change it to $20.
5. **The check token, before the first deploy:** GitHub → the repository → Settings → Secrets and variables → Actions → New repository secret, named `WALK_CHECK_TOKEN`, its value any long random string (a password manager's 40 or more characters). Nobody needs to read it again: the deploy sets it on `para-walk` and sends it to `/check` and `/health`. Never paste it into a chat.
6. **Merge PRs 4 and 5 to `main`, then run the first deploy:** Actions → Deploy walk → Run workflow, on `main`. It is done when the run is green: the check walk came back and `/health` showed the new image. Until then, nothing with step 8 may merge anywhere. A service binding to a Worker that does not exist fails the deploy, so `/api/walk` merged first would break every `para` deploy, staging's and the nightly publish's included.
7. **Add the privacy line** (section 5) to the privacy policy you hold, before step 11.
8. **Try the preview and say OK** (step 11): on your phone, open staging (https://staging-para.para-ph-info.workers.dev), open a few trips from where you are and from places you pan to, and check the walks. Your OK turns the flag on for production.

One new secret, the check token (step 5): it only opens `/health` and `/check`. The router needs no keys, and the service binding is inside Cloudflare.

### Our PRs, in order, each small

1. **Spike** (done, [#1585](https://github.com/ParaOrg/Para/pull/1585)): cut the box from the mirror, built the graph with the stock foot profile and then ours, measured it, and ran the walks against `osrm-routed` on the runner. Chose `basic`.
2. **The profile and the walk suite:** `router/para-foot.lua`, `router/walk-cases.json`, `router/osrm-image.txt` (OSRM's pinned image), `scripts/router/build-graph.sh`, `scripts/router/walk-crossings.mjs`, `scripts/router/check-walks.mjs`, and unit tests that read the profile and hold its rules. Being built now on branch `claude/walk-router-profile`.
3. **The router workflow** (`.github/workflows/walk-router.yml`): on a PR that changes `router/`, build the graph and run the suite. A `.github/` change, so it merges alone, after 2.
4. **The walk Worker** (`workers/walk/`): the Durable Object with the fixed pool of names and its unit test, the `apac` location hint, the start and readiness check, the image check and restart, the inactivity timeout, the Dockerfile, the walk method behind the binding, and `/health`, which never starts a container, with `/check`, both behind the check token. Unit tests with a stand-in container. Not deployed yet.
5. **The deploy** (`.github/workflows/deploy-walk.yml`): monthly after the tiles, and by hand. Builds, checks, `wrangler deploy` from `main`, prunes old images, then the post-deploy check: one known walk from production, and `/health` showing every awake instance on the new image. Merges alone.
6. **The first deploy** (the owner, step 6 above): PRs 4 and 5 merged to `main`, the deploy run, and its post-deploy check green.
7. **The records** (section 7): ADR 0018 into `docs/adr/`, the amendments to 0001 and 0004, CONTEXT.md, `docs/operations.md`, and the CLAUDE.md proposal put to the owner.
8. **`/api/walk` on the site Worker,** only after 6 and 7:
   - in `workers/site/src/index.ts`, beside `/api/report`, inside the `/api/` branch that comes before `servePage` (the Coming soon handler), so production answers it too;
   - the checks in section 2, and unit tests;
   - in `wrangler.jsonc`, a `services` binding `{ "binding": "WALK", "service": "para-walk" }`, and `WALK_LIMIT` in `ratelimits` beside `REPORT_LIMIT`, with its own `namespace_id` (`"1002"`) and `"simple": { "limit": 30, "period": 60 }`;
   - the same two under `previews`, which inherits no binding from the settings above (`"previews": {}` today), the limiter with a namespace of its own again (`"1003"`), so tests on a Preview never count against production's senders. The comment above `previews` gains why `WALK` is safe there: a walk writes nothing.
9. **The app, behind the flag** (section 4, The gate). It needs [#1575](https://github.com/ParaOrg/Para/pull/1575) merged first: `street-walk.ts` and the "from you" view exist only on its branch, `claude/route-from-you`. Two PRs:
   - the flag for staging and Preview builds in `.github/workflows/deploy.yml`, which merges alone;
   - the request, rounding, the start check (40 m, no big road between), timeout, memory cache and swap-in, in the lazy chunk; the flag in `env.ts`; unit tests; a browser check with `/api/walk` stubbed (the walk swaps in; with the stub failing, the phone's walk stays).
10. **The kerb rule** (`kerb-side.ts`), with the crossings file and its place in the walk Worker's answer.
11. **The owner's OK:** the owner tries the preview and approves; then `VITE_WALK_ROUTER=1` goes into `.env.production`.

### How we prove it works

A walk suite, `router/walk-cases.json`, run in CI on every change to the router and before every monthly deploy. Each case gives a start, a place to board, and what the walk must do:

- **The park case:** from inside the Ninoy Aquino Parks & Wildlife Center to Quezon Avenue, and to Elliptical Road. The walk follows the park's paths and leaves by a gate: at least half its points inside the park's outline, and under 1.5 times the straight line.
- **The spike's seven walks** (Quiapo Church to Quezon Boulevard and to Rizal Avenue, Lawton, UST, Dapitan, Port Area, Cubao): each within 25% of the spike's length, along the same named streets.
- **Across EDSA at Cubao:** the walk passes within 15 m of the Araneta–Cubao footbridge's middle.
- **Deep in a block:** a start in a Sampaloc alley the tiles leave out; the walk takes the alley.
- **Never a trunk road:** for every case, no stretch of the walk longer than 20 m runs within 3 m of a trunk road's line (the trunk lines cut from the same extract).
- **Crossing a big road:**
  - across EDSA at Cubao and across España at UST: the footbridge, not the ground;
  - across Taft Avenue at Vito Cruz: at the junction, without stepping along Taft's line;
  - across Quezon Avenue by the park: at a junction or a footbridge, without stepping along its line;
  - across Roxas Boulevard where no footbridge is near: at a junction;
  - a signalled crossing between junctions on a primary road (PR 2 picks the place): the walk crosses there, not at a junction further off. PR 2's suite records the point it chose.
  - No case crosses a trunk or primary road mid-block.
- **Boarding on Roxas Boulevard** (once the kerb rule lands): the walk ends on the right-hand side.

**After every deploy** (PR 5), on production: one known walk comes back, and `/health` shows every awake instance on the image just deployed. A red check here means the restart did not happen; the runbook "Walks are straight again" covers it.

The privacy rules get unit tests too: the site Worker refuses ends outside the box or too far apart, puts no end in a log line or an error, and the phone rounds `from` before it sends it.

### Risks

- **Gaps in OpenStreetMap stay gaps.** An unmapped path or gate, or a park road tagged private, still gives a poor walk. Mapping it in OpenStreetMap fixes it for everyone, a month later.
- **Centre lines.** A walk can still cross a road where a fence or a centre island stops people, at any junction the map has.
- **The phone's own walk.** When the service is asleep, slow or out of reach, the walk shown is the phone's, which does not keep the owner's rules (section 4).
- **Containers are young.** The scheduling policy we use is in beta, and the older one is deprecated. We pin wrangler and OSRM. If the service fails, the phone's own walk takes over, so a failure is a worse walk, not a broken page.
- **Memory.** If OSRM needs more than the spike measured, `standard-1` costs about $27 a month instead of $7.
- **The bill.** Abuse is bounded by the rate limit, the box and distance checks, the fixed pool (one name, two at 100×), and the budget alert.
- **The order of merges.** `/api/walk` merged before `para-walk` exists breaks every site deploy (step 6 of the owner's steps).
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

- Cloudflare Containers: pricing, limits and instance types, the FAQ (cold starts, previews), scheduling policies (the `durable_object` policy has no `max_instances`), image management ("Roll out a named image update"), the Durable Object Container API (`running`, `images`, `setInactivityTimeout`, 6 hours at most), the "Stateless instances" example, placement; Durable Objects pricing and location hints; the Workers Rate Limiting binding; budget alerts. developers.cloudflare.com, read 2026-12-19.
- OSRM: `profiles/foot.lua`, `profiles/lib/way_handlers.lua`, the wiki's "Disk and Memory Requirements". github.com/Project-OSRM/osrm-backend.
- Valhalla: the route API reference (pedestrian costing, `search_filter`, `preferred_side`, `exclude_polygons`), `lua/graph.lua`, `COPYING`. valhalla.github.io, github.com/valhalla/valhalla.
- GraphHopper: `docs/core/custom-models.md`, `FootAccessParser.java`. github.com/graphhopper/graphhopper.
- GitHub-hosted runners: docs.github.com, "GitHub-hosted runners".
- The park's ways: OpenStreetMap's API, `map` for 121.040–121.047 E, 14.647–14.654 N, 2026-12-19.
- Para: [the spike's results](spike/README.md) (branch `claude/walking-router-spike`), [the street walk spike](../street-walk-spike/README.md) (branch `claude/route-from-you`), `.scratch/footbridges/issues/05-walk-routing-research.md`, `.scratch/extract-mirror/plan.md`, `workers/site/README.md`, `wrangler.jsonc`, `workers/site/src/index.ts`, `docs/operations.md`, ADRs 0001, 0004, 0007, 0016 and 0017 (its branch).
