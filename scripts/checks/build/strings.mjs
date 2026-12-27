// 2. Strings, as a second net: the public chunks may not contain words only
//    the editor has —
//      router.project-osrm.org   the route snapper
//      para.draft              the drawing-draft key
//      Sign in to save, For the editors who draw, New route, terminal or hintuan,
//      Draw the return trip
//      .supabase.co              the database's address: commuters read the
//                                published map and never call it
//    and the studio's store files (all of /data/search/ but the streets), OSM route files
//    (/data/osm-routes/) and old Para route files (/data/old-para-routes/), which only the studio
//    fetches. The street files (/data/search/v1/streets) and the area files (/data/areas/) are
//    place search's on both maps, and the contributor page names neither.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadEnv } from 'vite';

/** Cloudflare's script, at the address src/shared/ui/turnstile-script.ts loads it from. */
const TURNSTILE_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
/** The suites' Turnstile stand-in's own mark and words (tests/e2e/lib/fake-turnstile.mjs). */
const TURNSTILE_STAND_IN = ['para-e2e-turnstile-stand-in', 'Turnstile stand-in'];
/** Cloudflare's test site keys, which pass or fail every check whoever answers it. */
const TEST_SITE_KEY = /[123]x0{20}[A-F]{2}/;

const EDITOR_ONLY = [
  'router.project-osrm.org',
  'para.draft',
  'Sign in to save',
  'For the editors who draw',
  'New route, terminal or hintuan',
  'Draw the return trip',
  '.supabase.co',
];

