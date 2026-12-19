---
status: proposed
date: 2026-12-19
---

# Walks are worked out by Para's own router

A draft, kept beside its plan ([README.md](README.md)). The owner approved the plan on 2026-12-19. The record moves to `docs/adr/` with step 7 of the plan, as accepted, before the step that ships the request, with this number unless another record has taken 0018 by then.

The "from you" view draws a commuter's walk to where they board. The phone worked it out from the basemap's own tiles ([the street walk spike](../street-walk-spike/README.md)). The owner tried it, and it failed in parks, deep inside blocks and on small paths, because the tiles keep only what a map draws. The owner then chose a router of Para's own, on Para's own server, with the commuter's location going only to it, and on 2026-12-19 approved this plan and answered its questions.

## Decision

- **OSRM, with Para's own copy of its foot profile** (`router/para-foot.lua`), over Valhalla and GraphHopper. It is the only one of the three that leaves trunk roads out as it comes, and its rules are one short file in the repo.
- **It covers the box the public map can be panned across**, the same box as the tiles (`scripts/tiles/area.mjs`).
- **It runs in a Cloudflare Container** behind a Worker of its own, `para-walk`, on the Workers Paid plan. The site Worker answers `/api/walk` and passes it on through a service binding; `para-walk` takes walks from nowhere else. The graph is built monthly in GitHub Actions from Para's copy of the extract, checked against a suite of known Manila walks, and shipped inside the container's image. A fixed pool of named instances caps how many can run: one name (`walk-0`) before launch and at launch, two at 100×, held by a unit test.
- **The phone sends only what the walk needs:** the walk's start, rounded to about 20 m, and the place to board, in a POST body. Nothing is stored or logged. The phone draws the steps from the commuter's real place itself. The commuter is not asked first: a line in the privacy notice says what is sent, and that Cloudflare hosts the service (the owner, 2026-12-19).
- **The phone's own walk stays** as the fallback: shown first, replaced by the router's walk when it comes, and kept when the router is slow, failing or out of reach, or when the router's walk starts more than 40 m from the commuter or across a trunk or primary road from them. The straight line is the last fallback.
  - **The fallback does not keep the rules below.** It walks what the tiles hold, so it can go along a trunk road, cross a big road mid-block or skip a footbridge.
  - The service sleeps when nobody walks, and its cold start is longer than the phone waits, so the first walk after a quiet spell is often the phone's own.
- **A walk never goes along a trunk road.** Its separately mapped sidewalks may be walked. The profile keeps trunk roads in the graph only as a class every walk excludes, so the crossing rules can see them at a junction.
- **Footbridges first** (the owner, 2026-12-19). A walk crosses a big road, trunk or primary (EDSA, Roxas, Commonwealth, España, Taft), by a footbridge or underpass when that adds no more than about 200 m of walking. Otherwise it crosses on the ground at a junction or a signalled pedestrian crossing, never mid-block. Small streets are crossed directly.
  - In the profile, a ground crossing of a big road is a turn with that road on both sides of the walk. It costs the time of 200 m of walking, in the weight only, half for each half of a dual carriageway. Stepping onto the road's line and off it within 30 m costs half a crossing each way.
  - A crossing is at a junction when another street meets the big road there, and signalled when its point has traffic signals (`highway=traffic_signals`, `crossing=traffic_signals` or `crossing:signals=yes`). Any other ground crossing costs 50 minutes (near OSRM's limit for a turn), which the walk Worker reads as no walk.
  - A walk that follows a primary road's centre line and leaves it on the far side crosses unseen. The kerb rule covers that at the place to board.
- **The kerb rule** (boarding on the right-hand kerb in the direction of travel) is Para's own geometry on the phone, not the router's, because the map draws roads as centre lines. The walk crosses to that kerb at the nearest mapped crossing when it adds no more than about 60 m, else where it first reaches the road.
- **Hidden until the owner's OK.** The request is behind a build flag, on for staging and Previews and off for production until the owner tries the preview and approves.

## Consequences

- **ADR 0001 changes in part.** Everything the public map shows is still read from the published map, never the database. The map already sent a route report when a commuter chose to, and ADR 0017 (on its branch) adds a signed-in commuter's vote. The walk is the first request that carries a location, and the first sent without the commuter tapping anything: opening a trip sends the rounded start of the walk. So 0017's amendment to 0001, "a commuter who does not sign in sends nothing", no longer holds.
- **ADR 0004 changes in part.** A rounded start of a walk now leaves the phone on the public map too, to Para's own service only, for that one answer, and is never kept. CONTEXT.md's Routes near ("the place never leaves it") says so. The privacy policy gains a line (the plan, section 5).
- **CLAUDE.md, if the owner agrees,** names the walk beside the published map as the public map's data and as the one other read made in an effect (the plan, section 7).
- **A running cost:** about $7 a month on one `basic` instance always awake, $14 with two at 100×, or $27 on `standard-1` if the graph needs it (the plan, section 2). Before launch, about $0: the container sleeps after 10 quiet minutes (one setting, `SLEEP_AFTER`, raised to 6 hours at launch), which keeps it inside what Workers Paid includes. An attack that kept both instances busy all month would cost about $70–80; the owner's $20 budget alert reports it early.
- **A new moving part to keep:** the monthly graph build and its deploy, a Worker with a container, and a runbook for "walks are straight again". A deploy does not restart a running container, so the walk Worker restarts it on the new image itself, and the deploy's check proves it did. If any of it fails, walks fall back to the phone's own, so the page never breaks.
- **An order of merges.** `para-walk` must be deployed before the site Worker binds to it, or every site deploy fails.
- **Walks improve with OpenStreetMap.** Better mapping of paths, gates and sidewalks reaches the router at the next monthly build, with no change to Para.
- **Later, cheaply:** OSRM's `table` service could sort Routes near by real walking distance instead of a straight 400 m.
- **Staging and Previews use production's router.** A Worker with containers gets no preview addresses. A walk writes nothing, so that is safe; a change to the router is proven by its walk suite before it deploys.

## Rejected

- **An outside service** (Google, Mapbox, OSRM's public demo): the commuter's location would go to someone else, against the owner's rule, and the demo forbids heavy use.
- **Valhalla:** lighter in memory, but it walks trunk roads unless its build-time Lua is changed.
- **GraphHopper:** the cleanest rules (a custom model), but Java makes it the heaviest and slowest to start on a container that sleeps.
- **Better use of the tiles alone:** they will never hold every path and junction; that is why the spike's walks fail.
- **Para's own "walk tiles", searched on the phone:** no location would leave the phone and it would work offline, but it means writing and keeping a graph builder of our own. The owner chose the server (2026-12-19).
