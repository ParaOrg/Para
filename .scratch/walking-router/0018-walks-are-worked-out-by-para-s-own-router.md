---
status: proposed
date: 2026-12-19
---

# Walks are worked out by Para's own router

A draft, kept beside its plan ([README.md](README.md)). The owner approved the plan on 2026-12-19. The record moves to `docs/adr/` with step 9 of the plan, as accepted, with this number unless another record has taken 0018 by then.

The "from you" view draws a commuter's walk to where they board. The phone worked it out from the basemap's own tiles ([the street walk spike](../street-walk-spike/README.md)). The owner tried it, and it failed in parks, deep inside blocks and on small paths, because the tiles keep only what a map draws. The owner then chose a router of Para's own, on Para's own server, with the commuter's location going only to it, and on 2026-12-19 approved this plan and answered its questions.

## Decision

- **OSRM, with Para's own copy of its foot profile** (`router/para-foot.lua`), over Valhalla and GraphHopper. It is the only one of the three that leaves trunk roads out as it comes, and its rules are one short file in the repo.
- **It covers the box the public map can be panned across**, the same box as the tiles (`scripts/tiles/area.mjs`).
- **It runs in a Cloudflare Container** behind a Worker of its own, `para-walk`, on the Workers Paid plan. The site Worker answers `/api/walk` and passes it on through a service binding. The graph is built monthly in GitHub Actions from Para's copy of the extract, checked against a suite of known Manila walks, and shipped inside the container's image.
- **The phone sends only what the walk needs:** the walk's start, rounded to about 20 m, and the place to board, in a POST body. Nothing is stored or logged. The phone draws the steps from the commuter's real place itself. The commuter is not asked first: a line in the privacy notice says what is sent (the owner, 2026-12-19).
- **The phone's own walk stays** as the fallback: shown first, replaced by the router's walk when it comes, and kept when the router is slow, failing or out of reach. The straight line is the last fallback.
- **A walk never goes along a trunk road.** Its separately mapped sidewalks may be walked. The profile keeps trunk roads in the graph only as a class every walk excludes, so the crossing rules can see them at a junction.
- **Footbridges first** (the owner, 2026-12-19). A walk crosses a big road, trunk or primary (EDSA, Roxas, Commonwealth, España, Taft), by a footbridge or underpass when that adds no more than about 200 m of walking. Otherwise it crosses on the ground at a junction, never mid-block. A crossing with its own traffic signals between junctions counts as a junction. Small streets are crossed directly.
  - In the profile, a ground crossing of a big road is a turn with that road on both sides of the walk. It costs the time of 200 m of walking, half for each half of a dual carriageway. A crossing with no junction within 30 m costs 50 minutes (near OSRM's limit for a turn), which the walk Worker reads as no walk.
  - A walk that follows a primary road's centre line and leaves it on the far side crosses unseen. The kerb rule covers that at the place to board.
- **The kerb rule** (boarding on the right-hand kerb in the direction of travel) is Para's own geometry on the phone, not the router's, because the map draws roads as centre lines. The walk crosses to that kerb at the nearest mapped crossing when it adds no more than about 60 m, else where it first reaches the road.

## Consequences

- **ADR 0001 changes in part.** The public map still reads the published map and never the database, but it now makes one request to a Para service: a walk. The rest of what it shows is still worked out on the phone.
- **ADR 0004 changes in part.** A rounded start of a walk now leaves the phone on the public map too, to Para's own service only, for that one answer, and is never kept. CONTEXT.md's Routes near ("the place never leaves it") says so. The privacy policy gains a line (the plan, section 5).
- **A running cost:** about $7 a month on one `basic` instance always awake, $14 with two, or $27 on `standard-1` if the graph needs it (the plan, section 2). Before launch, about $1.
- **A new moving part to keep:** the monthly graph build and its deploy, a Worker with a container, and a runbook for "walks are straight again". If any of it fails, walks fall back to the phone's own, so the page never breaks.
- **Walks improve with OpenStreetMap.** Better mapping of paths, gates and sidewalks reaches the router at the next monthly build, with no change to Para.
- **Later, cheaply:** OSRM's `table` service could sort Routes near by real walking distance instead of a straight 400 m.
- **Staging and Previews use production's router.** A Worker with containers gets no preview addresses. A walk writes nothing, so that is safe; a change to the router is proven by its walk suite before it deploys.

## Rejected

- **An outside service** (Google, Mapbox, OSRM's public demo): the commuter's location would go to someone else, against the owner's rule, and the demo forbids heavy use.
- **Valhalla:** lighter in memory, but it walks trunk roads unless its build-time Lua is changed.
- **GraphHopper:** the cleanest rules (a custom model), but Java makes it the heaviest and slowest to start on a container that sleeps.
- **Better use of the tiles alone:** they will never hold every path and junction; that is why the spike's walks fail.
- **Para's own "walk tiles", searched on the phone:** no location would leave the phone and it would work offline, but it means writing and keeping a graph builder of our own. The owner chose the server (2026-12-19).
