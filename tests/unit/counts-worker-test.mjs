// The site Worker's /api/counts (workers/site/src/counts.ts): each answer, in the order it is
// checked, and what is written. Asked through the Worker itself, with the rate limits, Analytics
// Engine and the clock stood in for. What a note may hold: usage-note-schema-test.mjs.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/counts-worker-test.mjs
import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';

import { keptCountChannel } from '../../workers/site/src/count-channel.ts';
import { handleCounts, MAX_COUNTS_BYTES } from '../../workers/site/src/counts.ts';
import site from '../../workers/site/src/index.ts';

import { readWranglerConfig } from './fixtures/run-worker-first.mjs';
import { ANDROID_NOTE, WEBSITE_NOTE } from './fixtures/usage-notes.mjs';

const STAGING = 'staging-para.para-ph-info.workers.dev';
const ADDRESS = '203.0.113.7';
const BROWSER =
  'Mozilla/5.0 (Linux; Android 14; Infinix X6525) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
/** Noon in Manila on 2027-02-04, the day after the app's note and the day of the website's. */
const NOON = Date.UTC(2027, 1, 4, 4);

mock.timers.enable({ apis: ['Date'], now: NOON });
beforeEach(() => mock.timers.setTime(NOON));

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
    COUNTS: { writeDataPoint: (point) => seen.points.push(point) },
    COUNT_LIMIT: limit(seen.senders),
    COUNT_ALL_LIMIT: limit(seen.all),
    IS_PREVIEW: 'yes',
    ...overrides,
  };
  return { env, seen };
}

function request(body, { host = STAGING, method = 'POST', headers = {} } = {}) {
  return new Request(`https://${host}/api/counts`, {
    method,
    headers: {
      'content-type': 'application/json',
      'user-agent': 'Para-Android',
      'cf-connecting-ip': ADDRESS,
      cookie: 'CF_Authorization=a-studio-login',
      ...headers,
    },
    body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });
}

const send = (made, env) => site.fetch(made, env, { waitUntil: () => {} });
const refused = { limit: async () => ({ success: false }) };

test('an app’s note is one row, its columns by place, and answered 204 with no body', async () => {
  const { env, seen } = bindings();
  const response = await send(request(ANDROID_NOTE), env);
  assert.equal(response.status, 204);
  assert.equal(await response.text(), '');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(seen.points, [
    {
      indexes: ['android'],
      blobs: ['staging', 'android', '2027-02-03', '0.1.0', '4', 'trip'],
      doubles: [3, 1, 7, 2, 5, 4, 2, 6, 0, 1],
    },
  ]);
});

test('a stale map and the week’s first day are columns apart', async () => {
  const { env, seen } = bindings();
  await send(request({ ...ANDROID_NOTE, isStale: true, isWeekFirst: false }), env);
  assert.deepEqual(seen.points[0].doubles.slice(-2), [1, 0]);
});

test('a website’s note, sent as a beacon’s text, leaves what it doesn’t send empty or 0', async () => {
  const { env, seen } = bindings();
  const headers = {
    'content-type': 'text/plain;charset=UTF-8',
    'user-agent': BROWSER,
    'sec-fetch-site': 'same-origin',
  };
  const host = 'claude-kpi-para.para-ph-info.workers.dev';
  const note = { ...WEBSITE_NOTE, mapLoad: undefined };
  assert.equal((await send(request(note, { host, headers }), env)).status, 204);
  assert.deepEqual(seen.points, [
    {
      indexes: ['website'],
      blobs: ['preview', 'website', '2027-02-04', 'a1b2c3d4e5', '', ''],
      doubles: [1, 0, 2, 0, 1, 0, 0, 0, 0, 0],
    },
  ]);
});

test('no row holds the address, the user-agent, a cookie or a field not in the shape', async () => {
  const { env, seen } = bindings();
  const note = { ...WEBSITE_NOTE, phoneId: 'd5971c15', place: 'Quiapo', lat: 14.5995 };
  await send(request(note, { headers: { 'user-agent': BROWSER } }), env);
  assert.equal(seen.points.length, 1);
  const written = JSON.stringify(seen.points);
  for (const secret of [ADDRESS, 'Mozilla', 'Infinix', 'a-studio-login']) {
    assert.ok(!written.includes(secret), secret);
  }
  for (const extra of ['d5971c15', 'Quiapo', '14.5995']) assert.ok(!written.includes(extra), extra);
});

