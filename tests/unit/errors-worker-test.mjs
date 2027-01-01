// The site Worker's /api/errors (workers/site/src/errors.ts): each answer, in the order it is
// checked, and what is written. Asked through the Worker itself, with the rate limits and Analytics
// Engine stood in for.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/errors-worker-test.mjs
import assert from 'node:assert/strict';
import { ReadableStream } from 'node:stream/web';
import { test } from 'node:test';

import { handleErrors, MAX_ERRORS_BYTES } from '../../workers/site/src/errors.ts';
import site from '../../workers/site/src/index.ts';

import { readWranglerConfig } from './fixtures/run-worker-first.mjs';

const ADDRESS = '203.0.113.7';
const USER_AGENT =
  'Mozilla/5.0 (Linux; Android 14; Infinix X6525) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const NOTE = {
  page: 'public-map',
  kind: 'error',
  name: 'TypeError',
  message: 'x is null',
  stack: 'at f (/assets/index-Ab12.js:1:20)',
  build: 'a1b2c3d',
  count: 3,
  firstAfterS: 41,
  device: { pixelRatio: '2', pointer: 'coarse', memory: '4', gpu: 'unknown', isInstalled: false },
};

/** The Worker's bindings, letting everything through and recording what reached them. */
function bindings(overrides = {}) {
  const seen = { points: [], senders: [], all: [] };
  const limit = (keys) => ({
    limit: async ({ key }) => {
      keys.push(key);
      return { success: true };
    },
  });
  const env = {
    ERRORS: { writeDataPoint: (point) => seen.points.push(point) },
    ERROR_LIMIT: limit(seen.senders),
    ERROR_ALL_LIMIT: limit(seen.all),
    IS_PREVIEW: 'yes',
    ...overrides,
  };
  return { env, seen };
}

function request(
  body,
  { host = 'staging-para.para-ph-info.workers.dev', method = 'POST', headers = {} } = {},
) {
  return new Request(`https://${host}/api/errors`, {
    method,
    headers: {
      'content-type': 'text/plain;charset=UTF-8',
      'user-agent': USER_AGENT,
      'cf-connecting-ip': ADDRESS,
      cookie: 'CF_Authorization=a-studio-login',
      ...headers,
    },
    body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });
}

const send = (made, env) => site.fetch(made, env, { waitUntil: () => {} });
const batch = (...notes) => ({ notes });
const refused = { limit: async () => ({ success: false }) };

test('a report is written once a note, and answered 204 with no body', async () => {
  const { env, seen } = bindings();
  const response = await send(request(batch(NOTE)), env);
  assert.equal(response.status, 204);
  assert.equal(await response.text(), '');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(seen.points.length, 1);
  const [{ indexes, blobs, doubles }] = seen.points;
  assert.match(indexes[0], /^[0-9a-f]{32}$/);
  assert.deepEqual(blobs, [
    'staging',
    'public-map',
    'error',
    'TypeError',
    'x is null',
    'at f (/assets/index-Ab12.js:1:20)',
    'a1b2c3d',
    'Chrome',
    '131',
    'Android',
    '14',
    '2',
    'coarse',
    '4',
    '',
    'tab',
    '',
  ]);
  assert.deepEqual(doubles, [3, 41]);
});

test('five notes are five points; six are refused', async () => {
  const { env, seen } = bindings();
  assert.equal((await send(request(batch(NOTE, NOTE, NOTE, NOTE, NOTE)), env)).status, 204);
  assert.equal(seen.points.length, 5);
  assert.equal((await send(request(batch(...Array(6).fill(NOTE))), env)).status, 400);
  assert.equal(seen.points.length, 5);
});

test('the channel is the host’s, and an installed page says so', async () => {
  const { env, seen } = bindings();
  const device = { ...NOTE.device, isInstalled: true };
  const host = 'staging-para.para-ph-info.workers.dev';
  await send(request(batch({ ...NOTE, device }), { host }), env);
  assert.equal(seen.points[0].blobs[0], 'staging');
  assert.deepEqual(seen.points[0].blobs.slice(-2), ['installed', '']);
});

