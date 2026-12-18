// The site Worker's /data/signboards/* (workers/site/src/signboards.ts): a board from the R2 bucket,
// else from the site's files, else, on a Preview, from production, with the folder's headers from
// public/_headers each time, and never the map's page in a board's place. The bucket, the files and
// production are stood in for.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/site-signboards-test.mjs
import { readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

import site from '../../workers/site/src/index.ts';

import { readWranglerConfig, runsWorkerFirst } from './fixtures/run-worker-first.mjs';

const BOARD = '0c8363a6-9803-46d6-9370-482996709e2e.svg';
const OTHER_BOARD = '26026e7d-b962-49e9-9649-470bb99b7ace.svg';
const SVG = '<svg xmlns="http://www.w3.org/2000/svg"/>';
const PREVIEW = 'https://claude-x-para.para-ph-info.workers.dev';
const PRODUCTION = 'https://www.para-commute.org';

/** The site's files: each name in `held` is that file; anything else is the map's page, 200. */
function files(held = {}) {
  const asked = [];
  const fetch = async (request) => {
    const { pathname } = new URL(request.url);
    asked.push(pathname);
    const name = pathname.split('/').at(-1);
    const file = held[name];
    if (file) return new Response(file.body, { status: file.status, headers: file.headers });
    return new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } });
  };
  return { fetch, asked };
}

const svgFile = { body: SVG, headers: { 'content-type': 'image/svg+xml' } };

/** The R2 bucket; `isDown` makes every read throw, as R2 out of reach would. */
function bucket(boards = {}, { isDown = false } = {}) {
  const asked = [];
  const get = async (key) => {
    asked.push(key);
    if (isDown) throw new Error('R2 unreachable');
    if (!(key in boards)) return null;
    return { httpEtag: `"etag-${key}"`, body: new Response(boards[key]).body };
  };
  return { get, asked };
}

/** Production, as a Preview's fetch reaches it. */
const realFetch = globalThis.fetch;
let production = [];
function standInProduction(answer) {
  production = [];
  globalThis.fetch = async (input, init) => {
    production.push({ url: String(input), init });
    return answer();
  };
}
afterEach(() => {
  globalThis.fetch = realFetch;
  production = [];
});

const serve = (url, env, init = {}) =>
  site.fetch(new Request(url, init), env, { waitUntil: () => {} });

/** public/_headers' rule for one pattern, as name → value. */
function headersRule(pattern) {
  const rule = {};
  let isInRule = false;
  for (const line of readFileSync('public/_headers', 'utf8').split('\n')) {
    if (!line.startsWith(' ') && line.trim() !== '' && !line.startsWith('#')) {
      isInRule = line.trim() === pattern;
    } else if (isInRule && line.startsWith('  ')) {
      const at = line.indexOf(':');
      rule[line.slice(0, at).trim().toLowerCase()] = line.slice(at + 1).trim();
    }
  }
  return rule;
}

const SITE_RULE = headersRule('/*');
const FOLDER_HEADERS = { ...SITE_RULE, ...headersRule('/data/signboards/*') };

function assertHeaders(response, expected, label) {
  assert.ok(Object.keys(expected).length >= 3, 'public/_headers has the rule');
  for (const [name, value] of Object.entries(expected)) {
    assert.equal(response.headers.get(name), value, `${label}: ${name}`);
  }
}

test('a board in the bucket is read from it, with the folder headers public/_headers names', async () => {
  const ASSETS = files();
  const response = await serve(`${PRODUCTION}/data/signboards/${BOARD}`, {
    ASSETS,
    SIGNBOARDS: bucket({ [BOARD]: SVG }),
  });
  assert.equal(response.status, 200);
  assert.equal(await response.text(), SVG);
  assert.equal(response.headers.get('content-type'), 'image/svg+xml');
  assert.equal(response.headers.get('etag'), `"etag-${BOARD}"`);
  assertHeaders(response, FOLDER_HEADERS, 'from the bucket');
  assert.deepEqual(ASSETS.asked, []);
});

test('a board the bucket lacks, or can not be read for, is the site file', async () => {
  const ASSETS = files({ [BOARD]: svgFile });
  for (const SIGNBOARDS of [bucket(), bucket({ [BOARD]: SVG }, { isDown: true })]) {
    const response = await serve(`${PRODUCTION}/data/signboards/${BOARD}`, { ASSETS, SIGNBOARDS });
    assert.equal(response.status, 200);
    assert.equal(await response.text(), SVG);
    assertHeaders(response, FOLDER_HEADERS, 'from the files');
  }
});

