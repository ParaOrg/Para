// The build's weight budgets and how they are measured, shared by check-build.mjs
// (which fails the build over a budget) and health.mjs (which reports the margin).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

export const FONTS_MAX_KB = 135;

/** MapLibre's worker, its own chunk, gzipped. */
export const WORKER_MAX_GZ_KB = 20;

// What both pages share, gzipped, in kB on 2026-10-05: MapLibre's page
// file 137.4 and the code it shares with its worker 134.8 (step 14; one
// chunk of 249.7 at step 12, the worker's share being in the worker then),
// React 57.6 and our shared code 41.0, 370.8 together (the one chunk it was
// weighed 348.4). Each ceiling leaves some headroom and none for another
// group's package: React in `shared` is +58, a half of MapLibre +135.
// `packages` is what the chunk may hold from node_modules, `only` the files
// it may hold; `vendor` chunks may import no chunk of ours. The locator counts
// here as both pages draw it: the public page's own chunk is that much lighter,
// its download no heavier. The Map Style card's Location Labels switch (the
// design system's Switch) is not: it comes with the card, which is fetched on
// first use (vite.config.ts, the shared group's exclusions).
// Room for the error screen the public map and the studio now show when a screen fails, for the
// travel-time estimate, ~0.3 kB gz, and for the owner's map changes of 2026-11-22: one-tap
// RouteCards and the hotspot taps behind a flag (413.977 to 414.263 kB gz), the map's controls in
// one column next (about 414.33), and for a fitted route list that shows long place names whole
// (415.02 kB gz). Place search stays out of it: what it opens is in its own lazy chunk.
// Raised to 420 by the owner for the published map's lane sides, the What's new page's way in from
// the ⓘ sheet and the route lines by mode (.scratch/route-lines-by-mode/), which staging's 416.0
// left no room for; a separate tidy looks for bytes to win back.
export const SHARED_MAX_GZ_KB = 420;
export const MAPLIBRE_FILE = (name) => new RegExp(`/node_modules/maplibre-gl/dist/${name}\\.mjs$`);
export const GROUPS = [
  {
    name: 'maplibre',
    maxGzKb: 160,
    vendor: true,
    packages: ['maplibre-gl'],
    only: MAPLIBRE_FILE('maplibre-gl'),
    holds: 'maplibre-gl.mjs alone, and imports none of our code',
  },
  {
    name: 'maplibre-gl-shared',
    maxGzKb: 160,
    vendor: true,
    packages: ['maplibre-gl'],
    only: MAPLIBRE_FILE('maplibre-gl-shared'),
    holds: 'maplibre-gl-shared.mjs alone, and imports none of our code',
  },
  {
    name: 'react',
    maxGzKb: 70,
    vendor: true,
    packages: ['react', 'react-dom', 'scheduler'],
    holds: 'react, react-dom and scheduler, none of our code, and imports none of it',
  },
  // Zod validates the published index as the public map reads it (ticket 08
  // of the restructure follow-ups, 2026-10-07): zod/mini, the tree-shakeable
  // API, since the classic one weighed 24.3 kB gzipped over these schemas.
  // Its own chunk, so its weight is read here on every build. 11, not 10:
  // zod 4.6.7, the fix for a high-severity advisory in 4.6.5, weighs 10.3 kB.
  {
    name: 'zod',
    maxGzKb: 11,
    vendor: true,
    packages: ['zod'],
    holds: 'zod alone, and imports none of our code',
  },
  // The parts that need no map: the design system, src/shared and the pages' stylesheet, with
  // maplibre-gl's own stylesheet ahead of it. Apart from `shared`, so the studio's sign-in opens
  // without the map's code. 14.8 kB gzipped on 2026-12-28.
  {
    name: 'basics',
    maxGzKb: 18,
    vendor: false,
    packages: ['maplibre-gl'],
    only: /\/src\/(design-system|shared|styles)\/|\/maplibre-gl\.css$/,
    holds: "the design system, src/shared and the pages' stylesheets alone",
  },
  // The map's code. 60.8 kB gzipped on 2026-12-28, once `basics` left it.
  {
    name: 'shared',
    maxGzKb: 66,
    vendor: false,
    packages: [],
    holds: 'our shared code and no package',
  },
];

/**
 * TanStack Query, the studio's and the contributor page's server state: a vendor chunk of its own
 * that the public page never loads, so it is not part of the budget above. 11: 10.1 kB gzipped on
 * 2026-11-02, @tanstack/query-core and react-query.
 */
export const TANSTACK_QUERY_MAX_GZ_KB = 11;

/** The bytes of every font file in dist/assets. */
export function fontBytes(dist) {
  return readdirSync(join(dist, 'assets'))
    .filter((f) => f.endsWith('.woff2'))
    .reduce((n, f) => n + statSync(join(dist, 'assets', f)).size, 0);
}

/** A group's chunk is the one Vite's manifest names after it. */
export function chunksNamed(manifest, name) {
  return Object.values(manifest).filter((c) => c.name === name && c.file.endsWith('.js'));
}

// A built file is named `<name>-<hash>.<ext>`, the hash eight characters of the file's content.
// The shared chunk lists every lazy chunk and stylesheet it may load by that name, so a change to
// any of them (one more CSS class in the studio) changes the hashes the shared chunk holds and so
// its gzipped size, by a few bytes either way. Weighing it with each hash replaced by eight
// characters worked out from the file's name instead holds what we measure to what we wrote: for
// each file a hash-like string of the same length, as hard to compress as a real one, that is the
// same in every build. Code added anywhere still weighs what it weighs.
const HASHED_FILE = /^(.+)-[\w-]{8}(\.\w+)$/;
const FILE_NAME = /(?<![\w.-])[\w.-]+-[\w-]{8}\.\w+/g;

/** Eight hash-like characters that depend only on a file's name, extension and copy number. */
function stableHash(name, extension, copy) {
  return createHash('sha256').update(`${name}${extension}#${copy}`).digest('base64url').slice(0, 8);
}

/**
 * The text with the content hash in each of the given file names replaced by one worked out from
 * the name, the same length; any other text, unlisted names included, is left as it is.
 */
export function withStableHashes(text, fileNames) {
  // Vite can name two chunks alike (two place-search-*.js); each copy gets a hash of its own, so a
  // chunk listing both does not weigh one repeated string where two random ones are.
  const copies = new Map();
  const stable = new Map();
  for (const fileName of [...fileNames].sort()) {
    const match = HASHED_FILE.exec(fileName);
    if (!match) continue;
    const [, name, extension] = match;
    const copy = copies.get(name + extension) ?? 0;
    copies.set(name + extension, copy + 1);
    stable.set(fileName, `${name}-${stableHash(name, extension, copy)}${extension}`);
  }
  return text.replace(FILE_NAME, (found) => stable.get(found) ?? found);
}

/** The gzipped size of the given files of dist/, together, each weighed with stable hashes. */
export function gzipBytes(dist, files) {
  const assets = readdirSync(join(dist, 'assets'));
  return files.reduce((n, f) => {
    const text = withStableHashes(readFileSync(join(dist, f), 'utf8'), assets);
    return n + gzipSync(text).length;
  }, 0);
}

/** Reads dist/'s manifest, or null when the app has not been built. */
export function readManifest(dist) {
  const path = join(dist, '.vite', 'manifest.json');
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
}
