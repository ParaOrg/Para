// Which chunks the build writes under studio/assets/ (scripts/node/vite-plugins/studio-files.ts):
// those only the studio's page reaches. scripts/checks/build/studio-files.mjs proves the real
// build; this holds the rule on a small graph.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/studio-files-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { isStudioOnly, modulesReachedFrom } from '../../scripts/node/vite-plugins/studio-files.ts';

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
