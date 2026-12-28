// MapLibre's worker built with the page, and the chunks both pages share
// (the cheap-phone plan, steps 12 and 14, 2026-10-05). Reads the real
// vite.config.ts: its plugin's hooks against a stand-in of Rolldown's
// context, and which of its chunk groups takes each module. The build
// itself is proved by check-build.mjs (`npm run build`): the worker's
// imports, each chunk's contents and weight, the stylesheets' order.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/maplibre-worker-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import config from '../../vite.config.ts';
import {
  MAPLIBRE_WORKER_URL,
  maplibreWorkerWithThePage,
} from '../../scripts/node/vite-plugins/maplibre-worker.ts';

const plugin = maplibreWorkerWithThePage();

test("the plugin is in the config, for a build alone, ahead of Vite's own worker plugin", () => {
  assert.ok(
    config.plugins.flat().some((p) => p?.name === plugin.name),
    'the plugin is in the config',
  );
  // Build only, so `npm run dev` keeps `?worker&url`; ahead of Vite's own.
  assert.equal(plugin.apply, 'build');
  assert.equal(plugin.enforce, 'pre');
});

test('the plugin takes that one import, and emits the worker as a chunk of the build whose URL it hands back', async () => {
  const id = plugin.resolveId(MAPLIBRE_WORKER_URL);
  assert.equal(typeof id, 'string');
  assert.ok(id.startsWith('\0'), 'a virtual module no other plugin loads');
  for (const other of [
    'maplibre-gl',
    'maplibre-gl/dist/maplibre-gl-worker.mjs',
    'maplibre-gl/dist/maplibre-gl-worker.mjs?worker',
    './worker.ts?worker&url',
  ]) {
    assert.equal(plugin.resolveId(other), null, other);
  }

  const emitted = [];
  const context = (resolved) => ({
    resolve: async (source) =>
      source === 'maplibre-gl/dist/maplibre-gl-worker.mjs' ? resolved : null,
    emitFile: (file) => {
      emitted.push(file);
      return 'ref7';
    },
  });
  const worker = { id: '/repo/node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs' };
  assert.equal(
    await plugin.load.call(context(worker), id),
    'export default import.meta.ROLLUP_FILE_URL_ref7',
  );
  assert.deepEqual(emitted, [{ type: 'chunk', id: worker.id, name: 'maplibre-gl-worker' }]);
  assert.equal(
    await plugin.load.call(context(worker), '/repo/src/features/routes/map/map-view.tsx'),
    null,
    'no other module',
  );
  assert.equal(emitted.length, 1);
  await assert.rejects(plugin.load.call(context(null), id), /maplibre-gl-worker\.mjs is missing/);
});

/**
 * The group Rolldown would put a module in by its test alone: the highest
 * priority first, the first listed of equals. Share counts are left out:
 * `shared` takes what two chunks import, its test only narrowing which.
 */
const groups = config.build.rolldownOptions.output.codeSplitting.groups;
const groupOf = (id) =>
  [...groups]
    .map((g, i) => ({ ...g, i }))
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || a.i - b.i)
    .find((g) => g.test instanceof RegExp && !g.minShareCount && g.test.test(id))?.name ?? null;

test("the worker's two imports have groups to themselves, ahead of the page's MapLibre; its own file and the stylesheet none", () => {
  const dist = (f) => `/repo/node_modules/maplibre-gl/dist/${f}`;
  assert.equal(groupOf(dist('maplibre-gl-shared.mjs')), 'maplibre-gl-shared');
  assert.equal(groupOf('\0vite/preload-helper.js'), 'vite-preload');
  assert.equal(groupOf(dist('maplibre-gl.mjs')), 'maplibre');
  // An entry of its own: in `maplibre` it would bring the page's MapLibre
  // into the worker. And the stylesheet stays with global.css's (basics-*.css).
  assert.equal(groupOf(dist('maplibre-gl-worker.mjs')), null);
  assert.equal(groupOf(dist('maplibre-gl.css')), null);
  assert.equal(groupOf(dist('maplibre-gl-worker.mjs') + '?worker&url'), null);
  assert.equal(
    groupOf('C:\\repo\\node_modules\\maplibre-gl\\dist\\maplibre-gl-shared.mjs'),
    'maplibre-gl-shared',
    'Windows paths',
  );
});

test('React has its group; our code, other packages and the runtime none', () => {
  for (const f of [
    'react/index.js',
    'react/jsx-runtime.js',
    'react-dom/client.js',
    'react-dom/cjs/react-dom.production.js',
    'scheduler/index.js',
  ]) {
    assert.equal(groupOf(`/repo/node_modules/${f}`), 'react', f);
  }
  assert.equal(groupOf('C:\\repo\\node_modules\\react-dom\\client.js'), 'react', 'Windows paths');
  for (const id of [
    '/repo/node_modules/react-is/index.js',
    '/repo/node_modules/workbox-window/build/workbox-window.prod.es5.mjs',
    '/repo/src/features/routes/map/map-view.tsx',
    '/repo/src/react/x.ts',
    '\0rolldown/runtime.js',
  ]) {
    assert.equal(groupOf(id), null, id);
  }
  const shared = groups.find((g) => g.name === 'shared');
  assert.equal(shared.minShareCount, 2);
});

test("shared and basics take what two chunks import, but never the studio's or the contributor page's own code", () => {
  const shared = groups.find((g) => g.name === 'shared');
  for (const id of [
    '/repo/src/shared/utils/geo.ts',
    '/repo/src/features/routes/map/map-view.tsx',
    '/repo/src/design-system/primitives/button.tsx',
  ]) {
    assert.equal(shared.test(id), true, id);
  }
  for (const id of [
    '/repo/src/features/studio/data/supabase.ts',
    '/repo/src/features/contribute/api/upload-contribution.ts',
    '/repo/src/app/studio/workshop.tsx',
    '/repo/src/shared/ui/turnstile.tsx',
    'C:\\repo\\src\\features\\studio\\data\\supabase.ts',
  ]) {
    assert.equal(shared.test(id), false, id);
  }
  const basics = groups.find((g) => g.name === 'basics');
  for (const [id, isBasic] of [
    ['/repo/src/design-system/primitives/button.tsx', true],
    ['/repo/src/shared/utils/cn.ts', true],
    ['/repo/node_modules/maplibre-gl/dist/maplibre-gl.css', true],
    ['/repo/node_modules/maplibre-gl/dist/maplibre-gl.mjs', false],
    ['/repo/src/features/routes/map/map-view.tsx', false],
    ['/repo/src/shared/ui/turnstile.tsx', false],
  ]) {
    assert.equal(basics.test(id), isBasic, id);
  }
  assert.equal(
    groupOf('/repo/node_modules/@tanstack/react-query/build/modern/index.js'),
    'tanstack-query',
  );
});

test('the database client has its group, so the public page never shares a chunk with it', () => {
  for (const f of [
    '@supabase/supabase-js/dist/index.mjs',
    '@supabase/auth-js/dist/module/index.js',
    '@supabase/postgrest-js/dist/index.mjs',
    'iceberg-js/dist/index.mjs',
    'tslib/tslib.es6.mjs',
  ]) {
    assert.equal(groupOf(`/repo/node_modules/${f}`), 'supabase', f);
  }
  assert.equal(
    groupOf('C:\\repo\\node_modules\\@supabase\\supabase-js\\dist\\index.mjs'),
    'supabase',
    'Windows paths',
  );
  assert.equal(groupOf('/repo/src/features/contribute/api/upload-contribution.ts'), null);
  assert.equal(groupOf('/repo/node_modules/@supabase-like/x/index.js'), null);
});