test('one sender’s limit is asked by their address, an IPv6 one’s /64, and everyone’s by one key', async () => {
  const { env, seen } = bindings();
  await send(request(ANDROID_NOTE), env);
  const headers = { 'cf-connecting-ip': '2001:db8:1:2:aaaa:bbbb:cccc:dddd' };
  await send(request(ANDROID_NOTE, { headers }), env);
  assert.deepEqual(seen.senders, [ADDRESS, '2001:db8:1:2']);
  assert.deepEqual(seen.all, ['all', 'all']);
});

test('only a POST is taken', async () => {
  const { env, seen } = bindings();
  const response = await send(request(null, { method: 'GET' }), env);
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'POST');
  assert.deepEqual(seen.senders, []);
});

test('production while its switch is off, the old address, an unknown host: 204, nothing kept', async () => {
  const { env, seen } = bindings({ IS_PREVIEW: undefined });
  const asked = [
    { host: 'para.ph' },
    { host: 'para.para-ph-info.workers.dev' },
    { host: 'www.para-commute.org' },
    { host: 'localhost' },
    { host: 'para.ph.example.com' },
  ];
  for (const options of asked) {
    const response = await send(request(ANDROID_NOTE, options), env);
    assert.equal(response.status, 204, JSON.stringify(options));
  }
  assert.deepEqual(seen, { points: [], senders: [], all: [] });
});

test('a bot is answered 204, and nothing is kept', async () => {
  const { env, seen } = bindings();
  for (const userAgent of ['Googlebot/2.1', '']) {
    const headers = { 'user-agent': userAgent };
    assert.equal((await send(request(ANDROID_NOTE, { headers }), env)).status, 204, userAgent);
  }
  assert.deepEqual(seen, { points: [], senders: [], all: [] });
});

test('a production version’s own address looks like a Preview’s, and keeps nothing', async () => {
  for (const IS_PREVIEW of [undefined, '']) {
    const { env, seen } = bindings({ IS_PREVIEW });
    for (const host of ['1a2b3c4d-para.para-ph-info.workers.dev', STAGING]) {
      assert.equal((await send(request(ANDROID_NOTE, { host }), env)).status, 204, host);
    }
    assert.deepEqual(seen, { points: [], senders: [], all: [] });
  }
});

test('switched on, production keeps para.ph’s notes and no other address’s', async () => {
  const points = [];
  const deps = {
    channelOf: (hostname) => keptCountChannel(hostname, false, 'production'),
    isAllowed: async () => true,
    isAllAllowed: async () => true,
    now: () => NOON,
    write: (point) => points.push(point),
  };
  for (const host of [
    'para.para-ph-info.workers.dev',
    '1a2b3c4d-para.para-ph-info.workers.dev',
    STAGING,
    'www.para.ph',
    'www.para-commute.org',
  ]) {
    assert.equal((await handleCounts(request(ANDROID_NOTE, { host }), deps)).status, 204, host);
    assert.deepEqual(points, [], host);
  }
  assert.equal((await handleCounts(request(ANDROID_NOTE, { host: 'para.ph' }), deps)).status, 204);
  assert.deepEqual(
    points.map(({ blobs }) => blobs[0]),
    ['production'],
  );
});

test('another type is 415 and another site’s page 403, before a limit is asked', async () => {
  const { env, seen } = bindings();
  const status = async (headers) => (await send(request(ANDROID_NOTE, { headers }), env)).status;
  assert.equal(await status({ 'content-type': 'application/x-www-form-urlencoded' }), 415);
  assert.equal(await status({ 'content-type': 'text/plainer' }), 415);
  for (const from of ['cross-site', 'same-site', 'none']) {
    assert.equal(await status({ 'sec-fetch-site': from }), 403, from);
  }
  const bot = { 'user-agent': 'Googlebot/2.1' };
  assert.equal(await status({ ...bot, 'content-type': 'image/gif' }), 415);
  assert.equal(await status({ ...bot, 'sec-fetch-site': 'cross-site' }), 403);
  assert.deepEqual(seen, { points: [], senders: [], all: [] });
});

test('over either limit: 429 whatever the body, and nothing is written', async () => {
  for (const name of ['COUNT_LIMIT', 'COUNT_ALL_LIMIT']) {
    const { env, seen } = bindings({ [name]: refused });
    for (const body of [ANDROID_NOTE, '{not json', ' '.repeat(MAX_COUNTS_BYTES + 1)]) {
      const response = await send(request(body), env);
      assert.equal(response.status, 429, name);
      assert.equal(response.headers.get('retry-after'), '60');
    }
    assert.deepEqual(seen.points, []);
  }
});

test('a sender over their own limit uses up none of everyone’s', async () => {
  const { env, seen } = bindings({ COUNT_LIMIT: refused });
  await send(request(ANDROID_NOTE), env);
  assert.deepEqual(seen.all, []);
});

