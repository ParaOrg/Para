# Spike: how big the walk graph is

PR 1 of [the walking router plan](../README.md) (on branch `claude/walking-router-plan` until it merges). It measures the real graph, to pick the container's size. Nothing is deployed, and nothing billed is started.

## What it does

`.github/workflows/walk-router-spike.yml` runs `run.sh` on a GitHub runner:

1. Fetches the Philippines extract (Para's copy first) and cuts it to the map's panning box (`scripts/tiles/area.mjs`), as the landmarks build does. Then keeps only what a walk can use (`walkable.osm.pbf`).
2. Counts what the rules need: trunk ways, mapped crossings, traffic signals, sidewalks drawn as their own way, footbridges, private ways and plazas.
3. Builds the graph in OSRM's own image (v26.11.0, tag `v26.11.0-debian`), five ways:
   - `stock-full`: the stock foot profile on the whole box;
   - `stock`: the same on the walkable cut, to show the cut changes nothing but time;
   - `para`: `para-foot.lua`, the stock profile with trunk roads kept as an excludable class and private roads walkable, the graph we would ship;
   - `para-areas`: `para` with OSRM's walks across open squares on (experimental);
   - `para-cross`: `para-foot-cross.lua`, `para` with a first try at the owner's footbridges-first rule for trunk and primary roads (the plan, section 6).
4. Measures each step's time and peak memory, and the graph's size on disk.
5. Starts `osrm-routed` on each, and measures how long it takes to answer and its memory, with and without `--mmap` where it has it.
6. Runs the thirteen walks in `walks.json` (the street walk spike's seven, the owner's park case both ways, Roxas Boulevard, and across España, Taft Avenue and Quezon Avenue), with and without `exclude=trunk`, and measures how much of each runs along a trunk road.
7. Finds where each walk crosses a trunk or primary road on the ground, at a junction or mid-block, and which footbridges it uses (`crossings.mjs`), for `para` and `para-cross`.
8. Builds the image the container would run (OSRM's image and the `para` graph) and gives its size.

The results go in the run's summary and the `walk-router-spike` artifact, and are copied below.

The run's own numbers, word for word, are under [The run](#the-run): run [50422678799](https://github.com/ParaOrg/Para/actions/runs/50422678799), 2026-12-19, on the extract of 2026-12-13 (from Para's copy).

## Results

**The instance: `basic`** (1/4 vCPU, 1 GiB of memory, 4 GB of disk). That is the plan's cheaper choice: about $1 a month before launch and $7 at launch.

- **Memory.** `osrm-routed` with our graph holds 342 MiB of its own memory once loaded. Reading the graph also fills about 350 MiB of page cache, so its peak is 703 MiB. The system can give that cache back when it needs the room. 342 MiB is a third of `basic`'s 1 GiB, which leaves room for the graph to grow.
- **`--mmap on`** reads the graph from disk only as walks need it. With it, the router holds 1 MiB of its own memory and 23 MiB of cache after the ten walks, and starts in 0.5 s. We keep it off: with it off the whole graph is in memory, so no walk waits on the disk. It is the way to fit `lite` (256 MiB, about $1.70 a month always awake instead of $7). That is worth a test once the router is live, not a guess now.
- **Start.** Once the container is up, `osrm-routed` answers 1.2 s after it starts, with an empty page cache. That comes on top of Cloudflare's container start (1–3 s, Cloudflare's figure). So the plan's "keep it awake while people use it" stands.
- **Speed.** Every walk took 1–3 ms on the runner. `basic` has a quarter of a CPU, so expect a few times that. That still fits easily in the plan's 4 s timeout.
- **Building.** On the runner the whole build takes under 2 minutes, at most 1.4 GiB of memory, for each variant. A GitHub runner has room to spare (16 GB).
- **Size.** The graph is 558 MiB on disk, and the image is about 320 MiB compressed. Unpacked it is under 1 GB: the graph plus OSRM's image, which is under `basic`'s 4 GB of disk. So the plan's "graph files in the image" stands.
- **The walkable cut.** It halves the extract step (49 s → 22 s), and the graph and every walk stay the same. We keep it.

