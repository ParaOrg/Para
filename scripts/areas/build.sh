#!/usr/bin/env bash
# Builds the area files area search would read, public/data/areas/v1/ (scripts/areas/README.md):
# an index of the cities, municipalities and barangays in the map's panning box, and one
# simplified outline per area, from OpenStreetMap's administrative boundaries. Commuters never
# reach OpenStreetMap: this runs once, here, and the app reads the files.
#
# One download: the Philippines extract, from Para's own copy at osm.para-commute.org, or else
# Geofabrik or openstreetmap.fr (scripts/osm-mirror/fetch-extract.sh), checked against its MD5.
# The boundaries are filtered from the whole extract, not the box's cut, so an area that crosses
# the box's edge keeps its whole outline; areas.mjs picks the areas whose label point is in the box.
#
# The OSM data is ODbL: the index carries the licence and the credit in its first fields, and
# each outline file the credit.
#
# Needs: curl, md5sum, Node 22 and osmium-tool (apt-get install osmium-tool), no npm dependency.
# Usage: scripts/areas/build.sh [work dir] [out dir]
#   the work dir defaults to a new temporary one, the out dir to public/data/areas/v1
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
work="${1:-$(mktemp -d)}"
out="${2:-$root/public/data/areas/v1}"
mkdir -p "$work"
download="$work/philippines.osm.pbf"

# A download already in the work dir is reused, for a rerun; its source then defaults to Geofabrik.
if [ ! -s "$download" ]; then
  EXTRACT_SOURCE="$("$root/scripts/osm-mirror/fetch-extract.sh" "$download")"
  export EXTRACT_SOURCE
fi
# Geofabrik names the data's moment as the replication timestamp; an extract may carry either.
extract_at="$(osmium fileinfo -g header.option.timestamp "$download" || true)"
if [ -z "$extract_at" ]; then
  extract_at="$(osmium fileinfo -g header.option.osmosis_replication_timestamp "$download" || true)"
fi
if [ -z "$extract_at" ]; then
  echo "The extract names no timestamp in its header." >&2
  exit 1
fi
echo "Extract of $extract_at"

osmium tags-filter --overwrite "$download" r/boundary=administrative -o "$work/boundaries.osm.pbf"
osmium export --overwrite "$work/boundaries.osm.pbf" -f geojsonseq --add-unique-id=type_id \
  -o "$work/boundaries.geojsonseq"
node --experimental-strip-types "$root/scripts/areas/areas.mjs" "$work/boundaries.geojsonseq" \
  "$extract_at" "$out"
node "$root/scripts/areas/measure.mjs" "$out"
