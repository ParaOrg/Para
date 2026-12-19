#!/usr/bin/env bash
# Builds the walking router's graph (.scratch/walking-router/README.md, section 3; ADR 0018) from
# Para's copy of the Philippines extract, cut to the map's panning box (scripts/tiles/area.mjs)
# and to what a walk can use, with router/para-foot.lua in OSRM's pinned image. Also writes the
# walkable ways with their node locations (ways.opl), which scripts/router/check-walks.mjs reads.
# Runs in GitHub Actions, never on the owner's PC.
#
# Writes into <work>: graph/graph.osrm* (what osrm-routed serves), ways.opl, extract.txt (the
# extract's moment and origin).
# Needs: Docker, osmium-tool, Node 22, curl, md5sum.
# Usage: scripts/router/build-graph.sh <work dir>
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
work="${1:?Usage: build-graph.sh <work dir>}"
image="$(cat "$root/router/osrm-image.txt")"
mkdir -p "$work/graph"
cd "$work"

# Para's own copy first, then Geofabrik, then openstreetmap.fr, each checked against its md5.
origin="$("$root/scripts/osm-mirror/fetch-extract.sh" philippines.osm.pbf | tail -1)"
extract_at="$(osmium fileinfo -g header.option.timestamp philippines.osm.pbf || true)"
printf 'Extract of %s, from %s.\n' "$extract_at" "$origin" > extract.txt
box="$(node "$root/scripts/tiles/area.mjs")"
osmium extract --overwrite -b "$box" philippines.osm.pbf -o box.osm.pbf
rm -f philippines.osm.pbf
# What a walk can use, as the foot profile reads it: every way with a highway tag, with its
# nodes and their tags, platforms, piers, ferries and car parks. The spike found the cut changes
# no walk and halves the build (.scratch/walking-router/spike/README.md).
osmium tags-filter --overwrite box.osm.pbf \
  nwr/highway w/railway=platform w/public_transport=platform w/man_made=pier w/route=ferry \
  w/amenity=parking,parking_entrance \
  -o graph/graph.osm.pbf
rm -f box.osm.pbf
osmium add-locations-to-ways --overwrite graph/graph.osm.pbf -f opl -o ways.opl
# The halves of dual carriageways and the crossing points, which the profile reads.
node "$root/scripts/router/road-facts.mjs" ways.opl graph/road-facts.txt

docker pull -q "$image" > /dev/null
run() { docker run --rm -v "$work/graph:/data" -v "$root/router:/profiles:ro" "$image" "$@"; }
run osrm-extract -p /profiles/para-foot.lua /data/graph.osm.pbf
run osrm-partition /data/graph.osrm
run osrm-customize /data/graph.osrm
rm -f graph/graph.osm.pbf graph/road-facts.txt
echo "Built $(du -sh graph | cut -f1) of graph in $work/graph"