export function proveStrings(build, check) {
  const { root, dist, walk, commuterFiles, contributeFiles, text, commuter, studio, contribute } =
    build;

  const leaked = EDITOR_ONLY.filter((s) => commuter.includes(s));
  check('public page contains no editor-only string', leaked.length === 0, leaked.join(', '));

  // The studio's store files (scripts/search/search-file.mjs, about 1.7 MB gzipped together):
  // fetched only by the studio's search, never by the public page or the contributor page. The
  // public page may name one path under /data/search/, the street files', and no other: with that
  // path taken out, its text names none. The contributor page names none at all.
  const SEARCH_FILES = '/data/search/';
  const STORE_FILES = ['/data/search/v1/overture.json', '/data/search/v1/osm.json'];
  const STREET_FILES = '/data/search/v1/streets';
  check(
    'public page names no search file but the street files, the contribute page none; the studio names the store files — the string search works',
    !commuter.replaceAll(STREET_FILES, '').includes(SEARCH_FILES) &&
      !contribute.includes(SEARCH_FILES) &&
      STORE_FILES.every((file) => studio.includes(file)),
  );

  // The street files (scripts/search/streets.mjs) and the area files (scripts/areas/): read by
  // place search on the public map and in the studio, a street file at a time as a query needs
  // it, never by the contributor page. The public page names them in a build with place search
  // on (VITE_PLACE_SEARCH), and only then: a build without it drops the search's code.
  const AREA_FILES = '/data/areas/';
  check(
    'contribute page names no area file; the studio names the street and area files — the string search works',
    !contribute.includes(AREA_FILES) &&
      studio.includes(STREET_FILES) &&
      studio.includes(AREA_FILES),
  );
  const isPlaceSearchBuilt = loadEnv('production', root, 'VITE_').VITE_PLACE_SEARCH === '1';
  check(
    isPlaceSearchBuilt
      ? 'public page names the street and area files: its place search reads them'
      : 'public page names no street or area file: place search is off in this build',
    [STREET_FILES, AREA_FILES].every((path) => commuter.includes(path) === isPlaceSearchBuilt),
  );

  // The studio's OSM route files (scripts/osm-routes/, .scratch/osm-route-start): read only by
  // "Start from OSM route", never by the public page or the contributor page.
  const OSM_ROUTE_FILES = '/data/osm-routes/';
  check(
    'public page and contribute page name no OSM route file; the studio names them — the string search works',
    !commuter.includes(OSM_ROUTE_FILES) &&
      !contribute.includes(OSM_ROUTE_FILES) &&
      studio.includes(OSM_ROUTE_FILES),
  );

  // The studio's old Para route files (scripts/old-para-routes/, .scratch/old-para-routes): read
  // only by "Start from an old Para route", never by the public page or the contributor page.
  const OLD_PARA_ROUTE_FILES = '/data/old-para-routes/';
  check(
    'public page and contribute page name no old Para route file; the studio names them — the string search works',
    !commuter.includes(OLD_PARA_ROUTE_FILES) &&
      !contribute.includes(OLD_PARA_ROUTE_FILES) &&
      studio.includes(OLD_PARA_ROUTE_FILES),
  );

  // Its own chunks, not the ones it shares with the public page, whose map reader
  // names route_variant in the published file's fields.
  const contributeOwn = text(contributeFiles.filter((f) => !commuterFiles.includes(f)));
  // The database's address is the one editor string the contributor page needs. What it may not
  // name are the studio's tables and operations.
  const STUDIO_DATA = ['route_variant', 'route_stop', 'claim_draft', 'publish_draft', 'take_down'];
  const leakedToContribute = [
    ...EDITOR_ONLY.filter((s) => s !== '.supabase.co'),
    ...STUDIO_DATA,
  ].filter((s) => contributeOwn.includes(s));
  check(
    'contribute page contains no editor-only string and names no studio table',
    leakedToContribute.length === 0,
    leakedToContribute.join(', '),
  );
  check(
    'contribute page saves through save_contribution under its own session key — the string search works',
    contribute.includes('save_contribution') && contribute.includes('para.contributor-auth'),
  );
  const studioData = STUDIO_DATA.filter((s) => !studio.includes(s));
  check(
    'studio names every studio table and operation — the string search works',
    studioData.length === 0,
    studioData.length ? 'missing: ' + studioData.join(', ') : '',
  );

  // Turnstile, Cloudflare's bot check, is the studio's sign-in's (and the
  // contributor page's first upload's): commuters never load its script.
  const TURNSTILE = 'challenges.cloudflare.com';
  check(
    'public page loads no Turnstile; the studio and the contributor page carry it — the string search works',
    !commuter.includes(TURNSTILE) && studio.includes(TURNSTILE) && contribute.includes(TURNSTILE),
  );

  // The check is Cloudflare's own: the script at its own address, none of the suites' stand-in
  // built in, and the site key the build was given. Every build checked here is production-mode
  // (vite build), the deploy's and the preview builds the suites run alike, so a Cloudflare test
  // key, in the build or in the key it was given, fails: there is no exemption.
  check(
    "the studio and the contributor page load Cloudflare's own Turnstile script, at its address",
    studio.includes(TURNSTILE_SCRIPT) && contribute.includes(TURNSTILE_SCRIPT),
  );
  const built = [...walk(dist)]
    .filter((path) => /\.(js|html|json|webmanifest)$/.test(path))
    .map((path) => readFileSync(path, 'utf8'))
    .join('\n');
  const standIn = TURNSTILE_STAND_IN.filter((s) => built.includes(s));
  check(
    'no file of the build carries the Turnstile stand-in',
    standIn.length === 0,
    standIn.join(', '),
  );
  const siteKey = loadEnv('production', root, 'VITE_').VITE_TURNSTILE_SITE_KEY ?? '';
  const testKey = TEST_SITE_KEY.exec(siteKey)?.[0] ?? TEST_SITE_KEY.exec(built)?.[0];
  check(
    'no Turnstile test key in the build or the key it was given, and the studio and contributor page carry that key',
    testKey === undefined &&
      siteKey !== '' &&
      studio.includes(siteKey) &&
      contribute.includes(siteKey),
    testKey ?? '',
  );
  // /app/ is no page: the site Worker redirects it to the map (workers/site/src/index.ts), and a
  // file there would never be served.
  check('the build has nothing under /app/', !existsSync(join(dist, 'app')));

  const missing = EDITOR_ONLY.filter((s) => !studio.includes(s));
  check(
    'studio contains every marker — the string search works',
    missing.length === 0,
    missing.length ? 'missing: ' + missing.join(', ') : '',
  );
}
