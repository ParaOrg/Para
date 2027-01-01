// What the page does when a server answers 429 (src/features/routes/published/refused.ts): how long
// it waits, the map's tiles asked for again (refused-tiles.ts), a file nobody waits on
// asked until it comes, and the offline worker's copy of a line in place of a refusal. The lines
// and the index have theirs in line-requests-test.mjs and index-drawn-first-test.mjs.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/refused-read-test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { runtimeCaches } from '../../scripts/node/offline-worker-caches.ts';
import { refusedTiles } from '../../src/features/routes/map/refused-tiles.ts';
import { fetchLine } from '../../src/features/routes/published/fetch-line.ts';
import {
  failedRead,
  fetchPatiently,
  RefusedRead,
  waitAfterRefusal,
} from '../../src/features/routes/published/refused.ts';

const settled = () => new Promise((resolve) => setImmediate(resolve));
const refusal = (headers = {}) => new Response('Too many requests.', { status: 429, headers });

test("the wait is the answer's, or a minute when it gives none that reads, spread over 15 s", (t) => {
  const random = t.mock.method(Math, 'random', () => 0);
  assert.equal(waitAfterRefusal('30'), 30_000);
  for (const unread of [null, '', '0', '-5', 'Fri, 01 Jan 2027 00:00:00 GMT']) {
    assert.equal(waitAfterRefusal(unread), 60_000, String(unread));
  }
  assert.equal(waitAfterRefusal('86400'), 300_000, 'never more than five minutes');
  random.mock.mockImplementation(() => 1);
  assert.equal(waitAfterRefusal('30'), 45_000);
});

test('only a 429 is a refusal; any other answer is a plain failure', () => {
  assert.ok(failedRead('/data/a.json', refusal()) instanceof RefusedRead);
  const failed = failedRead('/data/a.json', new Response('', { status: 500 }));
  assert.ok(!(failed instanceof RefusedRead));
  assert.equal(failed.message, '/data/a.json: HTTP 500');
});

test('a file nobody waits on is asked for until it is answered', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(Math, 'random', () => 0);
  let asked = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    asked += 1;
    return asked < 3 ? refusal({ 'retry-after': '60' }) : new Response('{}');
  });
  const read = fetchPatiently('/data/terminals.v1.json');
  for (const times of [1, 2]) {
    await settled();
    assert.equal(asked, times);
    t.mock.timers.tick(60_000);
  }
  assert.equal((await read).status, 200);
});

/** A stand-in for the map: the tiles it was asked to refresh, and its 'remove' fired by hand. */
function fakeMap(sources) {
  const refreshed = [];
  let remove = () => {};
  return {
    refreshed,
    remove: () => remove(),
    once: (_type, listener) => (remove = listener),
    getSource: (id) => (sources[id] ? { type: sources[id] } : undefined),
    refreshTiles: (source, tiles) => refreshed.push([source, tiles]),
  };
}
const tileError = (x, status = 429, sourceId = 'openmaptiles') => ({
  error: { message: `HTTP ${status}`, status },
  sourceId,
  tile: { tileID: { canonical: { z: 14, x, y: 7 } } },
});

const at = (x) => ({ z: 14, x, y: 7 });

test('each refused tile is asked for again once its own wait is over, and again if refused again', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(Math, 'random', () => 0);
  const map = fakeMap({ openmaptiles: 'vector' });
  const note = refusedTiles(map);
  note(tileError(1));
  t.mock.timers.tick(30_000);
  note(tileError(2));
  t.mock.timers.tick(30_000);
  assert.deepEqual(map.refreshed, [['openmaptiles', [at(1)]]], 'the second waits its own minute');
  t.mock.timers.tick(30_000);
  assert.deepEqual(map.refreshed[1], ['openmaptiles', [at(2)]]);
  note(tileError(2));
  t.mock.timers.tick(60_000);
  assert.deepEqual(map.refreshed[2], ['openmaptiles', [at(2)]]);
});

test('a tile refused twice, left and come back to, is asked for once, after the later wait', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(Math, 'random', () => 0);
  const map = fakeMap({ openmaptiles: 'vector' });
  const note = refusedTiles(map);
  note(tileError(1));
  t.mock.timers.tick(40_000);
  note(tileError(1));
  t.mock.timers.tick(59_999);
  assert.deepEqual(map.refreshed, []);
  t.mock.timers.tick(60_000);
  assert.equal(map.refreshed.length, 1);
});

// MapLibre throws on every frame that draws a refreshed raster tile with no texture yet.
test('a photo tile is never refreshed, nor a source since gone, another failure, or an error of no tile', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const map = fakeMap({ openmaptiles: 'vector', imagery: 'raster' });
  const note = refusedTiles(map);
  note(tileError(1, 429, 'imagery'));
  note(tileError(2, 429, 'gone'));
  note(tileError(3, 500));
  note({ error: { message: 'HTTP 429', status: 429 } });
  t.mock.timers.tick(120_000);
  assert.deepEqual(map.refreshed, []);
});

test('a map taken away asks for nothing more', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const map = fakeMap({ openmaptiles: 'vector' });
  const note = refusedTiles(map);
  note(tileError(1));
  note(tileError(2));
  map.remove();
  t.mock.timers.tick(120_000);
  assert.deepEqual(map.refreshed, []);
});

test('a refused line is not asked for again by anyone before its wait is over', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(Math, 'random', () => 0);
  let asked = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    asked += 1;
    return asked === 1
      ? refusal({ 'retry-after': '60' })
      : new Response(JSON.stringify({ schema: 2, id: 'd1', shape: null }));
  });
  await assert.rejects(fetchLine('d1'), RefusedRead);
  t.mock.timers.tick(59_999);
  await assert.rejects(fetchLine('d1'), RefusedRead);
  assert.equal(asked, 1);
  t.mock.timers.tick(1);
  assert.equal(await fetchLine('d1'), null);
  assert.equal(asked, 2);
});

test('the offline worker answers a refused line with the copy it kept, and only with a line', async (t) => {
  t.after(() => delete globalThis.caches);
  const { options } = runtimeCaches({ meta: /m/, tiles: /t/ }).find(
    (rule) => rule.options.cacheName === 'map-lines',
  );
  const { handlerWillRespond } = options.plugins.find((plugin) => plugin.handlerWillRespond);
  const request = new Request('https://para.ph/data/lines/a.json');
  const answerWith = async (copy, response) => {
    globalThis.caches = {
      open: async (name) => ({ match: async () => (name === 'map-lines' ? copy : undefined) }),
    };
    return handlerWillRespond({ request, response });
  };
  const line = new Response('{}', { headers: { 'content-type': 'application/json' } });
  const page = new Response('<html>', { headers: { 'content-type': 'text/html' } });
  const refused = refusal();
  assert.equal(await answerWith(line, refused), line);
  assert.equal(await answerWith(undefined, refused), refused, 'the page hears it, and waits');
  assert.equal(await answerWith(page, refused), refused);
  const fine = new Response('{}');
  assert.equal(await answerWith(line, fine), fine);
});