**The walks.** All ten found a walk, with every variant.

- **The owner's park case is fixed by the `para` profile.** In the Parks & Wildlife Center, the stock profile moves the start 138 m, out of the park, because the park's roads are `access=private`. Ours moves it 5 m. The walk to Quezon Avenue becomes 251 m against 207 m straight, where the stock profile gave 482 m.
- **`exclude=trunk` works.** Without it, the Port Area walk follows Bonifacio Drive for 65 m. With it, the longest stretch on a trunk road is 7 m, a crossing, and the walk is 64 m longer. The Malate walk to Roxas Boulevard drops from 38 m to 7 m. Cubao across EDSA is 6 m either way.
- **Walks across open squares (`para-areas`) changed none of the ten walks.** They need the whole box as input, which makes the extract step 2.5 times slower. Leave them off until a walk in the suite needs them.

**What the plan must take from this.**

1. **Private roads need their cost (PR 2), and one look from the owner.** The box has 89,585 private ways. With them walkable at no extra cost, the UST walk starts on Osmeña Drive, a campus road, and is 440 m (893 m with the stock profile, which keeps out). The plan's three-times cost should keep walks out of campuses and gated villages unless they start inside one. PR 2's suite has to show that, UST included.
2. **The board point is not always near a walkable way.** On Roxas Boulevard the nearest one is 61 m from the board point. That is because Roxas is a trunk road, and no sidewalk is drawn as its own way there. The plan's last step (`toStepMetres`, drawn straight) covers it. The kerb rule's 15 m shift to the right does not, on its own, so PR 2 should check the step on every trunk-road board point in the suite.
3. **Trunk roads are left out as a whole, even where a sidewalk is tagged on the road itself** (`sidewalk=both`) and not drawn as its own way. That is the owner's rule ("their mapped sidewalks"). The spike did not measure how often that happens. Where it does, walks go round, so the suite should watch for long detours.
4. **The figures in the plan stand:** `basic`, the graph in the image, monthly. No change to the cost table.

### Footbridges first (the `para-cross` variant)

