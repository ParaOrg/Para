# para-tiles

Para's own map: a Cloudflare Worker that serves the vector tiles, the three base styles, the sprite and the glyphs from the R2 bucket `parapo-tiles`. The bucket keeps the product's old name, ParaPo, because an R2 bucket cannot be renamed; the Worker is `para-tiles`. It replaces `tiles.openfreemap.org` (`.scratch/own-tiles/spec.md`). The site (`wrangler.jsonc` at the repo root, `src/`) is not touched by it.

Plain TypeScript with no npm imports: Cloudflare bundles it, so nothing is added to the app's `package.json`.

## What it answers

| Request | Answer |
| --- | --- |
| `GET /{z}/{x}/{y}.pbf` | The tile, read by byte range from the PMTiles file `tiles/current.json` names, gzip as stored. `204` if the file holds no such tile, `400` for an address that is no tile. |
| `GET /styles/{positron\|liberty\|fiord}` | The original style from `assets/styles/<name>.json`, rewritten to this Worker's own address: our tiles, our sprite and glyphs, no `natural_earth` raster. The tile address carries the build, `{z}/{x}/{y}.pbf?v=<archive file>`, so tiles from a new build are new addresses in a phone's month-long tile cache, not old tiles kept next to new ones. The app refreshes its stored style in the background, so the first time it opens after a build it still asks for the old build's addresses; from the next open on it asks for the new build's. The tile route ignores the query. |
| `GET /assets/...` | A sprite or glyph file from `assets/...` in the bucket, as it is. |
| `GET /offline/v1/metro-manila.json` | What the native app's offline download needs to know about the build `tiles/current.json` names: `{ schema, file, bytes, sha256, built_at }`. `404` while that build's pointer has no SHA-256. See Offline download. |
| `GET /offline/v1/<file>` | A build's whole PMTiles file, about 80 MB, as it is, with `Range` and `If-Range`. `404` for a name that is not a build file's, or a build no longer in the bucket. |
| `GET /health` | `{ builtAt, file, tiles }` of the build the request's channel reads; `?channel=staging` shows staging's. |

