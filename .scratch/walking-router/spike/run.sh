#!/usr/bin/env bash
# Spike only (.scratch/walking-router/README.md, PR 1): builds the walk graph for the map's panning
# box with OSRM, five ways, and measures each: input size, time and peak memory of every step, the
# graph's size on disk, osrm-routed's start time and memory once loaded, the image it would ship
# in, and the sample walks (walks.json). Writes <work>/summary.md, the logs and walks.jsonl.
# Runs in GitHub Actions (.github/workflows/walk-router-spike.yml), never on the owner's PC.
# Needs: Docker, osmium-tool, Node 22, curl. Environment: OSRM_IMAGE.
# Usage: run.sh <work dir>
set -euo pipefail

root="$(cd "$(dirname "$0")/../../.." && pwd)"
spike="$root/.scratch/walking-router/spike"
work="$1"
image="${OSRM_IMAGE:?Set OSRM_IMAGE}"
mkdir -p "$work"
cd "$work"
summary="$work/summary.md"
: > "$summary"
: > "$work/walks.jsonl"
say() { printf '%s\n' "$*" >> "$summary"; }
mib() { awk -v b="$1" 'BEGIN { printf "%.0f", b / 1048576 }'; }

docker pull -q "$image" > /dev/null
digest="$(docker image inspect --format '{{index .RepoDigests 0}}' "$image")"
say "# Walk router spike"
say ""
say "OSRM image: \`$digest\`. Runner: $(nproc) CPUs, $(free -g | awk '/Mem:/ { print $2 }') GB of memory."
say ""

# osrm-routed's own flags, for the plan: memory-mapping and how much it logs.
docker run --rm "$image" osrm-routed --help > "$work/osrm-routed-help.log" 2>&1 || true
has_mmap=no
grep -q -- '--mmap' "$work/osrm-routed-help.log" && has_mmap=yes
has_verbosity=no
grep -q -- '--verbosity' "$work/osrm-routed-help.log" && has_verbosity=yes
quiet=()
[ "$has_verbosity" = yes ] && quiet=(--verbosity WARNING)
say "osrm-routed has \`--mmap\`: $has_mmap; \`--verbosity\`: $has_verbosity."
say ""

# The extract: Para's copy first, then Geofabrik, then openstreetmap.fr, each md5-checked.
origin="$("$root/scripts/osm-mirror/fetch-extract.sh" "$work/philippines.osm.pbf" | tail -1)"
extract_at="$(osmium fileinfo -g header.option.timestamp philippines.osm.pbf || true)"
box="$(node "$root/scripts/tiles/area.mjs")"
osmium extract --overwrite -b "$box" philippines.osm.pbf -o box.osm.pbf
# What a walk can use: ways with a highway tag (and their nodes, with their tags), platforms,
# piers, ferries and car parks, as the foot profile reads them; relations for mapped plazas.
osmium tags-filter --overwrite box.osm.pbf \
  nwr/highway w/railway=platform w/public_transport=platform w/man_made=pier w/route=ferry \
  w/amenity=parking,parking_entrance \
  -o walkable.osm.pbf

count() { osmium fileinfo -e -g "data.count.$1" "$2"; }
filtered() { # <name> <input> <expression...>: a filtered copy with no referenced objects
  local name="$1" input="$2"
  shift 2
  osmium tags-filter --overwrite -R "$input" "$@" -o "$name.osm.pbf"
}
filtered trunk-only box.osm.pbf w/highway=trunk,trunk_link
filtered primary-only box.osm.pbf w/highway=primary,primary_link
filtered big-roads box.osm.pbf w/highway=trunk,trunk_link,primary,primary_link
filtered big-oneway big-roads.osm.pbf w/oneway=yes
filtered big-separate big-roads.osm.pbf w/sidewalk=separate w/sidewalk:both=separate \
  w/sidewalk:left=separate w/sidewalk:right=separate
osmium tags-filter --overwrite box.osm.pbf w/highway=trunk,trunk_link -o trunk.osm.pbf
osmium export --overwrite trunk.osm.pbf -f geojsonseq -o trunk.geojsonseq
filtered crossing-nodes box.osm.pbf n/highway=crossing
filtered signal-crossings crossing-nodes.osm.pbf n/crossing=traffic_signals
filtered signals box.osm.pbf n/highway=traffic_signals
filtered crossing-ways box.osm.pbf w/footway=crossing
filtered sidewalks box.osm.pbf w/footway=sidewalk
filtered paths box.osm.pbf w/highway=footway,path,steps,pedestrian
filtered footbridges paths.osm.pbf w/bridge=yes
filtered private box.osm.pbf w/access=private
filtered plazas box.osm.pbf w/highway=pedestrian
filtered plaza-areas plazas.osm.pbf w/area=yes

