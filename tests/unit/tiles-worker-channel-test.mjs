// The tiles Worker's two channels (workers/tiles/src/channel.ts): the staging site and the branch
// previews read the build tiles/staging.json names, everything else tiles/current.json; with no
// staging.json, staging reads production's build.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/tiles-worker-channel-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../../workers/tiles/src/app.ts';
import { channelFor } from '../../workers/tiles/src/channel.ts';
import { buildPmtiles, fakeBucket } from './tiles-worker-fixture.mjs';

const LIVE = 'parapo-2026-12-04-1.pmtiles';
const TRIAL = 'parapo-2026-12-05-2.pmtiles';
const TILES = [
  [0, 0, 0],
  [3, 2, 3],
];
const STAGING = 'https://staging-para.para-ph-info.workers.dev';
const PREVIEW = 'https://claude-tiles-para.para-ph-info.workers.dev';
const PRODUCTION = 'https://www.para-commute.org';
const ctx = { waitUntil: () => {} };

const STYLE = {
  version: 8,
  sources: { openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
  layers: [{ id: 'water', type: 'fill', source: 'openmaptiles', 'source-layer': 'water' }],
};
const pointer = (file) =>
  Buffer.from(JSON.stringify({ file, builtAt: '2026-12-05T01:00:00Z', bytes: 1, tiles: 2 }));

function setup({ withStaging = true } = {}) {
  const files = new Map([
    [`tiles/${LIVE}`, buildPmtiles(TILES)],
    [`tiles/${TRIAL}`, buildPmtiles(TILES.map(([z, x, y]) => [z, x, y, `trial ${z}/${x}/${y}`]))],
    ['tiles/current.json', pointer(LIVE)],
    ['assets/styles/positron.json', Buffer.from(JSON.stringify(STYLE))],
  ]);
  if (withStaging) files.set('tiles/staging.json', pointer(TRIAL));
  globalThis.caches = undefined;
  const bucket = fakeBucket(files);
  const app = createApp();
  const get = (path, origin) =>
    app(
      new Request(`https://tiles.example${path}`, { headers: origin ? { Origin: origin } : {} }),
      { TILES: bucket, EXTRA_ORIGINS: PRODUCTION },
      ctx,
    );
  return { bucket, get };
}

test('the staging site, branch previews and local dev are staging; the rest is production', () => {
  for (const origin of [STAGING, PREVIEW, 'http://localhost:5173']) {
    assert.equal(channelFor(origin), 'staging', origin);
  }
  for (const origin of [PRODUCTION, 'https://para.para-ph-info.workers.dev', 'https://localhost']) {
    assert.equal(channelFor(origin), 'production', origin);
  }
  assert.equal(channelFor(null), 'production');
});

test('staging gets staging.json’s build; production keeps current.json’s', async () => {
  const { get } = setup();
  const staged = await get('/3/2/3.pbf', STAGING);
  const live = await get('/3/2/3.pbf', PRODUCTION);
  assert.equal(staged.headers.get('ETag'), `"${TRIAL}"`);
  assert.equal(live.headers.get('ETag'), `"${LIVE}"`);
  assert.equal((await get('/3/2/3.pbf')).headers.get('ETag'), `"${LIVE}"`, 'no Origin');
  assert.equal((await get('/3/2/3.pbf', PREVIEW)).headers.get('ETag'), `"${TRIAL}"`);
});

test('each channel’s style points at its own build', async () => {
  const { get } = setup();
  const tilesOf = async (origin) =>
    (await (await get('/styles/positron', origin)).json()).sources.openmaptiles.tiles[0];
  assert.match(await tilesOf(STAGING), new RegExp(`v=${TRIAL}$`));
  assert.match(await tilesOf(PRODUCTION), new RegExp(`v=${LIVE}$`));
});

test('health shows production, or staging with ?channel=staging', async () => {
  const { get } = setup();
  assert.equal((await (await get('/health')).json()).file, LIVE);
  assert.equal((await (await get('/health?channel=staging')).json()).file, TRIAL);
});

test('with no staging.json, staging reads production’s build and asks R2 once', async () => {
  const { get, bucket } = setup({ withStaging: false });
  for (let i = 0; i < 3; i += 1) {
    assert.equal((await get('/3/2/3.pbf', STAGING)).headers.get('ETag'), `"${LIVE}"`);
  }
  assert.equal(bucket.reads.filter((key) => key === 'tiles/staging.json').length, 1);
});

test('a staging pointer that cannot be read or opened leaves staging on production’s build', async () => {
  const broken = setup();
  broken.bucket.files.set('tiles/staging.json', Buffer.from('{ not json'));
  assert.equal((await broken.get('/3/2/3.pbf', STAGING)).headers.get('ETag'), `"${LIVE}"`);

  const missingFile = setup();
  missingFile.bucket.files.set('tiles/staging.json', pointer('parapo-2026-12-06-9.pmtiles'));
  const response = await missingFile.get('/3/2/3.pbf', STAGING);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('ETag'), `"${LIVE}"`);
});

test('a deleted staging.json puts staging back on production’s build within five minutes', async () => {
  const realNow = Date.now;
  let clock = 1_000_000;
  Date.now = () => clock;
  try {
    const { get, bucket } = setup();
    assert.equal((await get('/3/2/3.pbf', STAGING)).headers.get('ETag'), `"${TRIAL}"`);
    bucket.files.delete('tiles/staging.json');
    assert.equal((await get('/3/2/3.pbf', STAGING)).headers.get('ETag'), `"${TRIAL}"`, 'cached');
    clock += 5 * 60 * 1000 + 1;
    assert.equal((await get('/3/2/3.pbf', STAGING)).headers.get('ETag'), `"${LIVE}"`);
    assert.equal((await get('/3/2/3.pbf', PRODUCTION)).headers.get('ETag'), `"${LIVE}"`);
  } finally {
    Date.now = realNow;
  }
});
