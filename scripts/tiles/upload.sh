#!/usr/bin/env bash
# Uploads a checked build to R2 through its S3 API: the tiles file, then the basemap assets, then
# the pointer last so a failed upload never points at a half file. The pointer is
# TILES_POINTER_KEY: tiles/staging.json from staging, tiles/current.json (production) from main
# (workers/tiles/README.md, "Two channels"). Keeps the last 3 builds, and always the ones the two
# pointers name.
# Usage: scripts/tiles/upload.sh <parapo-YYYY-MM-DD-RUNID.pmtiles> <pointer json> <assets dir>
# Environment: TILES_POINTER_KEY, TILES_R2_ENDPOINT, TILES_R2_BUCKET, AWS_ACCESS_KEY_ID,
# AWS_SECRET_ACCESS_KEY. Prints sizes and counts only, never the secrets.
set -euo pipefail

pmtiles="$1"
pointer="$2"
assets="$3"
pointer_key="${TILES_POINTER_KEY:-}"
POINTERS=(tiles/current.json tiles/staging.json)
KEEP=3
if [ "$pointer_key" != tiles/current.json ] && [ "$pointer_key" != tiles/staging.json ]; then
  echo "::error::TILES_POINTER_KEY is \"$pointer_key\", not tiles/current.json or tiles/staging.json. Nothing was uploaded."
  exit 1
fi
export AWS_DEFAULT_REGION=auto
s3() { aws "$@" --endpoint-url "$TILES_R2_ENDPOINT"; }

name="$(basename "$pmtiles")"
size="$(stat -c %s "$pmtiles")"
# A name is never reused: the Worker and Cloudflare's cache key tiles on it, and new bytes under an
# old name would be read at the old offsets.
existing="$(s3 s3api list-objects-v2 --bucket "$TILES_R2_BUCKET" --prefix "tiles/$name" \
  --query 'Contents[].Key' --output text)"
if [ "$existing" != "None" ] && [ -n "$existing" ]; then
  echo "::error::tiles/$name is already in the bucket. Refusing to overwrite it; nothing was changed."
  exit 1
fi
s3 s3 cp "$pmtiles" "s3://$TILES_R2_BUCKET/tiles/$name" --only-show-errors
uploaded="$(s3 s3api head-object --bucket "$TILES_R2_BUCKET" --key "tiles/$name" \
  --query ContentLength --output text)"
if [ "$uploaded" != "$size" ]; then
  echo "::error::The bucket holds $uploaded bytes of tiles/$name, the local file $size. current.json was not moved."
  exit 1
fi
echo "Uploaded tiles/$name: $uploaded bytes"

# The styles, sprite and glyphs are shared by both channels, so only a production upload replaces
# them: a staging build never changes what production draws.
if [ "$pointer_key" = tiles/current.json ]; then
  s3 s3 sync "$assets" "s3://$TILES_R2_BUCKET/assets/" --only-show-errors
  echo "Synced the assets: $(find "$assets" -type f | wc -l) files"
else
  echo "A staging upload: the assets production serves are left as they are."
fi

# The builds the pointers name before this one moves: the Worker may still be serving them.
named="$(mktemp -d)"
protected="$name"
for key in "${POINTERS[@]}"; do
  found="$(s3 s3api list-objects-v2 --bucket "$TILES_R2_BUCKET" --prefix "$key" \
    --query 'Contents[0].Key' --output text)"
  [ "$found" = "$key" ] || continue
  s3 s3 cp "s3://$TILES_R2_BUCKET/$key" "$named/$(basename "$key")" --only-show-errors
  live="$(node -e 'process.stdout.write(String(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).file))' "$named/$(basename "$key")")"
  if ! [[ "$live" =~ ^parapo-[0-9]{4}-[0-9]{2}-[0-9]{2}(-[0-9]+)?\.pmtiles$ ]]; then
    echo "::error::$key names \"$live\", which is not a build file. The pointer was not moved and nothing was deleted."
    exit 1
  fi
  protected="$protected"$'\n'"$live"
done

s3 s3 cp "$pointer" "s3://$TILES_R2_BUCKET/$pointer_key" \
  --content-type application/json --cache-control 'no-cache' --only-show-errors
echo "Moved $pointer_key to $name"

# Only now that the pointer has moved. Never the file just uploaded nor one a pointer named; of the
# rest, the newest fill the remaining slots. Names carry the date, then the run id, so a version
# sort orders them by age.
slots=$((KEEP - $(echo "$protected" | sort -u | wc -l)))
old="$(s3 s3api list-objects-v2 --bucket "$TILES_R2_BUCKET" --prefix tiles/parapo- \
  --query 'Contents[].Key' --output text | tr '\t' '\n' \
  | grep -E '^tiles/parapo-[0-9]{4}-[0-9]{2}-[0-9]{2}(-[0-9]+)?\.pmtiles$' \
  | grep -vxF -f <(echo "$protected" | sed 's|^|tiles/|') | sort -V | head -n "-$slots" || true)"
for key in $old; do
  s3 s3 rm "s3://$TILES_R2_BUCKET/$key" --only-show-errors
  echo "Deleted $key"
done