test('production with a board in neither place answers a 404, never the map page', async () => {
  standInProduction(() => assert.fail('production asked itself'));
  const response = await serve(`${PRODUCTION}/data/signboards/${OTHER_BOARD}`, {
    ASSETS: files(),
    SIGNBOARDS: bucket({ [BOARD]: SVG }, { isDown: true }),
  });
  assert.equal(response.status, 404);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.doesNotMatch(await response.text(), /doctype/i);
});

test('a Preview, with no binding, serves its files, then reads production with no cookie', async () => {
  standInProduction(() => new Response(SVG, { headers: { 'content-type': 'image/svg+xml' } }));
  const local = await serve(`${PREVIEW}/data/signboards/${BOARD}`, {
    ASSETS: files({ [BOARD]: svgFile }),
  });
  assert.equal(await local.text(), SVG);
  assert.equal(production.length, 0);
  const request = { headers: { cookie: 'session=1' } };
  const remote = await serve(
    `${PREVIEW}/data/signboards/${OTHER_BOARD}`,
    { ASSETS: files() },
    request,
  );
  assert.equal(remote.status, 200);
  assert.equal(await remote.text(), SVG);
  assertHeaders(remote, FOLDER_HEADERS, 'from production');
  assert.equal(production[0].url, `${PRODUCTION}/data/signboards/${OTHER_BOARD}`);
  assert.deepEqual(production[0].init, { method: 'GET' });
});

test("a Preview passes on only production's 200 SVG; anything else is a 404", async () => {
  const answers = [
    () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } }),
    () => new Response('gone', { status: 404, headers: { 'content-type': 'image/svg+xml' } }),
  ];
  for (const answer of answers) {
    standInProduction(answer);
    const response = await serve(`${PREVIEW}/data/signboards/${OTHER_BOARD}`, { ASSETS: files() });
    assert.equal(response.status, 404);
  }
});

test('a 304 only when If-None-Match names the stored board; HEAD has no body', async () => {
  const env = { ASSETS: files(), SIGNBOARDS: bucket({ [BOARD]: SVG }) };
  const url = `${PRODUCTION}/data/signboards/${BOARD}`;
  const current = await serve(url, env, { headers: { 'if-none-match': `"x", "etag-${BOARD}"` } });
  assert.equal(current.status, 304);
  assert.equal(await current.text(), '');
  const ifMatch = await serve(url, env, { headers: { 'if-match': '"other"' } });
  assert.equal(ifMatch.status, 200);
  assert.equal(await ifMatch.text(), SVG);
  const head = await serve(url, env, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});

test('the folder licence is the site file; other names never reach the bucket', async () => {
  const SIGNBOARDS = bucket();
  const ASSETS = files({
    'LICENSE.md': { body: '# Licence', headers: { 'content-type': 'text/markdown' } },
    'refused.md': { body: 'no', status: 405, headers: { 'content-type': 'text/plain' } },
  });
  const licence = await serve(`${PRODUCTION}/data/signboards/LICENSE.md`, { ASSETS, SIGNBOARDS });
  assert.equal(await licence.text(), '# Licence');
  assertHeaders(licence, FOLDER_HEADERS, 'LICENSE.md');
  const refused = await serve(`${PRODUCTION}/data/signboards/refused.md`, { ASSETS, SIGNBOARDS });
  assert.equal(refused.status, 405);
  assertHeaders(refused, SITE_RULE, 'a passed-through error');
  assert.equal(refused.headers.get('cache-control'), 'no-store');
  for (const name of ['NOTES.md', BOARD.toUpperCase(), `x${BOARD}`]) {
    const response = await serve(`${PRODUCTION}/data/signboards/${name}`, { ASSETS, SIGNBOARDS });
    assert.equal(response.status, 404, name);
  }
  assert.deepEqual(SIGNBOARDS.asked, []);
});

test('wrangler.jsonc sends the folder to the script, and binds the bucket for production only', () => {
  const config = readWranglerConfig();
  for (const path of [`/data/signboards/${BOARD}`, '/data/signboards/LICENSE.md']) {
    assert.ok(runsWorkerFirst(config.assets.run_worker_first, path), path);
  }
  assert.deepEqual(config.r2_buckets, [{ binding: 'SIGNBOARDS', bucket_name: 'para-signboards' }]);
  assert.equal(config.previews.r2_buckets, undefined);
});
