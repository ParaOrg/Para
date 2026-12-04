#!/bin/sh
cd "$(dirname "$0")"
run() { echo "=== $*"; timeout 3000 node run.mjs "$@" 2>&1 | grep -v "^    at" | tail -6; }
run pixel7 none 4 3
run pixel7 fast4g 4 3
run pixel7 slow4g 4 3
run pixel7 fast4g 6 3
run pixel7 slow4g 6 3
run iphone13 fast4g 4 3
run iphone13 slow4g 4 3
run pixel7 fast4g 4 3 --tap --no-offline
run pixel7 slow4g 6 3 --tap --no-offline
run iphone13 fast4g 4 2 --tap --no-offline
run pixel7 3g 6 2
run pixel7 fast4g 4 1 --profile --no-offline
run pixel7 none 1 2 --no-offline
echo MATRIX DONE