**Two channels.** Staging tries a new tiles build before production does (`src/channel.ts`). A request from the staging site, a branch preview or `localhost:5173` reads the build `tiles/staging.json` names; every other request (the site's own domain, its production `workers.dev` address, the contributor app, no `Origin`) reads `tiles/current.json`. With no `staging.json`, staging reads production's build. The tiles build writes `staging.json` from `staging` and `current.json` from `main` (`.github/workflows/tiles.yml`), so a build reaches production only through a release. To put staging back on production's build, delete `staging.json` (within five minutes). A `staging.json` that cannot be read, or names a build that will not open, also leaves staging on production's build.

Bucket layout (written by the monthly build, `.scratch/own-tiles/issues/02-monthly-build-to-r2.md`; the names are in `src/keys.ts`): `tiles/current.json`, `tiles/staging.json`, `tiles/parapo-YYYY-MM-DD-<run>.pmtiles` (the archives keep the old `parapo-` prefix too, so the live file and the pruning stay as they are), `assets/styles/*.json`, `assets/sprites/...`, `assets/fonts/...`.

**Caching.** Tiles, styles and assets all go through the Cache API (a style is keyed by the build and the address it is asked on, an asset by the build and its path). Tiles: `public, max-age=86400, stale-while-revalidate=604800`, with the file's name as the ETag, so a new monthly build changes every tile's address in the cache. `current.json` is read at most every 5 minutes per Worker instance. The Cloudflare Cache API stores tiles and leaf directories, but only on a custom domain: a `workers.dev` address keeps nothing, which is one reason it is off.

**Offline download.** The native app keeps the whole map for use without a network: one file, not thousands of tiles, which the rate limit would refuse (`src/offline.ts`). What a client may rely on and must check is in [the published map's contract](../../docs/published-map-contract.md), "The offline map".

- The description is always production's build, whoever asks: staging's channel does not apply. `bytes` and `sha256` come from the pointer, where the tiles build writes them. A pointer from before it wrote the SHA-256 gives a `404` here, and everything else answers as before. `no-transform` keeps Cloudflare from compressing the JSON, which would make its ETag weak.
- Every build still in the bucket answers by its name, so a download paused over a monthly build can finish. `scripts/tiles/upload.sh` keeps three, staging's builds among them, and always the two the pointers name. The ETag is R2's own, strong, and a name is never reused.
- The file is not put in the edge cache. Cloudflare allows it (an object may be 512 MB), but this Worker's cache copy is made in memory, of which it has 128 MB, and the Cache API refuses a `206`. It would also save next to nothing: R2 charges nothing for what leaves it, and $0.36 for a million reads, two a request here. The file streams from R2 instead.
- Each request counts once against the rate limit, whatever its size.

**CORS.** Allowed: `https://para.para-ph-info.workers.dev`, `https://staging-para.para-ph-info.workers.dev`, any `https://<name>-para.para-ph-info.workers.dev` preview, `http://localhost:5173`, and the comma-separated `EXTRA_ORIGINS` in `wrangler.jsonc` (`https://para.ph`, `https://www.para-commute.org` and `https://para-commute.org`, the site's own domains: para.ph beside the old one while the site moves). An origin matches only exactly, so `https://www.para.ph` is not listed: it never serves a page, only a redirect to `https://para.ph`. A request with no `Origin` is served. Any other origin gets `403` and no CORS headers.

**Custom domain.** The Worker answers at `https://tiles.para.ph` through a Workers route on the `para.ph` zone (Domains → para.ph → Workers Routes: `tiles.para.ph/*` → `para-tiles`) and a proxied placeholder record (AAAA `tiles` `100::`), the way it was first set up on the old domain, whose custom-domain picker could not see the zone. The old `https://tiles.para-commute.org` answers the same way, on the `para-commute.org` zone, for 3 months after the move to para.ph; then its route, record and rate-limit rule are removed. That is what turns the edge cache on. These are the Worker's only addresses: `workers_dev` and `preview_urls` are `false` in `wrangler.jsonc` on purpose, because the edge cache works only on a zone.

**Rate limit.** One address may ask for 600 files a minute, tiles, styles, sprites, glyphs and the offline download together (`TILES_LIMIT` in `wrangler.jsonc`, `src/rate-limit.ts`). Past it the answer is a **429** with `Retry-After: 60`, `Cache-Control: no-store`, the CORS headers and one line of text, before the cache or the bucket is read. An IPv6 caller is counted by its /64. If the binding is missing or the limiter fails, everything is served. Cloudflare counts at each of its locations apart, and a little late, so the number is approximate. A refused request is still a Worker request, and is billed as one.

Why 600: measured on 2027-01-01 on an emulated phone against the live tiles, counting what reached the server. A first visit asks for 8 files (the style, two sprite files, three glyph ranges and two tiles), or about 30 on a large screen (`scripts/research/load-test.mjs`'s grid); 11 zooms in and out in 19 seconds for 28; a minute of fast panning for 13. The browser keeps a tile for a day, so a place seen again asks for nothing. Philippine mobile networks put many phones behind one address, so the number is for a crowd: 75 first visits, or about 15 phones each asking for 40, in the same minute from one address.

To change it, or to read how often it answers 429: `docs/operations.md`, "A commuter or a script is being refused (429)".

A Cloudflare rate-limiting rule on the `para.ph` zone (Security → WAF → Rate limiting rules) is no longer needed for this. It is the one thing that can refuse a request before the Worker runs, so it stays an option against a flood. If one exists with a lower number, it answers first.

## Deploy

1. `.github/workflows/deploy-tiles.yml` deploys the Worker from `main` whenever `workers/tiles/` changes, and a Worker Preview (`wrangler preview`) from `staging`, which has no address and only proves that the Worker uploads; "Run workflow" on `main` deploys it by hand. It runs `npx wrangler deploy` in `workers/tiles`, with the secrets `docs/operations.md` (How the site deploys) lists.
2. Cloudflare's own Workers Builds, which deployed it before, is switched off for `para-tiles` (Settings → Build).
3. The R2 binding is already in `wrangler.jsonc`: `TILES` → the bucket `parapo-tiles`. In the Worker's **Settings → Bindings** it should show as an R2 bucket. If the bucket has another name, change `bucket_name` in `wrangler.jsonc`.
4. Open `https://tiles.para.ph/health`. It answers once the first monthly build has put `tiles/current.json` in the bucket; before that it says the tiles are unavailable (`503`).
5. Check a tile is gzipped once, not twice. Take any tile address the file holds, for example Quiapo at zoom 14:
   `curl -s https://tiles.para.ph/14/13698/7520.pbf | gunzip | head -c 20`
   should print readable protobuf text (layer names such as `water`), not binary that starts `1f 8b` again. The Worker marks tiles `encodeBody: 'manual'` so Cloudflare does not compress them a second time.
6. For the tiles subdomain: the `para.ph` zone's **Workers Routes** → `tiles.para.ph/*` → `para-tiles`, plus a proxied AAAA `tiles` `100::` record (see Custom domain above). That is also what turns the edge cache on.

## Run the checks

From the repo root: `npm run test:unit` (the `tests/unit/tiles-worker-*` files), `npm run typecheck` (the Worker has its own `tsconfig.json`, WebWorker types, no DOM), `npm run lint` and `npm run format:check`.