say "## The data"
say ""
say "Extract of $extract_at, from $origin. Box $box."
say ""
say "| File | Size | Nodes | Ways | Relations |"
say "| --- | --- | --- | --- | --- |"
for name in philippines box walkable; do
  file="$name.osm.pbf"
  say "| $file | $(mib "$(stat -c %s "$file")") MiB | $(count nodes "$file") | $(count ways "$file") | $(count relations "$file") |"
done
say ""
say "| In the box | Count |"
say "| --- | --- |"
say "| Trunk ways (\`highway=trunk\`, \`trunk_link\`) | $(count ways trunk-only.osm.pbf) |"
say "| Primary ways (\`highway=primary\`, \`primary_link\`) | $(count ways primary-only.osm.pbf) |"
say "| ... trunk and primary ways that are one half of a dual carriageway (\`oneway=yes\`) | $(count ways big-oneway.osm.pbf) |"
say "| ... trunk and primary ways whose sidewalks are drawn as their own ways (\`sidewalk*=separate\`) | $(count ways big-separate.osm.pbf) |"
say "| Crossing points (\`highway=crossing\`) | $(count nodes crossing-nodes.osm.pbf) |"
say "| ... of them signalled (\`crossing=traffic_signals\`) | $(count nodes signal-crossings.osm.pbf) |"
say "| Traffic signals (\`highway=traffic_signals\`) | $(count nodes signals.osm.pbf) |"
say "| Crossing ways (\`footway=crossing\`) | $(count ways crossing-ways.osm.pbf) |"
say "| Sidewalks drawn as their own way (\`footway=sidewalk\`) | $(count ways sidewalks.osm.pbf) |"
say "| Footways, paths, steps, pedestrian ways | $(count ways paths.osm.pbf) |"
say "| ... of them bridges (footbridges) | $(count ways footbridges.osm.pbf) |"
say "| Ways closed to the public (\`access=private\`) | $(count ways private.osm.pbf) |"
say "| Pedestrian ways mapped as areas (plazas) | $(count ways plaza-areas.osm.pbf) |"
say ""
rm -f philippines.osm.pbf

# One step in OSRM's image: prints "<seconds> <peak bytes>", the step's output in <log>.
step() { # <dir> <log> <command>
  local dir="$1" log="$2" command="$3" started=$SECONDS peak
  peak="$(docker run --rm -v "$dir:/data" -v "$spike:/profiles:ro" "$image" sh -c \
    "$command > /data/step.log 2>&1; status=\$?; cat /sys/fs/cgroup/memory.peak 2>/dev/null || echo 0; exit \$status")" || {
    cat "$dir/step.log" >> "$log"
    echo "::error::$command failed in $dir"
    return 1
  }
  cat "$dir/step.log" >> "$log"
  echo "$((SECONDS - started)) $peak"
}

