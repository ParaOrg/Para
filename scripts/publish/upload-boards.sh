#!/usr/bin/env bash
# Uploads the signboards the publish wrote to R2 through its S3 API, each under its own name at the
# bucket's root, where the site Worker reads it (workers/site/src/signboards.ts, ADR 0016). Then
# checks that the bucket holds every one, so a run that goes on to deploy never names a board the
# site can't serve.
#
# It never deletes. A board's name is a uuid that is never reused, and an installed app or a cached
# page may still ask for one the map no longer names; keeping it costs a few kB.
#
# Usage: scripts/publish/upload-boards.sh [folder]   (default: public/data/signboards)
# Environment: SIGNBOARDS_R2_ENDPOINT, SIGNBOARDS_R2_BUCKET, AWS_ACCESS_KEY_ID,
# AWS_SECRET_ACCESS_KEY. Prints names and counts only, never the secrets.
set -euo pipefail

folder="${1:-public/data/signboards}"
for name in SIGNBOARDS_R2_ENDPOINT SIGNBOARDS_R2_BUCKET AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY; do
  if [ -z "${!name:-}" ]; then
    echo "::error::$name is not set. Nothing was uploaded."
    exit 1
  fi
done
export AWS_DEFAULT_REGION=auto
s3() { aws "$@" --endpoint-url "$SIGNBOARDS_R2_ENDPOINT"; }

# The same rule as the publish's (signboard-files.mjs, BOARD_NAME): the folder's licence and
# anything else stay out of the bucket.
BOARD_NAME='^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.svg$'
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

# Every board, every run: a few kB each. One the clean now writes differently is replaced, as the
# file in the repo was.
for name in "${boards[@]}"; do
  s3 s3 cp "$folder/$name" "s3://$SIGNBOARDS_R2_BUCKET/$name" \
    --content-type image/svg+xml --only-show-errors
done

held="$(s3 s3api list-objects-v2 --bucket "$SIGNBOARDS_R2_BUCKET" \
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
