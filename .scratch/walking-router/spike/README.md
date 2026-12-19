# Spike: how big the walk graph is

PR 1 of [the walking router plan](../README.md) (on branch `claude/walking-router-plan` until it merges). It measures the real graph, to pick the container's size. Nothing is deployed, and nothing billed is started.

## What it does

`.github/workflows/walk-router-spike.yml` runs `run.sh` on a GitHub runner:

1. Fetches the Philippines extract (Para's copy first) and cuts it to the map's panning box (`scripts/tiles/area.mjs`), as the landmarks build does. Then keeps only what a walk can use (`walkable.osm.pbf`).
2. Counts what the rules need: trunk ways, mapped crossings, traffic signals, sidewalks drawn as their own way, footbridges, private ways and plazas.
3. Builds the graph in OSRM's own image (v26.11.0, tag `v26.11.0-debian`), four ways:
   - `stock-full`: the stock foot profile on the whole box;
   - `stock`: the same on the walkable cut, to show the cut changes nothing but time;
   - `para`: `para-foot.lua`, the stock profile with trunk roads kept as an excludable class and private roads walkable, the graph we would ship;
   - `para-areas`: `para` with OSRM's walks across open squares on (experimental).
4. Measures each step's time and peak memory, and the graph's size on disk.
5. Starts `osrm-routed` on each, and measures how long it takes to answer and its memory, with and without `--mmap` where it has it.
6. Runs the ten walks in `walks.json` (the street walk spike's seven, the owner's park case both ways, and Roxas Boulevard), with and without `exclude=trunk`, and measures how much of each runs along a trunk road.
7. Builds the image the container would run (OSRM's image and the `para` graph) and gives its size.

The results go in the run's summary and the `walk-router-spike` artifact, and are copied below.

## Results

Pending the first run.
