// Which chunks the build writes under studio/assets/ (scripts/node/vite-plugins/studio-files.ts):
// those only the studio's page reaches, and the studio's own Web Workers. The build guard
// (scripts/checks/build/studio-files.mjs) proves the real build; this holds both to small cases.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/studio-files-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { strayInAssets, strayUnderStudio } from '../../scripts/checks/build/studio-files.mjs';
import {
  isStudioOnly,
  isStudioSource,
  modulesReachedFrom,
  workerFileName,
} from '../../scripts/node/vite-plugins/studio-files.ts';

// studio.html imports editor and, lazily, review; map.html imports map, which imports routes and,
// lazily, card; editor imports routes too.
const GRAPH = {
  'studio.html': { importedIds: ['editor'], dynamicallyImportedIds: ['review'] },
  editor: { importedIds: ['routes'], dynamicallyImportedIds: [] },
  review: { importedIds: ['review-styles.css'], dynamicallyImportedIds: [] },
  'map.html': { importedIds: ['map'], dynamicallyImportedIds: [] },
  map: { importedIds: ['routes'], dynamicallyImportedIds: ['card'] },
};
const linksOf = (id) => GRAPH[id] ?? null;

test('the walk follows static and lazy imports, and reaches the entries themselves', () => {
  assert.deepEqual([...modulesReachedFrom(['studio.html'], linksOf)].sort(), [
    'editor',
    'review',
    'review-styles.css',
    'routes',
    'studio.html',
  ]);
  assert.deepEqual([...modulesReachedFrom(['map.html'], linksOf)].sort(), [
    'card',
    'map',
    'map.html',
    'routes',
  ]);
  assert.deepEqual([...modulesReachedFrom([], linksOf)], []);
});

const studio = modulesReachedFrom(['studio.html'], linksOf);
const others = modulesReachedFrom(['map.html'], linksOf);

test('a chunk only the studio reaches is the studio’s, lazy ones and their stylesheets too', () => {
  assert.equal(isStudioOnly(['studio.html', 'editor'], studio, others), true);
  assert.equal(isStudioOnly(['review', 'review-styles.css'], studio, others), true);
});

test('a chunk another page reaches any module of stays shared', () => {
  assert.equal(isStudioOnly(['routes'], studio, others), false);
  assert.equal(isStudioOnly(['editor', 'routes'], studio, others), false);
  assert.equal(isStudioOnly(['map', 'card'], studio, others), false);
});

test('a module no entry reaches (the bundler’s runtime) decides nothing', () => {
  assert.equal(isStudioOnly(['\0rolldown/runtime.js'], studio, others), false);
  assert.equal(isStudioOnly(['\0rolldown/runtime.js', 'editor'], studio, others), true);
  assert.equal(isStudioOnly([], studio, others), false);
});

test('with no studio page in the build, nothing is the studio’s', () => {
  assert.equal(isStudioOnly(['editor'], new Set(), others), false);
});

test('a Web Worker is the studio’s when it holds the studio’s own source, on any platform', () => {
  assert.equal(
    workerFileName({ moduleIds: ['/repo/src/features/studio/maps/store-search-worker.ts'] }),
    'studio/assets/[name]-[hash].js',
  );
  assert.equal(
    workerFileName({ moduleIds: ['C:\\repo\\src\\app\\studio\\a-worker.ts'] }),
    'studio/assets/[name]-[hash].js',
  );
  assert.equal(
    workerFileName({ moduleIds: ['/repo/node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs'] }),
    'assets/[name]-[hash].js',
  );
  assert.equal(
    workerFileName({ moduleIds: ['/repo/src/features/routes/map/a-worker.ts'] }),
    'assets/[name]-[hash].js',
  );
  assert.equal(isStudioSource('/repo/src/features/studios/x.ts'), false);
});

// The build guard's two lists (scripts/checks/build/studio-files.mjs), on a made-up build.
const OTHERS_LOAD = new Set([
  'assets/shared-a.js',
  'assets/shared-a.css',
  'assets/public-map-b.js',
]);

test('assets/ keeps only what the public or the contributor page loads, and MapLibre’s worker', () => {
  assert.deepEqual(
    strayInAssets(
      [
        'assets/shared-a.js',
        'assets/shared-a.css',
        'assets/public-map-b.js',
        'assets/maplibre-gl-worker-c.js',
        'assets/font-d.woff2',
        'assets/vehicle-icons-e.svg',
        'assets/store-search-worker-f.js',
        'assets/studio-g.css',
      ],
      OTHERS_LOAD,
    ),
    ['assets/store-search-worker-f.js', 'assets/studio-g.css'],
  );
});

test('studio/assets/ keeps the studio’s own files and a worker only its chunks name', () => {
  const lists = {
    studioOnly: ['studio/assets/studio-a.js', 'studio/assets/studio-b.css'],
    othersLoad: OTHERS_LOAD,
    studioText: 'new URL("/studio/assets/store-search-worker-c.js", import.meta.url)',
    othersText: 'import "./shared-a.js"; "/studio/assets/named-by-the-map-d.js"',
  };
  assert.deepEqual(
    strayUnderStudio(
      [
        'studio/assets/studio-a.js',
        'studio/assets/studio-b.css',
        'studio/assets/store-search-worker-c.js',
        'studio/assets/named-by-the-map-d.js',
        'studio/assets/named-by-no-one-e.js',
      ],
      lists,
    ),
    ['studio/assets/named-by-the-map-d.js', 'studio/assets/named-by-no-one-e.js'],
  );
  // A file the public map loads fails there even if the studio loads it too: on para.ph the map
  // would meet the login.
  const loadedByTheMap = 'studio/assets/route-cards-f.js';
  assert.deepEqual(
    strayUnderStudio([loadedByTheMap], {
      ...lists,
      studioOnly: [loadedByTheMap],
      othersLoad: new Set([loadedByTheMap]),
    }),
    [loadedByTheMap],
  );
});
