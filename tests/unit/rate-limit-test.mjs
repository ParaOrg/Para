// The limits on one address's requests (workers/tiles/src/rate-limit.ts): the site Worker's on
// /data/ and the tiles Worker's on everything it serves. Who is counted together, the 429, what is
// never counted, and that no limiter, or a broken one, stops nobody.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/rate-limit-test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import site from '../../workers/site/src/index.ts';
import { createApp } from '../../workers/tiles/src/app.ts';
import { callerKey, RETRY_AFTER_S } from '../../workers/tiles/src/rate-limit.ts';

import { readWranglerConfig } from './fixtures/run-worker-first.mjs';

const ADDRESS = '203.0.113.7';
const BOARD = '/data/signboards/0b0f1c9e-6f0e-4b0e-9d5e-0a1b2c3d4e5f.svg';
const ctx = { waitUntil: () => {} };

/** A limiter that lets `allowed` requests through for each key, and the keys it was asked. */
function limiter(allowed = Infinity) {
  const keys = [];
  const limit = async ({ key }) => {
    keys.push(key);
    return { success: keys.filter((each) => each === key).length <= allowed };
  };
  return { keys, limit };
}
const broken = {
  limit: async () => {
    throw new Error(`no limiter for ${ADDRESS}`);
  },
};

const from = (url, headers = {}) =>
  new Request(url, { headers: { 'cf-connecting-ip': ADDRESS, ...headers } });

/** The site's Worker over files and a signboards' bucket that count their reads. */
function siteWith(DATA_LIMIT) {
  const read = [];
  const ASSETS = {
    fetch: async (request) => {
      read.push(new URL(request.url).pathname);
      return new Response('{}', { headers: { 'content-type': 'application/json' } });
    },
  };
  const SIGNBOARDS = {
    get: async (key) => {
      read.push(key);
      return null;
    },
  };
  const get = (path, host = 'para.ph') =>
    site.fetch(from(`https://${host}${path}`), { ASSETS, SIGNBOARDS, DATA_LIMIT }, ctx);
  return { read, get };
}

/** The tiles Worker over an empty bucket that counts its reads. */
function tilesWith(TILES_LIMIT) {
  const read = [];
  const TILES = {
    get: async (key) => {
      read.push(key);
      return null;
    },
  };
  const app = createApp();
  const get = (path, headers) =>
    app(
      from(`https://tiles.para.ph${path}`, headers),
      { TILES, TILES_LIMIT, EXTRA_ORIGINS: 'https://para.ph' },
      ctx,
    );
  return { read, get };
}

async function assertRefused(response) {
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('retry-after'), String(RETRY_AFTER_S));
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('etag'), null);
  assert.ok((await response.text()).length < 100);
}

test('/data/ past the limit is a 429, and the files and the signboards are not read', async () => {
  const { read, get } = siteWith(limiter(1));
  assert.equal((await get('/data/index.v6.json')).status, 200);
  for (const path of ['/data/index.v6.json', '/data/lines/a.json', BOARD]) {
    await assertRefused(await get(path));
  }
  await assertRefused(await get('/data/index.v6.json', 'www.para-commute.org'));
  assert.deepEqual(read, ['/data/index.v6.json']);
});

test('only /data/ is counted: pages, scripts and the contributor page never are', async () => {
  const data = limiter(0);
  const { get } = siteWith(data);
  for (const path of ['/', '/contribute/', '/studio/', '/assets/index-a1.js', '/database']) {
    assert.equal((await get(path)).status, 200, path);
  }
  assert.deepEqual(data.keys, []);
});

test('the tiles Worker counts tiles, styles, sprites, glyphs and the offline download together, and reads nothing past the limit', async () => {
  const tiles = limiter(0);
  const { read, get } = tilesWith(tiles);
  const paths = ['/14/13698/7520.pbf', '/styles/positron', '/assets/sprites/ofm.png'];
  const offline = ['metro-manila.json', 'parapo-2027-01-03-20.pmtiles'];
  paths.push('/assets/fonts/Noto%20Sans%20Regular/0-255.pbf');
  paths.push(...offline.map((name) => `/offline/v1/${name}`));
  for (const path of paths) {
    await assertRefused(await get(path));
  }
  assert.deepEqual(tiles.keys, Array(6).fill(ADDRESS));
  assert.deepEqual(read, []);
});

test("the map can read the tiles' 429: it carries the CORS headers, and another site's page is refused uncounted", async () => {
  const tiles = limiter(0);
  const { get } = tilesWith(tiles);
  const refused = await get('/14/13698/7520.pbf', { origin: 'https://para.ph' });
  assert.equal(refused.headers.get('access-control-allow-origin'), 'https://para.ph');
  assert.equal(refused.headers.get('vary'), 'Origin');
  assert.equal((await get('/14/1/1.pbf', { origin: 'https://evil.example' })).status, 403);
  assert.equal(tiles.keys.length, 1);
});

test('with no limiter, or one that fails, the map is served, and nothing of the caller is logged', async (t) => {
  const logged = t.mock.method(console, 'error', () => {});
  for (const limit of [undefined, broken]) {
    assert.equal((await siteWith(limit).get('/data/index.v6.json')).status, 200);
    assert.equal((await tilesWith(limit).get('/assets/none.png')).status, 503);
  }
  const lines = logged.mock.calls.map((call) => call.arguments.map(String).join(' '));
  assert.equal(lines.filter((line) => line.startsWith('rate limit:')).length, 2);
  assert.ok(lines.every((line) => !line.includes(ADDRESS)));
});

test('an IPv4 address is one caller, and so is a whole IPv6 /64', () => {
  const key = (address) => callerKey(from('https://para.ph/', { 'cf-connecting-ip': address }));
  assert.equal(key(ADDRESS), ADDRESS);
  const same = ['2001:db8:0:7::1', '2001:0DB8:0000:0007:aaaa:bbbb:cccc:dddd', '2001:db8:0:7:1::'];
  for (const address of same) assert.equal(key(address), '2001:db8:0:7', address);
  assert.equal(key('2001:db8::1'), '2001:db8:0:0');
  assert.notEqual(key('2001:db8:0:8::1'), key('2001:db8:0:7::1'));
  assert.equal(callerKey(new Request('https://para.ph/')), 'unknown');
});

test('the config: each limit has a namespace of its own across both Workers, and the window Retry-After names', () => {
  const configs = [readWranglerConfig(), readWranglerConfig('workers/tiles/wrangler.jsonc')];
  const limits = configs.flatMap((each) => [...each.ratelimits, ...each.previews.ratelimits]);
  assert.equal(new Set(limits.map((each) => each.namespace_id)).size, limits.length);
  const ours = limits.filter(({ name }) => name === 'DATA_LIMIT' || name === 'TILES_LIMIT');
  assert.equal(ours.length, 4, 'production and the Previews, of each Worker');
  for (const { simple } of ours) assert.equal(simple.period, RETRY_AFTER_S);
});
