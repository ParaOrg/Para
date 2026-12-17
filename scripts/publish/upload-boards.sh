#!/usr/bin/env bash
# Uploads the signboards the publish wrote to R2 through its S3 API, each under its own name at the
# root of the bucket para-signboards, where the site Worker reads it (workers/site/src/signboards.ts,
# wrangler.jsonc, ADR 0016). Then checks that the bucket holds every one, so a run that goes on to
# deploy never names a board the site can't serve.
#
# It never deletes. A board's name is a uuid that is never reused, and an installed app or a cached
# page may still ask for one the map no longer names; keeping it costs a few kB.
#
# Usage: scripts/publish/upload-boards.sh [folder]   (default: public/data/signboards)
# Environment: SIGNBOARDS_R2_ENDPOINT, SIGNBOARDS_R2_ACCESS_KEY_ID, SIGNBOARDS_R2_SECRET_ACCESS_KEY.
# Prints names and counts only, never the secrets.
set -euo pipefail

# Not a secret, and the Worker names it too (wrangler.jsonc): one name, never a second copy to drift.
BUCKET=para-signboards
folder="${1:-public/data/signboards}"
for name in SIGNBOARDS_R2_ENDPOINT SIGNBOARDS_R2_ACCESS_KEY_ID SIGNBOARDS_R2_SECRET_ACCESS_KEY; do
  if [ -z "${!name:-}" ]; then
    echo "::error::$name is not set. Nothing was uploaded."
    exit 1
  fi
done
export AWS_ACCESS_KEY_ID="$SIGNBOARDS_R2_ACCESS_KEY_ID"
export AWS_SECRET_ACCESS_KEY="$SIGNBOARDS_R2_SECRET_ACCESS_KEY"
export AWS_DEFAULT_REGION=auto
s3() { aws "$@" --endpoint-url "$SIGNBOARDS_R2_ENDPOINT"; }

# The same rule as the publish's (signboard-files.mjs, BOARD_NAME): the folder's licence and
# anything else stay out of the bucket.
BOARD_NAME='^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.svg$'
if [ -n "$(find "$folder" -mindepth 2 -name '*.svg' -print -quit)" ]; then
  echo "::error::$folder has a board in a subfolder; boards sit at its top. Nothing was uploaded."
  exit 1
fi
shopt -s nullglob
boards=()
for path in "$folder"/*.svg; do
  name="$(basename "$path")"
  if ! [[ "$name" =~ $BOARD_NAME ]]; then
    echo "::error::$path is not named as a board (<uuid>.svg). Nothing was uploaded."
    exit 1
  fi
  boards+=("$name")
done
if [ "${#boards[@]}" -eq 0 ]; then
  echo "No signboards in $folder: nothing to upload."
  exit 0
fi

# Every board, every run, in one call: a few kB each. One the clean now writes differently is
# replaced, as the file in the repo was.
s3 s3 cp "$folder" "s3://$BUCKET/" --recursive --exclude '*' --include '*.svg' \
  --content-type image/svg+xml --only-show-errors

held="$(s3 s3api list-objects-v2 --bucket "$BUCKET" \
  --query 'Contents[].Key' --output text | tr '\t' '\n')"
missing=0
for name in "${boards[@]}"; do
  if ! grep -qxF "$name" <<<"$held"; then
    echo "::error::signboards/$name was uploaded but the bucket doesn't list it."
    missing=$((missing + 1))
  fi
done
if [ "$missing" -gt 0 ]; then
  echo "::error::$missing of ${#boards[@]} signboards are missing from the bucket. Stop before the map is committed."
  exit 1
fi
echo "Uploaded ${#boards[@]} signboards to R2; the bucket holds $(grep -c . <<<"$held") in all."
