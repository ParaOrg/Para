import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

import { basemapCacheRules } from './scripts/node/basemap-offline.ts';
import { buildId } from './scripts/node/build-id.ts';
import { contributeWorker } from './scripts/node/contribute-worker.ts';
import { mapFileConstants } from './scripts/node/map-file-constants.ts';
import { offlineWorker } from './scripts/node/offline-worker.ts';
import { basemapPreconnect } from './scripts/node/vite-plugins/basemap-preconnect.ts';
import {
  basemapStyleEarly,
  dressingsPreload,
} from './scripts/node/vite-plugins/basemap-style-early.ts';
import { chunkModules } from './scripts/node/vite-plugins/chunk-modules.ts';
import { mapFileEarly } from './scripts/node/vite-plugins/map-file-early.ts';
import { mapLoaderInPage } from './scripts/node/vite-plugins/map-loader.ts';
import { maplibreWorkerWithThePage } from './scripts/node/vite-plugins/maplibre-worker.ts';
import { onlyTheMapHasAManifest } from './scripts/node/vite-plugins/only-the-map-has-a-manifest.ts';
import { previewPolicies } from './scripts/node/vite-plugins/preview-policies.ts';
import { servedSource } from './scripts/node/vite-plugins/served-source.ts';
import { stylesheetsFirst } from './scripts/node/vite-plugins/stylesheets-first.ts';
import { releaseMoment } from './src/features/published-map/release-day.ts';
import { whatsNewSchema } from './src/features/published-map/whats-new-schema.ts';
import { parseBasemapHost } from './src/shared/config/basemap-host.ts';

// The map file's address and the early request's name, read from map-file.ts's
// text rather than imported: Vite bundles this config before any alias exists,
// and map-file.ts reaches the rest of the app through `@/`. The same reader
// guards the build in check-build.mjs.
const { MAP_FILE_URL, EARLY_MAP_FILE } = mapFileConstants(
  readFileSync(new URL('./src/features/routes/published/map-file.ts', import.meta.url), 'utf8'),
);

// What both maps keep of the route cards (useRouteCards, RideMarks, and what only they import, as
// the open trip's stop labels, where their dots sit, and the early fetch of a trip's body): a chunk of
// their own, `route-cards`, out of `shared` (see the groups below).
const ROUTE_CARDS =
  /[\\/]src[\\/]features[\\/]routes[\\/](map[\\/](use-route-cards|route-card-slots|use-map-floats|use-trip-detail-prefetch)\.ts|map[\\/](ride-marks|station-labels|station-label)\.tsx|model[\\/]row-stops\.ts|cards[\\/](use-back-closes-cards|use-back-closes)\.ts)$/;

// What the public page fetches to show what changed: the update card (once a version waits), the
// changelog page's versions (once it is opened), and the notes' reader, list and schema both read.
// A chunk of their own, `whats-new`, out of `shared` (see the groups below): two lazy chunks
// importing those would otherwise put them in `shared`, on the page's opening.
const WHATS_NEW =
  /[\\/]src[\\/]features[\\/]published-map[\\/](waiting-update|update-card|release-notes-list|whats-new-store|fetch-whats-new|whats-new-schema|whats-new-versions|whats-new-body|release-version|changelog-versions|release-day)\.tsx?$/;

// A chunk of their own, `recording-pins`, out of `shared` (see the groups below).
const RECORDING_PINS =
  /[\\/]src[\\/]features[\\/]routes[\\/]map[\\/](round-pin|trail-(end|flag|label)-image)\.ts$/;

// What names a place by its hotspot and glosses a card, with no map: a chunk of its own, `places`, out
// of `shared` (see the groups below).
const PLACES =
  /[\\/]src[\\/]features[\\/]routes[\\/](model[\\/]hotspots\.ts$|geo[\\/](ring|near-place)\.ts$|cards[\\/](livery-card\.ts$|route-card-blob-))/;

