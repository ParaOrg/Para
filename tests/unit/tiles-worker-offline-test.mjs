// The offline download (workers/tiles/src/offline.ts): the description of production's build, and
// the build's one file, whole or from where a paused download stopped.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/tiles-worker-offline-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../../workers/tiles/src/app.ts';
import { fakeBucket } from './tiles-worker-fixture.mjs';

const LIVE = 'parapo-2027-01-03-20.pmtiles';
const OLDER = 'parapo-2026-12-18-10.pmtiles';
const TRIAL = 'parapo-2027-01-04-30.pmtiles';
const SHA256 = 'ab'.repeat(32);
const DESCRIPTION = '/offline/v1/metro-manila.json';
const FILE = `/offline/v1/${LIVE}`;
const SIZE = 1000;
const BYTES = Buffer.from(Array.from({ length: SIZE }, (_, i) => i % 251));
const ETAG = `"tiles/${LIVE}@0"`;
const ctx = { waitUntil: () => {} };

const pointer = (file, fields) =>
  Buffer.from(JSON.stringify({ file, builtAt: '2027-01-03T18:09:00.000Z', tiles: 7, ...fields }));

function setup(fields = { bytes: SIZE, sha256: SHA256 }) {
  const bucket = fakeBucket(
    new Map([
      [`tiles/${LIVE}`, BYTES],
      [`tiles/${OLDER}`, Buffer.from('an older build')],
      ['tiles/current.json', pointer(LIVE, fields)],
      ['tiles/staging.json', pointer(TRIAL, { bytes: 5, sha256: 'cd'.repeat(32) })],
    ]),
  );
  globalThis.caches = undefined;
  const app = createApp();
  const get = (path, headers = {}, method = 'GET') =>
    app(new Request(`https://tiles.example${path}`, { method, headers }), { TILES: bucket }, ctx);
  return { bucket, get };
}

const bytesOf = async (response) => Buffer.from(await response.arrayBuffer());

test('the description names the live build, its size and its SHA-256', async () => {
  const { get } = setup();
  const response = await get(DESCRIPTION);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Type'), 'application/json');
  assert.equal(response.headers.get('Cache-Control'), 'public, max-age=300, no-transform');
  const etag = response.headers.get('ETag');
  assert.match(etag, /^"[0-9a-f]{64}"$/);
  assert.deepEqual(await response.json(), {
    schema: 1,
    file: LIVE,
    bytes: SIZE,
    sha256: SHA256,
    built_at: '2027-01-03T18:09:00.000Z',
  });
  assert.equal((await get(DESCRIPTION, { 'If-None-Match': etag })).status, 304);
});

test("the staging site is told of production's build too, never the one on trial", async () => {
  const { get } = setup();
  const response = await get(DESCRIPTION, { Origin: 'http://localhost:5173' });
  assert.equal((await response.json()).file, LIVE);
});

test('a build with no usable size and SHA-256 has no description, and everything else answers', async () => {
  const unusable = [
    {},
    { bytes: SIZE },
    { sha256: SHA256 },
    { bytes: 0, sha256: SHA256 },
    { bytes: '1000', sha256: SHA256 },
    { bytes: SIZE, sha256: SHA256.toUpperCase() },
  ];
  for (const fields of unusable) {
    const { get } = setup(fields);
    assert.equal((await get(DESCRIPTION)).status, 404, JSON.stringify(fields));
    assert.equal((await get(FILE)).status, 200, JSON.stringify(fields));
  }
});

test('the file is sent whole, with what a client needs to resume it', async () => {
  const { get } = setup();
  const response = await get(FILE);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Length'), String(SIZE));
  assert.equal(response.headers.get('Accept-Ranges'), 'bytes');
  assert.equal(response.headers.get('ETag'), ETAG);
  assert.equal(response.headers.get('Cache-Control'), 'public, max-age=31536000, immutable');
  assert.equal(response.headers.get('Content-Encoding'), null);
  assert.deepEqual(await bytesOf(response), BYTES);
});