Run [50426698604](https://github.com/ParaOrg/Para/actions/runs/50426698604), 2026-12-19, the same extract. It tests the owner's rule for crossing trunk and primary roads (the plan, section 6) with `para-foot-cross.lua`, and `crossings.mjs` finds each walk's ground crossings and footbridges.

- **The box:** 9,303 primary ways and 3,320 trunk ways.
  - 8,440 of these ways are one half of a dual carriageway.
  - 1,194 have their sidewalks drawn as their own ways. The stock profile drops those, and `para-cross` keeps them, excluded.
- **OSRM builds the rule.** `process_turn` sees every road's class and its length to the next junction, on both sides. The build log prints examples ("cross-debug").
  - It costs 7 s more to extract (peak 1.7 GiB) and 3 MiB more graph.
  - In memory it is 344 MiB, 2 MiB more than `para`.
  - Walks take the same 1–3 ms.
- **A turn cost has a ceiling.** OSRM keeps a turn's cost in 16 bits of tenths of a second, so at most about 54 minutes. The first try, an hour for a mid-block crossing, stopped the build. The variant uses 50 minutes.
- **The rule works where a walk goes from a street on one side to a street on the other.**
  - **Malate to Roxas Boulevard:** without the rule, the walk crosses Roxas mid-block, both halves. With it, the walk takes the Filipino-American Friendship Footbridge, 233 m longer.
  - **Taft at Vito Cruz:** without it, the walk crosses Taft's halves four times. With it, twice (once across the road), 14 m longer.
- **Footbridges the walks already took, rule or not:**
  - Araneta–Cubao, over EDSA;
  - the Frassati Link Bridge, over España;
  - the Raon Footbridge, at Quiapo.
- **The gap: a walk that steps onto the big road itself.** Two walks still cross on the ground, with no cost:
  - Taft at Vito Cruz, at the junction;
  - from the park to Elliptical Road, across Quezon Avenue. `crossings.mjs` counts one of those crossings as mid-block.

  The walk steps onto the big road's line for a few metres at the crossing. `process_turn` sees one turn at a time, and the walk being on the big road reads as "along it", not across. PR 2 has to close this, and the suite has to show it is closed. Two ways:
  1. **Cost getting onto and off a big road's line.** Half the crossing cost each way, so stepping on and off costs one crossing. A long walk along the road pays it once too, which may be fine, since these roads are unpleasant to walk.
  2. **Stop walks along primary roads' lines where their sidewalks are mapped,** as `para-cross` already does for 1,194 ways.

## The run

OSRM image: `ghcr.io/project-osrm/osrm-backend@sha256:e1929ae2818226284d7ef007329098a30851c11528ab3712bc9c8d68da78278b`. Runner: 4 CPUs, 15 GB of memory.

osrm-routed has `--mmap`: yes; `--verbosity`: yes.

### The data

Extract of 2026-12-13T00:33:21Z, from https://download.openstreetmap.fr/extracts/asia/philippines.osm.pbf. Box 120.6,13.6,121.5,15.05.

| File | Size | Nodes | Ways | Relations |
| --- | --- | --- | --- | --- |
| philippines.osm.pbf | 677 MiB | 90979228 | 14623706 | 59788 |
| box.osm.pbf | 163 MiB | 18441639 | 4052757 | 22617 |
| walkable.osm.pbf | 38 MiB | 2324276 | 501054 | 57 |

| In the box | Count |
| --- | --- |
| Trunk ways (`highway=trunk`, `trunk_link`) | 3320 |
| Crossing points (`highway=crossing`) | 17942 |
| ... of them signalled (`crossing=traffic_signals`) | 2123 |
| Traffic signals (`highway=traffic_signals`) | 2384 |
| Crossing ways (`footway=crossing`) | 5379 |
| Sidewalks drawn as their own way (`footway=sidewalk`) | 4496 |
| Footways, paths, steps, pedestrian ways | 57651 |
| ... of them bridges (footbridges) | 2368 |
| Ways closed to the public (`access=private`) | 89585 |
| Pedestrian ways mapped as areas (plazas) | 148 |

### Building the graph

Peak memory is the container's own (cgroup `memory.peak`), page cache included.

| Variant | Profile | Input | extract | partition | customize | Graph on disk |
| --- | --- | --- | --- | --- | --- | --- |
| stock-full | `/opt/foot.lua` | box.osm.pbf | 49 s, 1232 MiB | 9 s, 539 MiB | 2 s, 378 MiB | 437 MiB |
| stock | `/opt/foot.lua` | walkable.osm.pbf | 22 s, 1220 MiB | 9 s, 547 MiB | 2 s, 377 MiB | 437 MiB |
| para | `/profiles/para-foot.lua` | walkable.osm.pbf | 26 s, 1368 MiB | 11 s, 664 MiB | 4 s, 460 MiB | 558 MiB |
| para-areas | `/profiles/para-foot-areas.lua` | box.osm.pbf | 56 s, 1382 MiB | 11 s, 664 MiB | 3 s, 467 MiB | 564 MiB |

### Running it

Memory once loaded and after the walks: the container's own; anon is the process's own, file is page cache (the graph's files, read after the page cache was emptied).

| Variant | Ready in | Loaded: anon / file | Peak | Request lines logged |
| --- | --- | --- | --- | --- |
| stock-full | 950 ms | 259 / 267 MiB | 535 MiB | 0 |
| stock | 935 ms | 258 / 266 MiB | 535 MiB | 0 |
| para | 1167 ms | 342 / 350 MiB | 703 MiB | 0 |
| para, exclude | 1154 ms | 342 / 350 MiB | 703 MiB | 0 |
| para, exclude, --mmap on | 516 ms | 1 / 23 MiB | 91 MiB | 0 |
| para-areas, exclude | 1268 ms | 346 / 354 MiB | 710 MiB | 0 |

### The walks

`exclude` is `exclude=trunk` on the request. Near trunk: metres of the walk within 3 m of a trunk road's line, in all / the longest unbroken stretch (a crossing is a few metres; a walk along one is more).

| Variant | Walk | Code | Straight m | Walk m | Ends moved m | Ends snapped to | Near trunk m | Median ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| stock-full | quiapo-church-to-quezon-blvd | Ok | 283 | 453 | 18 / 16 | - / Gonzalo Puyat Street | 0 / 0 | 3.2 |
| stock-full | quiapo-church-to-rizal-ave | Ok | 223 | 261 | 18 / 2 | - / Estero Cegado | 0 / 0 | 2.6 |
| stock-full | lawton-plaza-to-villegas | Ok | 275 | 624 | 0 / 20 | Quezon Boulevard / Antonio Villegas Street | 0 / 0 | 2.2 |
| stock-full | ust-campus-to-espana | Ok | 311 | 893 | 34 / 10 | - / Padre Noval Street | 0 / 0 | 2.3 |
| stock-full | dapitan-to-lacson | Ok | 198 | 251 | 24 / 5 | Dos Castillas Street / P. Florentino Street | 0 / 0 | 1.5 |
| stock-full | port-area-to-bonifacio-drive | Ok | 331 | 1128 | 2 / 16 | 17th Street / - | 80 / 65 | 1.9 |
| stock-full | cubao-across-edsa | Ok | 346 | 596 | 23 / 25 | Malabito Street / General Araneta Avenue | 12 / 6 | 1.5 |
| stock-full | parks-and-wildlife-to-quezon-ave | Ok | 207 | 482 | 138 / 0 | - / Quezon Avenue | 0 / 0 | 1.4 |
| stock-full | parks-and-wildlife-to-elliptical-rd | Ok | 233 | 495 | 138 / 1 | - / Elliptical Road | 0 / 0 | 1.5 |
| stock-full | malate-to-roxas-blvd | Ok | 431 | 1080 | 6 / 61 | General Malvar Street / - | 45 / 38 | 1.4 |
| stock | quiapo-church-to-quezon-blvd | Ok | 283 | 453 | 18 / 16 | - / Gonzalo Puyat Street | 0 / 0 | 3.4 |
| stock | quiapo-church-to-rizal-ave | Ok | 223 | 261 | 18 / 2 | - / Estero Cegado | 0 / 0 | 2.1 |
| stock | lawton-plaza-to-villegas | Ok | 275 | 624 | 0 / 20 | Quezon Boulevard / Antonio Villegas Street | 0 / 0 | 2.2 |
| stock | ust-campus-to-espana | Ok | 311 | 893 | 34 / 10 | - / Padre Noval Street | 0 / 0 | 2.1 |
| stock | dapitan-to-lacson | Ok | 198 | 251 | 24 / 5 | Dos Castillas Street / P. Florentino Street | 0 / 0 | 1.6 |
| stock | port-area-to-bonifacio-drive | Ok | 331 | 1128 | 2 / 16 | 17th Street / - | 80 / 65 | 2.1 |
| stock | cubao-across-edsa | Ok | 346 | 596 | 23 / 25 | Malabito Street / General Araneta Avenue | 12 / 6 | 1.5 |
| stock | parks-and-wildlife-to-quezon-ave | Ok | 207 | 482 | 138 / 0 | - / Quezon Avenue | 0 / 0 | 1.2 |
| stock | parks-and-wildlife-to-elliptical-rd | Ok | 233 | 495 | 138 / 1 | - / Elliptical Road | 0 / 0 | 1.3 |
| stock | malate-to-roxas-blvd | Ok | 431 | 1080 | 6 / 61 | General Malvar Street / - | 45 / 38 | 1.3 |
| para | quiapo-church-to-quezon-blvd | Ok | 283 | 453 | 18 / 16 | - / Gonzalo Puyat Street | 0 / 0 | 4 |
| para | quiapo-church-to-rizal-ave | Ok | 223 | 261 | 18 / 2 | - / Estero Cegado | 0 / 0 | 3.1 |
| para | lawton-plaza-to-villegas | Ok | 275 | 624 | 0 / 20 | Quezon Boulevard / Antonio Villegas Street | 0 / 0 | 2 |
| para | ust-campus-to-espana | Ok | 311 | 440 | 7 / 10 | Osmeña Drive / Padre Noval Street | 0 / 0 | 1.8 |
| para | dapitan-to-lacson | Ok | 198 | 251 | 24 / 5 | Dos Castillas Street / P. Florentino Street | 0 / 0 | 1.4 |
| para | port-area-to-bonifacio-drive | Ok | 331 | 1128 | 2 / 16 | 17th Street / - | 80 / 65 | 1.8 |
| para | cubao-across-edsa | Ok | 346 | 596 | 23 / 25 | Malabito Street / General Araneta Avenue | 12 / 6 | 1.4 |
| para | parks-and-wildlife-to-quezon-ave | Ok | 207 | 251 | 5 / 0 | - / Quezon Avenue | 0 / 0 | 1.4 |
| para | parks-and-wildlife-to-elliptical-rd | Ok | 233 | 507 | 5 / 1 | - / Elliptical Road | 0 / 0 | 1.4 |
| para | malate-to-roxas-blvd | Ok | 431 | 1080 | 6 / 61 | General Malvar Street / - | 45 / 38 | 1.3 |
| para, exclude | quiapo-church-to-quezon-blvd | Ok | 283 | 453 | 18 / 16 | - / Gonzalo Puyat Street | 0 / 0 | 3.8 |
| para, exclude | quiapo-church-to-rizal-ave | Ok | 223 | 261 | 18 / 2 | - / Estero Cegado | 0 / 0 | 2.4 |
| para, exclude | lawton-plaza-to-villegas | Ok | 275 | 624 | 0 / 20 | Quezon Boulevard / Antonio Villegas Street | 0 / 0 | 2.3 |
| para, exclude | ust-campus-to-espana | Ok | 311 | 440 | 7 / 10 | Osmeña Drive / Padre Noval Street | 0 / 0 | 1.6 |
| para, exclude | dapitan-to-lacson | Ok | 198 | 251 | 24 / 5 | Dos Castillas Street / P. Florentino Street | 0 / 0 | 1.6 |
| para, exclude | port-area-to-bonifacio-drive | Ok | 331 | 1192 | 2 / 16 | 17th Street / - | 15 / 7 | 2.2 |
| para, exclude | cubao-across-edsa | Ok | 346 | 596 | 23 / 25 | Malabito Street / General Araneta Avenue | 12 / 6 | 2.2 |
| para, exclude | parks-and-wildlife-to-quezon-ave | Ok | 207 | 251 | 5 / 0 | - / Quezon Avenue | 0 / 0 | 1.5 |
| para, exclude | parks-and-wildlife-to-elliptical-rd | Ok | 233 | 507 | 5 / 1 | - / Elliptical Road | 0 / 0 | 1.4 |
| para, exclude | malate-to-roxas-blvd | Ok | 431 | 1080 | 6 / 61 | General Malvar Street / - | 14 / 7 | 1.3 |
| para, exclude, --mmap on | quiapo-church-to-quezon-blvd | Ok | 283 | 453 | 18 / 16 | - / Gonzalo Puyat Street | 0 / 0 | 4.2 |
| para, exclude, --mmap on | quiapo-church-to-rizal-ave | Ok | 223 | 261 | 18 / 2 | - / Estero Cegado | 0 / 0 | 3.9 |
| para, exclude, --mmap on | lawton-plaza-to-villegas | Ok | 275 | 624 | 0 / 20 | Quezon Boulevard / Antonio Villegas Street | 0 / 0 | 1.5 |
| para, exclude, --mmap on | ust-campus-to-espana | Ok | 311 | 440 | 7 / 10 | Osmeña Drive / Padre Noval Street | 0 / 0 | 1.2 |
| para, exclude, --mmap on | dapitan-to-lacson | Ok | 198 | 251 | 24 / 5 | Dos Castillas Street / P. Florentino Street | 0 / 0 | 1.3 |
| para, exclude, --mmap on | port-area-to-bonifacio-drive | Ok | 331 | 1192 | 2 / 16 | 17th Street / - | 15 / 7 | 1.4 |
| para, exclude, --mmap on | cubao-across-edsa | Ok | 346 | 596 | 23 / 25 | Malabito Street / General Araneta Avenue | 12 / 6 | 1.4 |
| para, exclude, --mmap on | parks-and-wildlife-to-quezon-ave | Ok | 207 | 251 | 5 / 0 | - / Quezon Avenue | 0 / 0 | 1.3 |
| para, exclude, --mmap on | parks-and-wildlife-to-elliptical-rd | Ok | 233 | 507 | 5 / 1 | - / Elliptical Road | 0 / 0 | 1.4 |
| para, exclude, --mmap on | malate-to-roxas-blvd | Ok | 431 | 1080 | 6 / 61 | General Malvar Street / - | 14 / 7 | 1.3 |
| para-areas, exclude | quiapo-church-to-quezon-blvd | Ok | 283 | 453 | 18 / 16 | - / Gonzalo Puyat Street | 0 / 0 | 3.5 |
| para-areas, exclude | quiapo-church-to-rizal-ave | Ok | 223 | 261 | 18 / 2 | - / Estero Cegado | 0 / 0 | 2.3 |
| para-areas, exclude | lawton-plaza-to-villegas | Ok | 275 | 625 | 0 / 20 | Quezon Boulevard / Antonio Villegas Street | 0 / 0 | 2.5 |
| para-areas, exclude | ust-campus-to-espana | Ok | 311 | 440 | 7 / 10 | Osmeña Drive / Padre Noval Street | 0 / 0 | 1.7 |
| para-areas, exclude | dapitan-to-lacson | Ok | 198 | 251 | 24 / 5 | Dos Castillas Street / P. Florentino Street | 0 / 0 | 1.4 |
| para-areas, exclude | port-area-to-bonifacio-drive | Ok | 331 | 1192 | 2 / 16 | 17th Street / - | 15 / 7 | 1.8 |
| para-areas, exclude | cubao-across-edsa | Ok | 346 | 596 | 23 / 25 | Malabito Street / General Araneta Avenue | 12 / 6 | 1.6 |
| para-areas, exclude | parks-and-wildlife-to-quezon-ave | Ok | 207 | 251 | 5 / 0 | - / Quezon Avenue | 0 / 0 | 1.3 |
| para-areas, exclude | parks-and-wildlife-to-elliptical-rd | Ok | 233 | 507 | 5 / 1 | - / Elliptical Road | 0 / 0 | 1.3 |
| para-areas, exclude | malate-to-roxas-blvd | Ok | 431 | 1080 | 6 / 61 | General Malvar Street / - | 14 / 7 | 1.3 |

### The image it would ship in

OSRM's image plus the `para` graph: 323 MiB as a tar, 318 MiB compressed.

The `para` graph's files:

| File | MiB |
| --- | --- |
| `graph.osrm.cell_metrics` | 63 |
| `graph.osrm.cells` | 1 |
| `graph.osrm.cnbg` | 14 |
| `graph.osrm.cnbg_to_ebg` | 14 |
| `graph.osrm.datasource_names` | 0 |
| `graph.osrm.ebg` | 82 |
| `graph.osrm.ebg_nodes` | 21 |
| `graph.osrm.edges` | 24 |
| `graph.osrm.enw` | 20 |
| `graph.osrm.fileIndex` | 47 |
| `graph.osrm.geometry` | 83 |
| `graph.osrm.icd` | 9 |
| `graph.osrm.maneuver_overrides` | 0 |
| `graph.osrm.mldgr` | 84 |
| `graph.osrm.names` | 1 |
| `graph.osrm.nbg_nodes` | 28 |
| `graph.osrm.partition` | 14 |
| `graph.osrm.properties` | 0 |
| `graph.osrm.ramIndex` | 0 |
| `graph.osrm.restrictions` | 0 |
| `graph.osrm.timestamp` | 0 |
| `graph.osrm.tld` | 0 |
| `graph.osrm.tls` | 0 |
| `graph.osrm.turn_duration_penalties` | 7 |
| `graph.osrm.turn_penalties_index` | 41 |
| `graph.osrm.turn_weight_penalties` | 7 |