// What two chunks import that stays out of `basics` and `shared` all the same: each has a chunk of
// its own, or comes with the lazy parts that need it (see the groups below).
const KEPT_APART =
  /[\\/]src[\\/]((app|features)[\\/](studio|contribute)[\\/]|shared[\\/]ui[\\/]turnstile|features[\\/]routes[\\/]model[\\/]beside-(source|kept)\.ts$|features[\\/]routes[\\/]published[\\/](fetch-index|ask-map-file|fetch-line|line-file-schema|fetch-footbridges|footbridge-file-schema|fetch-terminals|terminal-file-schema|area-file-schema|landmark-file-schema)\.ts$|features[\\/]routes[\\/](search[\\/]|model[\\/](place-search|area-search|typo-table|landmark-search|para-place-names|directions-at|entrance|entrances-shown|route-names|direction-row-schema|walk-words)\.ts$|map[\\/](look-at|area-outline|footbridge-layer|entry-point-layer|terminal-points|wheel-navigation|data-source-credits)\.ts$)|features[\\/]routes[\\/]cards[\\/](entrances-when-marked|entrance-(marks|sign(-image|-svg)?))\.tsx?$|features[\\/]routes[\\/]map[\\/](map-style(-rows|-switch-row)?|location-labels-row)\.tsx$|shared[\\/]ui[\\/](toast|toast-host|toast-queue|use-toast|standing-toasts)\.tsx?$|design-system[\\/]primitives[\\/](location-icon|switch)\.tsx$|features[\\/]locator[\\/]((contributor|editor)-location\.tsx|(index|location-permission)\.ts)$|shared[\\/]utils[\\/](css-duration|line-precision)\.ts$|shared[\\/]lib[\\/]query-client\.ts$|shared[\\/]hooks[\\/](use-tab-loop|use-back-layer)\.ts$|features[\\/]routes[\\/]map[\\/](hotspot-pin-images\.ts|walk-foot\.ts|(terminal|hintuan)-pin-icon\.svg\?raw)$)/;
const isKeptApart = (id: string): boolean =>
  [ROUTE_CARDS, WHATS_NEW, RECORDING_PINS, PLACES, KEPT_APART].some((group) => group.test(id));

// The parts that need no map: the design system, src/shared and the pages' stylesheets.
const BASICS =
  /[\\/]src[\\/]((design-system|shared)[\\/]|styles[\\/]global\.css)|[\\/]maplibre-gl[\\/]dist[\\/]maplibre-gl\.css$/;

// What hears a page's failures (.scratch/error-reports): a chunk of its own, `error-reports`, that
// runs before the page's other chunks (see the groups below). hosts.ts is the Worker's, which both
// sides read a host's channel with. Vite's modulepreload polyfill is with them: every page's script
// begins with it, so in `shared` it would have `shared` run first.
const ERROR_REPORTS =
  /^\0vite\/modulepreload-polyfill\.js$|[\\/](src[\\/]shared[\\/](lib[\\/]error-reports|config[\\/]report-channel)|workers[\\/]site[\\/]src[\\/]hosts)\.ts$/;

// The basemap host the offline worker caches from, read the way the app reads it
// (shared/config/env.ts). A worker is only built by `vite build`, so its mode is
// production; the same value reaches scripts/checks/check-build.mjs.
const BASEMAP_HOST = parseBasemapHost(
  loadEnv('production', process.cwd(), 'VITE_').VITE_BASEMAP_HOST,
);

// The newest release in what's new as this build ships it (the file's first: newest first), read
// as the app reads it, so a file the app would refuse fails the build. The update card shows a
// waiting version's notes only when its release is newer (WaitingUpdate).
const NEWEST_NOTES = whatsNewSchema.parse(
  JSON.parse(readFileSync(new URL('./public/whats-new.json', import.meta.url), 'utf8')),
).releases[0];