test("the graphics family and the zoom are kept for the map's failures alone", async () => {
  const device = { ...NOTE.device, gpu: 'Mali', zoomed: true };
  const kept = {
    error: ['', ''],
    query: ['', ''],
    'webgl-none': ['Mali', ''],
    'map-style': ['Mali', ''],
    'webgl-lost': ['Mali', 'yes'],
    'map-timeout': ['Mali', 'yes'],
  };
  for (const [kind, expected] of Object.entries(kept)) {
    const { env, seen } = bindings();
    await send(request(batch({ ...NOTE, kind, device })), env);
    const { blobs } = seen.points[0];
    assert.deepEqual([blobs[14], blobs[16]], expected, kind);
  }
});

test('the sender reaches the limiter alone: no point holds the address, the user-agent or a cookie', async () => {
  const { env, seen } = bindings();
  await send(request(batch(NOTE)), env);
  assert.deepEqual(seen.senders, [ADDRESS]);
  assert.deepEqual(seen.all, ['all']);
  const written = JSON.stringify(seen.points);
  for (const secret of [ADDRESS, 'Mozilla', 'Infinix', 'a-studio-login']) {
    assert.ok(!written.includes(secret), secret);
  }
});

test('the Worker scrubs again, never trusting the page, and drops an error not Para’s', async () => {
  const { env, seen } = bindings();
  const raw = {
    ...NOTE,
    message: 'No place "Quiapo" at 14.59951',
    stack: 'Error: Quiapo\n    at f (https://staging-para.para-ph-info.workers.dev/?q=Quiapo:1:2)',
  };
  await send(request(batch(raw, { ...NOTE, message: 'Script error.', stack: undefined })), env);
  assert.equal(seen.points.length, 1);
  assert.equal(seen.points[0].blobs[4], 'No place "…" at <n>');
  assert.equal(seen.points[0].blobs[5], 'at f (<other>)');
});

test('only a POST is taken', async () => {
  const { env, seen } = bindings();
  const response = await send(request(null, { method: 'GET' }), env);
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'POST');
  assert.deepEqual(seen.senders, []);
});

test('production for now, the old address and an unknown host are answered 204, and nothing is kept', async () => {
  const { env, seen } = bindings({ IS_PREVIEW: undefined });
  const asked = [
    { host: 'para.ph' },
    { host: 'www.para-commute.org' },
    { host: 'localhost' },
    { host: 'para.ph.example.com' },
  ];
  for (const options of asked) {
    const response = await send(request(batch(NOTE), options), env);
    assert.equal(response.status, 204, JSON.stringify(options));
  }
  assert.deepEqual(seen, { points: [], senders: [], all: [] });
});

test('a bot is answered 204, and nothing is kept', async () => {
  const { env, seen } = bindings();
  for (const userAgent of ['Googlebot/2.1', '']) {
    const headers = { 'user-agent': userAgent };
    assert.equal((await send(request(batch(NOTE), { headers }), env)).status, 204, userAgent);
  }
  assert.deepEqual(seen, { points: [], senders: [], all: [] });
});

test('a Preview’s reports are kept as preview’s, and staging’s as staging’s', async () => {
  const { env, seen } = bindings();
  for (const host of [
    'claude-foo-para.para-ph-info.workers.dev',
    'staging-para.para-ph-info.workers.dev',
  ]) {
    assert.equal((await send(request(batch(NOTE), { host }), env)).status, 204, host);
  }
  assert.deepEqual(
    seen.points.map(({ blobs }) => blobs[0]),
    ['preview', 'staging'],
  );
});