test('1 KB is read, and a byte more is 413', async () => {
  const { env, seen } = bindings();
  const padded = (bytes) => JSON.stringify(ANDROID_NOTE).padEnd(bytes, ' ');
  assert.equal((await send(request(padded(MAX_COUNTS_BYTES)), env)).status, 204);
  assert.equal((await send(request(padded(MAX_COUNTS_BYTES + 1)), env)).status, 413);
  assert.equal(seen.points.length, 1);
});

test('what is not a note is 400', async () => {
  const { env, seen } = bindings();
  const wrong = [
    '{not json',
    '',
    'null',
    [ANDROID_NOTE],
    { notes: [ANDROID_NOTE] },
    { ...ANDROID_NOTE, version: '14.5995,120.9842' },
    { ...ANDROID_NOTE, day: '2027-02-30' },
    { ...WEBSITE_NOTE, firstDay: 'trip' },
  ];
  for (const body of wrong) {
    assert.equal((await send(request(body), env)).status, 400, JSON.stringify(body));
  }
  assert.deepEqual(seen.points, []);
});

test('a day turns at Manila’s midnight: the app’s is over and at most 30 back, the website’s today or yesterday', async () => {
  const { env } = bindings();
  const status = async (note, day) => (await send(request({ ...note, day }), env)).status;
  // 16:00 UTC is midnight in Manila.
  const sides = [
    {
      now: Date.UTC(2027, 2, 3, 15, 59, 59, 999),
      days: {
        '2027-01-31': [400, 400],
        '2027-02-01': [204, 400],
        '2027-03-01': [204, 400],
        '2027-03-02': [204, 204],
        '2027-03-03': [400, 204],
        '2027-03-04': [400, 400],
      },
    },
    {
      now: Date.UTC(2027, 2, 3, 16),
      days: {
        '2027-02-01': [400, 400],
        '2027-02-02': [204, 400],
        '2027-03-02': [204, 400],
        '2027-03-03': [204, 204],
        '2027-03-04': [400, 204],
        '2027-03-05': [400, 400],
      },
    },
  ];
  for (const { now, days } of sides) {
    mock.timers.setTime(now);
    for (const [day, [app, website]] of Object.entries(days)) {
      const at = `${day} at ${new Date(now).toISOString()}`;
      assert.equal(await status(ANDROID_NOTE, day), app, `app, ${at}`);
      assert.equal(await status(WEBSITE_NOTE, day), website, `website, ${at}`);
    }
  }
});

test('a missing binding: 204, and nothing is kept', async () => {
  for (const name of ['COUNTS', 'COUNT_LIMIT', 'COUNT_ALL_LIMIT']) {
    const { env, seen } = bindings({ [name]: undefined });
    assert.equal((await send(request(ANDROID_NOTE), env)).status, 204, name);
    assert.deepEqual(seen.points, [], name);
  }
});

test('a write or a limiter that throws is still 204, and the log is one line with nothing of the note', async (t) => {
  const lines = [];
  t.mock.method(console, 'error', (...args) => lines.push(args.join(' ')));
  const fails = () => {
    throw new Error(`failed on ${JSON.stringify(ANDROID_NOTE)} from ${ADDRESS}`);
  };
  for (const broken of [{ COUNTS: { writeDataPoint: fails } }, { COUNT_LIMIT: { limit: fails } }]) {
    const { env } = bindings(broken);
    assert.equal((await send(request(ANDROID_NOTE), env)).status, 204);
  }
  assert.deepEqual(lines, Array(2).fill('counts: a note was not kept'));
});

test('wrangler.jsonc: Previews write counts to a dataset of their own, under the same limits', () => {
  const config = readWranglerConfig();
  const dataset = ({ analytics_engine_datasets: sets }) =>
    sets.find(({ binding }) => binding === 'COUNTS').dataset;
  assert.equal(dataset(config), 'para_counts');
  assert.equal(dataset(config.previews), 'para_counts_preview');
  const limitOf = ({ ratelimits }, name) => ratelimits.find((limit) => limit.name === name).simple;
  assert.equal(config.previews.vars.IS_PREVIEW, 'yes');
  assert.equal(config.vars?.IS_PREVIEW, undefined);
  for (const each of [config, config.previews]) {
    assert.deepEqual(limitOf(each, 'COUNT_LIMIT'), { limit: 30, period: 60 });
    assert.deepEqual(limitOf(each, 'COUNT_ALL_LIMIT'), { limit: 600, period: 60 });
  }
});