export default defineConfig({
  // The release's day and time as the Map Data Source sheet's What's new row says them ("Updated 11 Dec 2026,
  // 2:08 PM"), spelled here so the page's opening code carries no date code: the changelog's, in its
  // own chunk, is the only one.
  define: {
    __PARA_NOTES_RELEASE__: JSON.stringify(NEWEST_NOTES?.release ?? ''),
    __PARA_NOTES_UPDATED__: JSON.stringify(
      releaseMoment(NEWEST_NOTES?.date ?? '', NEWEST_NOTES?.time ?? ''),
    ),
    // The version an error report names. Read by the sender's lazy chunk alone.
    __PARA_BUILD__: JSON.stringify(buildId(fileURLToPath(new URL('.', import.meta.url)))),
  },
  plugins: [
    maplibreWorkerWithThePage(),
    react(),
    tailwindcss(),
    chunkModules(),
    mapFileEarly(MAP_FILE_URL, EARLY_MAP_FILE),
    // The public map's and the contributor page's loader, the jeepney and its words, drawn by their HTML
    // from its first paint.
    mapLoaderInPage(),
    basemapStyleEarly(),
    // The dressings' chunk, downloaded beside the script of a page that opens on a map (dressings-loader.ts).
    dressingsPreload(),
    basemapPreconnect(),
    // The public map's manifest and offline worker: dist/sw.js.
    offlineWorker(basemapCacheRules(BASEMAP_HOST)),
    onlyTheMapHasAManifest(),
    stylesheetsFirst(),
    // The contributor page's own worker, apart from the one above: dist/contribute/sw.js.
    contributeWorker(),
    // `vite preview` only: the content policies of the build's _headers, as Cloudflare sends them.
    previewPolicies(),
    // Under `npm run dev` only: which folder and commit this server serves, for the browser suites.
    servedSource(),
  ],
  resolve: {
    // `@/x` is src/x, for any import that leaves its own folder. tsconfig.json
    // (`paths`), scripts/node/ts-resolve-hook.mjs and ESLint's resolver
    // (eslint.config.js, from tsconfig) know the same alias; Storybook takes
    // it from here.
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    // Supabase's redirect allow-list names http://localhost:5173 exactly. If
    // Vite drifted to 5174 because the port was busy, every auth link would
    // silently land on the production Site URL instead. Fail loudly instead.
    port: 5173,
    strictPort: true,
    // Agents build in git worktrees inside the checkout (.claude/worktrees). Watched, each of their
    // edits and builds reloads every page this server serves, mid-suite: a browser suite then sees
    // the page load twice (commuter-test's "fetched once" check). Only the worktrees under this
    // checkout, by its own path: a server started inside a worktree still watches its own files.
    watch: { ignored: [`${fileURLToPath(new URL('./.claude/worktrees', import.meta.url))}/**`] },
  },
  build: {
    // Three front doors, one build: the public map at /, the editor at /studio/
    // and the contributors' field test at /contribute/. Each HTML file is its own
    // entry point with its own <head>.
    rolldownOptions: {
      // The studio's index.ts only passes names on. Without this, the sign-in that asks it for one
      // brings every module behind it, the whole workshop, into the page's first load.
      treeshake: {
        moduleSideEffects: [
          { test: /[\\/]features[\\/]studio[\\/]index\.ts$/, sideEffects: false },
        ],
      },
      input: {
        'public-map': 'index.html',
        studio: 'studio/index.html',
        contribute: 'contribute/index.html',
      },
      // What both pages load, in chunks named for what they are: MapLibre,
      // React, and the shared code. As one chunk, any change to src/features,
      // src/shared or src/design-system gave it a new name, and every
      // returning phone fetched MapLibre and React again with it, over a link
      // the commuter's index and tiles want too. Apart, such a deploy is our
      // own code alone. React's chunk keeps its name until React is upgraded:
      // it is CommonJS, kept whole. MapLibre's two keep theirs until it is
      // upgraded, or until our code starts or stops importing one of its
      // exports: its .mjs files have no side effects (its package.json), so
      // Rolldown keeps of them only what our code reaches. A Popup imported,
      // or the ScaleControl dropped, renames maplibre-*.js, which every
      // returning phone fetches again; importing all of MapLibre renames
      // maplibre-gl-shared-*.js too, and with it the worker's chunk, which
      // imports it by name.
      //  - maplibre-gl-shared: the code MapLibre's page and
      //    worker files share, in a chunk of its own so that the worker
      //    (maplibreWorkerWithThePage) imports it and nothing of the page.
      //    With it, Vite's preload helper (vite-preload): Vite wraps each
      //    dynamic import in a build, the worker's two too (MapLibre's
      //    importScriptInWorkers, which the app never calls), and the page's
      //    workbox-window; left to the shared group, it would bring our code
      //    and React into the worker.
      //  - maplibre: maplibre-gl.mjs, its page's JavaScript. Not its
      //    stylesheet, which stays with the pages' own
      //    (basics-*.css), ahead of global.css's safe-area overrides of its
      //    corners, which must come after it to win; and not the worker's
      //    file, which would bring it all into the worker.
      //  - react: react, react-dom and scheduler.
      //  - shared: a module goes in when two chunks import it — Rolldown
      //    counts lazy chunks as well as the two entries — so
      //    check-build.mjs, not this rule, is what proves the studio's
      //    Supabase stays out of what the public page loads. Named, so it
      //    does not take the name of one of its modules.
      // Each one's size is a guard in check-build.mjs; MapLibre is most of
      // it and is what keeps a thousand lines smooth, so the 500 kB warning
      // is answered by those guards rather than by splitting it further.
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'maplibre-gl-shared',
              test: /[\\/]node_modules[\\/]maplibre-gl[\\/]dist[\\/]maplibre-gl-shared\.mjs$/,
              priority: 3,
            },
            { name: 'vite-preload', test: /^\0vite\/preload-helper\.js$/, priority: 3 },
            {
              name: 'maplibre',
              test: /[\\/]node_modules[\\/]maplibre-gl[\\/]dist[\\/]maplibre-gl\.mjs$/,
              priority: 2,
            },
            //  - zod: the validator the published index is read with, in a chunk of
            //    its own so check-build.mjs can weigh it and `shared` stays
            //    our code alone.
            {
              name: 'zod',
              test: /[\\/]node_modules[\\/]zod[\\/]/,
              priority: 1,
            },
            {
              name: 'react',
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 1,
            },
            //  - supabase: the database client and what it brings. The studio and
            //    the contributor page both import it, so left to `shared` it
            //    would ride along on the public page, which never calls the
            //    database (check-build.mjs proves it does not).
            {
              name: 'supabase',
              test: /[\\/]node_modules[\\/](@supabase[\\/][^\\/]+|iceberg-js|tslib)[\\/]/,
              priority: 1,
            },
            //  - tanstack-query: the server state of the studio (the review queue
            //    and the Contributors map) and of the contributor page. Never
            //    loaded by the public page (check-build.mjs proves it).
            {
              name: 'tanstack-query',
              test: /[\\/]node_modules[\\/]@tanstack[\\/]/,
              priority: 1,
            },
            //  - fields: the design system's input fields. The studio and the
            //    contributor page draw most of them; the public page draws one,
            //    its place search (and a toast borrows a field's icon), so it
            //    loads this chunk too.
            {
              name: 'fields',
              test: /[\\/]src[\\/]design-system[\\/]primitives[\\/](field-frame|field-error|field-icons|text-field|text-area-field|password-field|phone-field|otp-field|select-field)\.tsx$/,
              priority: 1,
            },
            //  - error-reports: the page's reporter (ERROR_REPORTS), what listens and no more.
            //    Each page's script imports it first, so it runs ahead of React, MapLibre and
            //    `shared` and hears what fails in them; in `shared` it would come after them,
            //    and count against its budget. The scrub and the sending are a lazy chunk
            //    Rolldown names after its file, `error-report-sender`. Both are held to caps of
            //    their own (scripts/checks/build/error-reports-weight.mjs).
            { name: 'error-reports', test: ERROR_REPORTS, priority: 1 },
            //  - shared never takes the studio's or the contributor page's own
            //    modules, nor Turnstile, which only those two load: two of
            //    their chunks importing one would otherwise put it on the
            //    public page. Nor the beside stops' reader (beside-source.ts and
            //    the answers it keeps, beside-kept.ts): the studio loads it at its
            //    start and the public page with a trip's body, never on its
            //    opening. Nor the published map's fetchers: the contributor
            //    page reads them only once its map has settled (its faint
            //    routes), so in `shared` they would ride along on its opening.
            //    Left out, they are a chunk of their own that the public page
            //    opens with and the contributor page fetches later. Nor the area
            //    and landmark files' schemas, which their readers and the commuter
            //    search's recent picks both import, all lazy. Nor the
            //    toast, its host and the location drawing a location problem
            //    leads with: the public page fetches them the first time it has
            //    something to say, and in `shared` they would ride along on its
            //    opening. Nor what only the other pages or a lazy chunk draw: the
            //    design system's Switch (the Map Style card's, fetched with the
            //    card), the contributor page's locator (ContributorLocation and
            //    its permission check) and its css-duration, nor the studio's
            //    (EditorLocation), nor the locator's index.ts, which would bring
            //    both back with it: a group takes what its modules import. Nor the one
            //    QueryClient (shared/lib/query-client.ts) the studio and the
            //    contributor page make: in `shared` it brought TanStack Query
            //    onto the public page's opening, which never asks a server. Nor
            //    the hotspots' pin images and their layer, which the public map
            //    and the studio fetch once the boxes are drawn and the
            //    contributor page with its hotspots: no opening view shows a
            //    pin. Nor place search (routes/search, the place, area, landmark, Para-place and
            //    directions-at models, the typo count, look-at, the area outline):
            //    the studio imports it too, and in `shared` it would count against
            //    the public page's opening
            //    budget for code it already carried in its own chunk; apart, it
            //    is one chunk both pages load. Nor the footbridge layer and its
            //    reader (.scratch/footbridges), fetched at street level by the
            //    public map and, behind its switch, by the studio; nor the stations'
            //    entrances (their layer and signs: entry-point-layer.ts, entrance.ts,
            //    entrances-shown.ts, entrance-*), the public map's from street level in and the
            //    studio's, nor what asks for their words (entrances-when-marked.tsx) in a trip's
            //    body and the place card, both lazy, and in the hotspot's card; nor the
            //    terminals' reader and their points and layers' names (.scratch/terminals),
            //    which the establishments' chunk and the studio's dots share; nor the Map
            //    Style card's rows, which the studio's switch joins, nor the Map Data
            //    Source sheet's rows (data-source-credits.ts), which the studio's
            //    store credit shares, nor the focus loop and Back's layers
            //    (use-tab-loop.ts, use-back-layer.ts) that the contributor page and
            //    those two lazy cards hold. Nor the walked line's foot (walk-foot.ts), which the
            //    public map's walk to a route near and the contributor page's recording, both
            //    lazy, draw. Nor the wheel's
            //    pan rules (wheel-navigation.ts), the public map's trackpad and the
            //    studio's wheel both: a small chunk both pages load. Nor the
            //    editor's own route names and rows (route-names.ts,
            //    direction-row-schema.ts) or the rounding and thinning a save
            //    and the publish do (line-precision.ts): only the studio and
            //    the contributor page's upload load them. Nor how a walk is said
            //    (walk-words.ts): the public page's routes near say it, and place search and Go here, both lazy. A
            //    module lands in `shared` when two chunks import it, whichever
            //    pages they are.
            //  - contribute-core: the contributor page's client and its two error
            //    kinds, which its opening and its lazy chunks (the claim, the
            //    upload requests) both import. Left alone, Rolldown gives each a
            //    file of its own, and every file the page opens with costs it
            //    bytes against its budget (check-build.mjs); one file holds them.
            {
              name: 'contribute-core',
              test: /[\\/]src[\\/]features[\\/]contribute[\\/]api[\\/](env|contribute-config|contribute-client|require-client|upload-problem|account-problem)\.ts$/,
              priority: 1,
            },
            //  - basics: what `shared` would take that needs no map (BASICS), with the pages'
            //    stylesheet and MapLibre's ahead of it. The studio's sign-in draws with these
            //    alone: in `shared` they would bring it the map's code and MapLibre's.
            {
              name: 'basics',
              minShareCount: 2,
              priority: 1,
              test: (id: string) => BASICS.test(id) && !isKeptApart(id),
            },
            { name: 'shared', minShareCount: 2, test: (id: string) => !isKeptApart(id) },
            //  - route-cards: what the public map and the studio's Playground both keep of
            //    the route cards (ROUTE_CARDS). In `shared` they would count against the public
            //    page's opening budget for code it already carried in its own chunk, as
            //    place search would; apart, one small chunk both pages load, held to its
            //    own cap (scripts/checks/build/route-cards-weight.mjs). Below `shared`, so
            //    what they import that both pages share stays there: a group takes the
            //    modules its own import too.
            { name: 'route-cards', test: ROUTE_CARDS, priority: 0 },
            //  - whats-new: the update card and the changelog page's versions (WHATS_NEW), one
            //    lazy chunk either way in fetches. Below `shared` as route-cards is, so what they
            //    import that the page already shares (Button, the icons) stays there: above it,
            //    the group would take those too, and the page would open with this chunk.
            { name: 'whats-new', test: WHATS_NEW, priority: 0 },
            //  - places: a place's name by its hotspot and a card's gloss (PLACES), which every page
            //    draws. In `shared` they brought MapLibre to the contributor page's Save form, which
            //    must open without it: a ride is saved whether or not the map came. Above `shared`,
            //    whose own modules import them: a group takes what its modules import.
            { name: 'places', test: PLACES, priority: 1 },
            //  - recording-pins: a recording's pins and labels (RECORDING_PINS), for the contributor page's trail, lazy, and the studio's map. One file:
            //    the contributor page's opening names every file its lazy ones need.
            { name: 'recording-pins', test: RECORDING_PINS, priority: 0 },
          ],
        },
      },
    },
    chunkSizeWarningLimit: 1300,
    // .vite/manifest.json records which chunks each page loads, so
    // scripts/checks/check-build.mjs can prove the public page carries no editor.
    // public/.assetsignore keeps .vite/ off the live site.
    manifest: true,
  },
  // MapLibre spawns its worker with { type: 'module' }; emit it as an ES chunk.
  worker: { format: 'es' },
  optimizeDeps: {
    // MapLibre 6 spawns its tile worker from a sibling file resolved via
    // import.meta.url. Vite's dev pre-bundler relocates the library into
    // node_modules/.vite/deps/ without that file, so the worker 404s
    // silently, tiles never parse and the map never fires 'load'.
    // MapView also sets the worker URL explicitly; this stays as a belt.
    exclude: ['maplibre-gl'],
  },
});