test('a production version’s own address looks like a Preview’s, and keeps nothing', async () => {
  for (const IS_PREVIEW of [undefined, '']) {
    const { env, seen } = bindings({ IS_PREVIEW });
    for (const host of [
      '1a2b3c4d-para.para-ph-info.workers.dev',
      'staging-para.para-ph-info.workers.dev',
    ]) {
      assert.equal((await send(request(batch(NOTE), { host }), env)).status, 204, host);
    }
    assert.deepEqual(seen, { points: [], senders: [], all: [] });
  }
});

test('another type is 415 and another site’s page 403, before a limit is asked', async () => {
  const { env, seen } = bindings();
  const status = async (headers) => (await send(request(batch(NOTE), { headers }), env)).status;
  assert.equal(await status({ 'content-type': 'application/x-www-form-urlencoded' }), 415);
  assert.equal(await status({ 'content-type': 'text/plainer' }), 415);
  for (const from of ['cross-site', 'same-site', 'none']) {
    assert.equal(await status({ 'sec-fetch-site': from }), 403, from);
  }
  assert.deepEqual(seen.senders, []);
  assert.equal(await status({ 'content-type': 'application/json' }), 204);
  assert.equal(await status({ 'sec-fetch-site': 'same-origin' }), 204);
});

test('over either limit: 429, and nothing is written', async () => {
  for (const name of ['ERROR_LIMIT', 'ERROR_ALL_LIMIT']) {
    const { env, seen } = bindings({ [name]: refused });
    const response = await send(request(batch(NOTE)), env);
    assert.equal(response.status, 429, name);
    assert.equal(response.headers.get('retry-after'), '60');
    assert.deepEqual(seen.points, []);
  }
});

test('over 8 KB: 413, by the header and by the bytes read', async () => {
  const { env, seen } = bindings();
  const declared = { headers: { 'content-length': String(MAX_ERRORS_BYTES + 1) } };
  assert.equal((await send(request(batch(NOTE), declared), env)).status, 413);
  // Three bytes a character, so the bytes are counted and not the characters.
  assert.equal((await send(request('≤'.repeat(MAX_ERRORS_BYTES / 2)), env)).status, 413);
  assert.deepEqual(seen.points, []);
});

test('a body with no declared size is read no further than the limit', async () => {
  const { env, seen } = bindings();
  let pulled = 0;
  let isCancelled = false;
  const body = new ReadableStream({
    pull(controller) {
      pulled += 1;
      if (pulled > 1000) controller.close();
      else controller.enqueue(new Uint8Array(1024).fill(32));
    },
    cancel() {
      isCancelled = true;
    },
  });
  const made = new Request('https://staging-para.para-ph-info.workers.dev/api/errors', {
    method: 'POST',
    headers: { 'content-type': 'text/plain', 'user-agent': USER_AGENT },
    body,
    duplex: 'half',
  });
  assert.equal((await send(made, env)).status, 413);
  assert.ok(isCancelled);
  assert.ok(pulled < 20, `${pulled} KB were read`);
  assert.deepEqual(seen.points, []);
});

test('a report at every limit is taken', async () => {
  const { env, seen } = bindings();
  const most = {
    ...NOTE,
    name: `E${'x'.repeat(59)}`,
    message: 'x'.repeat(300),
    stack: 'x'.repeat(2000),
    build: 'a'.repeat(16),
    count: 50,
    firstAfterS: 86_400,
  };
  for (const note of [most, { ...NOTE, name: '$a_.B9', firstAfterS: 0, count: 1 }]) {
    assert.equal((await send(request(batch(note)), env)).status, 204);
  }
  assert.deepEqual(
    seen.points.map(({ blobs }) => blobs[3]),
    [most.name, '$a_.B9'],
  );
});