say "## Building the graph"
say ""
say "Peak memory is the container's own (cgroup \`memory.peak\`), page cache included."
say ""
say "| Variant | Profile | Input | extract | partition | customize | Graph on disk |"
say "| --- | --- | --- | --- | --- | --- | --- |"
build() { # <variant> <profile> <input pbf>
  local variant="$1" profile="$2" input="$3" dir="$work/$1" cells=() result
  mkdir -p "$dir"
  ln -f "$work/$input" "$dir/graph.osm.pbf"
  for command in "osrm-extract -p $profile /data/graph.osm.pbf" "osrm-partition /data/graph.osrm" \
    "osrm-customize /data/graph.osrm"; do
    if ! result="$(step "$dir" "$work/$variant-build.log" "$command")"; then
      say "| $variant | \`$profile\` | $input | failed at \`${command%% *}\` (see $variant-build.log) | | | |"
      return 0
    fi
    cells+=("${result% *} s, $(mib "${result#* }") MiB")
  done
  rm -f "$dir/graph.osm.pbf" "$dir/step.log"
  say "| $variant | \`$profile\` | $input | ${cells[0]} | ${cells[1]} | ${cells[2]} | $(mib "$(du -cb "$dir"/graph.osrm* | tail -1 | cut -f1)") MiB |"
}
build stock-full /opt/foot.lua box.osm.pbf
build stock /opt/foot.lua walkable.osm.pbf
build para /profiles/para-foot.lua walkable.osm.pbf
build para-cross /profiles/para-foot-cross.lua walkable.osm.pbf
build para-areas /profiles/para-foot-areas.lua box.osm.pbf
say ""

say "## Running it"
say ""
say "Memory once loaded and after the walks: the container's own; anon is the process's own, file is page cache (the graph's files, read after the page cache was emptied)."
say ""
say "| Variant | Ready in | Loaded: anon / file | Peak | Request lines logged |"
say "| --- | --- | --- | --- | --- |"
walk_rows="$work/walk-rows.md"
: > "$walk_rows"
serve() { # <variant> <exclude: yes|no> [extra flags...]
  local variant="$1" exclude="$2" label="$1" started ready anon file peak lines
  shift 2
  [ "$exclude" = yes ] && label+=", exclude"
  [ $# -gt 0 ] && label+=", $*"
  docker rm -f routed > /dev/null 2>&1 || true
  # Empty the page cache, so the graph files the build read are charged to this container.
  sync && echo 3 | sudo tee /proc/sys/vm/drop_caches > /dev/null
  started="$(date +%s%N)"
  docker run -d --name routed -p 5000:5000 -v "$work/$variant:/data:ro" "$image" \
    osrm-routed --algorithm mld "${quiet[@]}" "$@" /data/graph.osrm > /dev/null
  ready=""
  for _ in $(seq 1 600); do
    if curl -fs -o /dev/null "http://127.0.0.1:5000/nearest/v1/foot/120.9837,14.5987"; then
      ready="$(( ($(date +%s%N) - started) / 1000000 )) ms"
      break
    fi
    sleep 0.1
  done
  if [ -z "$ready" ]; then
    docker logs routed > "$work/$variant-routed.log" 2>&1 || true
    say "| $label | did not start | - | - | - |"
    return 0
  fi
  stat_of() { docker exec routed sh -c "grep '^$1 ' /sys/fs/cgroup/memory.stat | cut -d' ' -f2"; }
  anon="$(stat_of anon)"
  file="$(stat_of file)"
  node "$spike/walks.mjs" http://127.0.0.1:5000 "$spike/walks.json" "$work/trunk.geojsonseq" \
    "$label" "$exclude" "$work/walks.jsonl" >> "$walk_rows"
  peak="$(docker exec routed cat /sys/fs/cgroup/memory.peak)"
  docker logs routed > "$work/$variant-routed.log" 2>&1 || true
  lines="$(grep -c -E 'GET|/route/' "$work/$variant-routed.log" || true)"
  say "| $label | $ready | $(mib "$anon") / $(mib "$file") MiB | $(mib "$peak") MiB | $lines |"
  docker rm -f routed > /dev/null
}
serve stock-full no
serve stock no
serve para no
serve para yes
[ "$has_mmap" = yes ] && serve para yes --mmap on
serve para-areas yes
serve para-cross yes
say ""

say "## The walks"
say ""
say "\`exclude\` is \`exclude=trunk\` on the request. Near trunk: metres of the walk within 3 m of a trunk road's line, in all / the longest unbroken stretch (a crossing is a few metres; a walk along one is more)."
say ""
say "| Variant | Walk | Code | Straight m | Walk m | Ends moved m | Ends snapped to | Near trunk m | Median ms |"
say "| --- | --- | --- | --- | --- | --- | --- | --- | --- |"
cat "$walk_rows" >> "$summary"
say ""

say "## Crossing big roads"
say ""
say "Where each walk crosses a trunk or primary road on the ground, and the footbridges it uses. A ground crossing is a node of the big road the walk passes through without walking along it; at a junction when another street meets the big road there or within 30 m along the same OpenStreetMap way, else mid-block. Seconds include the crossing cost in \`para-cross\`."
say ""
say "| Variant | Walk | Walk m | Seconds | Ground crossings of big roads | Footbridges used |"
say "| --- | --- | --- | --- | --- | --- |"
osmium add-locations-to-ways --overwrite walkable.osm.pbf -f opl -o ways.opl
node --max-old-space-size=8192 "$spike/crossings.mjs" "$work/walks.jsonl" ways.opl \
  "para, exclude" "para-cross, exclude" >> "$summary"
rm -f ways.opl
say ""

say "## The image it would ship in"
say ""
cat > "$work/para/Dockerfile" << DOCKERFILE
FROM $digest
COPY graph.osrm* /data/
EXPOSE 5000
CMD ["osrm-routed", "--algorithm", "mld", "/data/graph.osrm"]
DOCKERFILE
docker build -q -t walk-spike "$work/para" > /dev/null
size="$(docker save walk-spike | wc -c)"
packed="$(docker save walk-spike | gzip -1 | wc -c)"
say "OSRM's image plus the \`para\` graph: $(mib "$size") MiB as a tar, $(mib "$packed") MiB compressed."
say ""
say "The \`para\` graph's files:"
say ""
say "| File | MiB |"
say "| --- | --- |"
for f in "$work"/para/graph.osrm*; do say "| \`$(basename "$f")\` | $(mib "$(stat -c %s "$f")") |"; done
say ""
echo "Done: $summary"