test('HEAD and If-None-Match answer without reading the file', async () => {
  const { bucket, get } = setup();
  const head = await get(FILE, {}, 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('Content-Length'), String(SIZE));
  const unchanged = await get(FILE, { 'If-None-Match': ETAG, Range: 'bytes=5-' });
  assert.equal(unchanged.status, 304);
  assert.deepEqual(bucket.reads, []);
});

test('a range is a 206 with exactly the bytes asked for', async () => {
  const { get } = setup();
  const cases = [
    ['bytes=400-', 400, 999],
    ['bytes=0-0', 0, 0],
    ['bytes=10-19', 10, 19],
    ['bytes=990-5000', 990, 999],
    ['bytes=-100', 900, 999],
    ['bytes=-5000', 0, 999],
  ];
  for (const [range, first, last] of cases) {
    const response = await get(FILE, { Range: range, 'If-Range': ETAG });
    assert.equal(response.status, 206, range);
    assert.equal(response.headers.get('Content-Range'), `bytes ${first}-${last}/${SIZE}`);
    assert.equal(response.headers.get('Content-Length'), String(last - first + 1));
    assert.equal(response.headers.get('ETag'), ETAG);
    assert.deepEqual(await bytesOf(response), BYTES.subarray(first, last + 1), range);
  }
});

test('a range past the end is a 416 that says the size', async () => {
  const { get } = setup();
  for (const range of ['bytes=1000-', 'bytes=-0']) {
    const response = await get(FILE, { Range: range });
    assert.equal(response.status, 416, range);
    assert.equal(response.headers.get('Content-Range'), `bytes */${SIZE}`);
  }
});

test('a range that does not parse, or an If-Range for other bytes, gets the whole file', async () => {
  const { get } = setup();
  const whole = [
    { Range: 'bytes=9-2' },
    { Range: 'bytes=-' },
    { Range: 'items=0-5' },
    { Range: 'bytes=0-1,5-6' },
    { Range: 'bytes=400-', 'If-Range': '"another build"' },
    { Range: 'bytes=400-', 'If-Range': `W/${ETAG}` },
    { Range: 'bytes=400-', 'If-Range': 'Sun, 03 Jan 2027 18:09:00 GMT' },
  ];
  for (const headers of whole) {
    const response = await get(FILE, headers);
    assert.equal(response.status, 200, JSON.stringify(headers));
    assert.equal((await bytesOf(response)).length, SIZE);
  }
});

test('an older build still in the bucket keeps answering, so a paused download can finish', async () => {
  const { get } = setup();
  const response = await get(`/offline/v1/${OLDER}`, { Range: 'bytes=3-' });
  assert.equal(response.status, 206);
  assert.equal((await bytesOf(response)).toString(), 'older build');
});

test('a file replaced between its two reads is a 503, never other bytes under the old ETag', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { bucket, get } = setup();
  const { head } = bucket;
  bucket.head = async (key) => {
    const meta = await head(key);
    bucket.replace(key, Buffer.alloc(SIZE));
    return meta;
  };
  assert.equal((await get(FILE)).status, 503);
});

test('any other name is a 404, and the bucket is not asked for it', async () => {
  const { bucket, get } = setup();
  const names = [
    'current.json',
    'staging.json',
    '',
    'other.pmtiles',
    `x/${LIVE}`,
    `..%2Ftiles%2F${LIVE}`,
    `${LIVE}.bak`,
    `${LIVE}/`,
  ];
  for (const name of names) assert.equal((await get(`/offline/v1/${name}`)).status, 404, name);
  assert.equal((await get(`/offline/v2/${LIVE}`)).status, 404);
  assert.deepEqual([...bucket.heads, ...bucket.reads], []);
  assert.equal((await get('/offline/v1/parapo-2020-01-01-1.pmtiles')).status, 404);
});