test('what is not a report is 400', async () => {
  const { env, seen } = bindings();
  const wrong = [
    '{not json',
    { notes: [] },
    batch({ ...NOTE, page: 'contribute' }),
    batch({ ...NOTE, kind: 'crash' }),
    batch({ ...NOTE, name: 'See @someone' }),
    batch({ ...NOTE, name: '1Error' }),
    batch({ ...NOTE, name: 'Type Error' }),
    batch({ ...NOTE, name: 'Type-Error' }),
    batch({ ...NOTE, name: 'TypeError\n' }),
    batch({ ...NOTE, name: '' }),
    batch({ ...NOTE, stack: 'x'.repeat(2001) }),
    batch({ ...NOTE, build: 'a'.repeat(17) }),
    batch({ ...NOTE, count: 0 }),
    batch({ ...NOTE, count: 1.5 }),
    batch({ ...NOTE, firstAfterS: 86_401 }),
    batch({ ...NOTE, name: 'E'.repeat(61) }),
    batch({ ...NOTE, message: 'x'.repeat(301) }),
    batch({ ...NOTE, build: 'A1B2 C3' }),
    batch({ ...NOTE, count: 51 }),
    batch({ ...NOTE, firstAfterS: -1 }),
    batch({ ...NOTE, device: { ...NOTE.device, gpu: 'Adreno (TM) 610' } }),
  ];
  for (const body of wrong) {
    assert.equal((await send(request(body), env)).status, 400, JSON.stringify(body));
  }
  assert.deepEqual(seen.points, []);
});

test('a missing binding: 204, and nothing is kept', async () => {
  for (const name of ['ERRORS', 'ERROR_LIMIT', 'ERROR_ALL_LIMIT']) {
    const { env, seen } = bindings({ [name]: undefined });
    assert.equal((await send(request(batch(NOTE)), env)).status, 204, name);
    assert.deepEqual(seen.points, [], name);
  }
});

test('a write or a limiter that throws is still 204, and the log is one line with nothing of the report', async () => {
  const lines = [];
  const original = console.error;
  console.error = (...args) => lines.push(args.join(' '));
  const fails = () => {
    throw new Error(`failed on x is null from ${ADDRESS}`);
  };
  const deps = {
    channelOf: () => 'staging',
    isAllowed: async () => true,
    isAllAllowed: async () => true,
    write: () => {},
  };
  try {
    for (const broken of [{ write: fails }, { isAllowed: fails }]) {
      const response = await handleErrors(request(batch(NOTE)), { ...deps, ...broken });
      assert.equal(response.status, 204);
    }
  } finally {
    console.error = original;
  }
  assert.deepEqual(lines, Array(2).fill('errors: a report was not kept'));
});

test('a fingerprint that fails is still 204, with nothing written and the one line logged', async (t) => {
  const { env, seen } = bindings();
  const lines = [];
  t.mock.method(console, 'error', (...args) => lines.push(args.join(' ')));
  t.mock.method(crypto.subtle, 'digest', async () => {
    throw new Error('failed on x is null');
  });
  assert.equal((await send(request(batch(NOTE)), env)).status, 204);
  assert.deepEqual(seen.points, []);
  assert.deepEqual(lines, ['errors: a report was not kept']);
});

test('wrangler.jsonc: Previews write to a dataset and count under limits of their own', () => {
  const config = readWranglerConfig();
  const dataset = ({ analytics_engine_datasets: [first] }) => [first.binding, first.dataset];
  assert.deepEqual(dataset(config), ['ERRORS', 'para_errors']);
  assert.deepEqual(dataset(config.previews), ['ERRORS', 'para_errors_preview']);
  const limits = [...config.ratelimits, ...config.previews.ratelimits];
  const names = config.previews.ratelimits.map(({ name }) => name);
  assert.deepEqual(names, [
    'ERROR_LIMIT',
    'ERROR_ALL_LIMIT',
    'DATA_LIMIT',
    'COUNT_LIMIT',
    'COUNT_ALL_LIMIT',
  ]);
  assert.equal(new Set(limits.map((limit) => limit.namespace_id)).size, limits.length);
});
