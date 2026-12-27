---
status: accepted
date: 2026-10-27
---

# Para serves its own basemap

> Amended 2026-12-18: with the site's move to `para.ph`, the tiles host in `.env.production` is `tiles.para.ph`, and `EXTRA_ORIGINS` names `https://para.ph`. `tiles.para-commute.org` keeps answering for 3 months, then goes (`.scratch/para-ph-domain/README.md`). The rest stands.

Every commuter's map drew its streets, buildings and place names from
OpenFreeMap (`tiles.openfreemap.org`): the Monochrome, Colour and Fiord designs
are its Positron, Liberty and Fiord styles. OpenFreeMap is free, run on
donations and promises no uptime. At 100,000 commuters it was the one part of a
visit Para did not control. On 2026-10-27 the owner chose to own the tiles
(`.scratch/own-tiles/spec.md`, `ready-for-100k` 02).

Para now builds a Metro Manila extract of OpenStreetMap into one PMTiles file
every month (`.github/workflows/tiles.yml`, to zoom 14, the OpenMapTiles
schema), keeps it in Cloudflare R2, and serves it from a Worker
(`workers/tiles/`). The Worker also serves OpenFreeMap's three styles, copied
and pointed at its own tiles, sprite and glyphs.

The app reads all of it from one **basemap host**, `VITE_BASEMAP_HOST`, parsed
in `src/shared/config/env.ts`. Unset, it is OpenFreeMap. Both servers answer
`/styles/<name>`, so `basemap.ts` builds the three style addresses from the host
alone. The offline worker's two basemap rules and the page's preconnect follow
the same value (`scripts/node/basemap-offline.ts`, `vite.config.ts`), and
`scripts/checks/check-build.mjs` proves the built worker and page name the
configured host.

## Consequences

- **Staging first, `main` later.** The site's build variables are committed in
  `.env.production` (Cloudflare's build has no environment variables), so the
  value is set there on `staging` and reaches production only when the owner
  merges `staging` into `main`. Until then production keeps OpenFreeMap.
- **Going back is one line.** Remove `VITE_BASEMAP_HOST` from `.env.production`
  (or set it to `https://tiles.openfreemap.org`) and the map is OpenFreeMap's
  again, with nothing else changed. `tests/unit/basemap-host-test.mjs` proves
  the three addresses and the worker's rules are exactly what they were.
- **The custom domain (closed).** The tiles Worker answers at
  `tiles.para-commute.org`, a domain of Para's own, so Cloudflare's edge cache
  is on (on `workers.dev` it is off and every tile is an R2 read). The host in
  `.env.production` and `EXTRA_ORIGINS` in `workers/tiles/wrangler.jsonc` change
  together. The `workers.dev` address is off: the edge cache and the rate limit work
  only on a zone, and nothing pointed at it.
- **Phones keep OpenFreeMap's cached tiles** under the same cache name until
  they age out (30 days) or the 1,000-entry cap pushes them out; the first view
  on our host downloads its tiles once.
- **Credits.** The app holds the credit (`map-attribution.ts`): the corner
  keeps © OpenStreetMap contributors and the route data's ODbL line, drops
  OpenFreeMap (no longer the provider) and adds © OpenMapTiles, each with its
  link. The Worker's styles carry no source `attribution`, so nothing repeats
  them; they are served to Para's own origins only.
  The pages' maps put the Map Data Source sheet in that corner's place. The studio
  and the contributor page open it from an ⓘ on the map. The public map has no
  ⓘ: it opens with a short line of the same credits in its bottom corner, and
  the Map Style card's last row, Map data sources, opens the sheet. That is what
  OpenStreetMap's attribution guidelines allow a map that can be moved: the
  credit in sight with nothing tapped, gone after five seconds or at the
  reader's own move of the map, and findable in a menu from then on.
  OpenMapTiles' licence asks for a visible credit and does not say whether it
  may fade: the fade rests on OpenStreetMap's guidelines alone. Where the
  sheet's or the card's code can't be fetched, MapLibre's corner comes back.
- **Satellite and Terrain stay as they were.** The studio's two extra designs
  read their own providers (`studio-basemaps.ts`).
- **Tests.** The browser suites stub `tiles.openfreemap.org`, so they must run
  with OpenFreeMap as the host. Locally the dev server does, since it reads no
  `.env.production`. CI copies `.env.production` to `.env.local`, so each of its
  steps that does so then sets `VITE_BASEMAP_HOST=https://tiles.openfreemap.org`;
  the two suites that run a production build (`pwa-test`,
  `contribute-offline-test`) name OpenFreeMap in their build step as well, since
  their preview origins are not ones the tiles server allows. No suite depends
  on Para's live tiles server; the built output is checked by `check-build.mjs`
  against the committed host.
