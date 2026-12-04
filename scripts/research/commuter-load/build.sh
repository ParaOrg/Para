#!/bin/sh
# The production build, with the map handed out (VITE_EXPOSE_MAP=1), source maps, and the basemap
# read from the local tiles mirror. Into the harness's own folder, never dist/.
cd /home/user/Para && VITE_EXPOSE_MAP=1 VITE_BASEMAP_HOST=https://localhost:4186 node node_modules/vite/bin/vite.js build --outDir "$(dirname "$0")/site" --emptyOutDir --sourcemap --logLevel warn
