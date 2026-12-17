// The site Worker's /data/signboards/* (workers/site/src/signboards.ts): a board from the R2 bucket,
// else from the site's files, with the folder's headers from public/_headers either way, and never
// the map's page in a board's place. The bucket and the files are stood in for.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/site-signboards-test.mjs
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import site from '../../workers/site/src/index.ts';

const BOARD = '0c8363a6-9803-46d6-9370-482996709e2e.svg';
const OTHER_BOARD = '26026e7d-b962-49e9-9649-470bb99b7ace.svg';
const SVG = '<svg xmlns="http://www.w3.org/2000/svg"/>';

/** The site's files: each name in `held` is that file; anything else is the map's page, 200. */
function files(held = {}) {
  const asked = [];
  const fetch = async (request) => {
    const { pathname } = new URL(request.url);
    asked.push(pathname);
    const name = pathname.split('/').at(-1);
    if (name in held) return new Response(held[name].body, { headers: held[name].headers });
    return new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } });
  };
  return { fetch, asked };
}

/** The R2 bucket: honours If-None-Match the way R2's onlyIf does, with no body. */
function bucket(boards = {}) {
  const asked = [];
  const get = async (key, { onlyIf }) => {
    asked.push(key);
    if (!(key in boards)) return null;
    const httpEtag = `"etag-${key}"`;
    if (onlyIf.get('if-none-match') === httpEtag) return { httpEtag };
    return { httpEtag, body: new Response(boards[key]).body };
  };
  return { get, asked };
}

const serve = (path, env, init = {}) =>
  site.fetch(new Request(`https://www.para-commute.org${path}`, init), env, {
    waitUntil: () => {},
  });

/** public/_headers' rule for one pattern, as name → value. */
function headersRule(pattern) {
  const lines = readFileSync('public/_headers', 'utf8').split('\n');
  const rule = {};
  let isInRule = false;
  for (const line of lines) {
    if (!line.startsWith(' ') && line.trim() !== '' && !line.startsWith('#')) {
      isInRule = line.trim() === pattern;
    } else if (isInRule && line.startsWith('  ')) {
      const at = line.indexOf(':');
      rule[line.slice(0, at).trim().toLowerCase()] = line.slice(at + 1).trim();
    }
  }
  return rule;
}

const FOLDER_HEADERS = { ...headersRule('/*'), ...headersRule('/data/signboards/*') };

function assertFolderHeaders(response, label) {
  assert.ok(Object.keys(FOLDER_HEADERS).length >= 5, 'public/_headers has both rules');
  for (const [name, value] of Object.entries(FOLDER_HEADERS)) {
    assert.equal(response.headers.get(name), value, `${label}: ${name}`);
  }
}

test('a board in the bucket is read from it, with the folder headers public/_headers names', async () => {
  const ASSETS = files();
  const SIGNBOARDS = bucket({ [BOARD]: SVG });
  const response = await serve(`/data/signboards/${BOARD}`, { ASSETS, SIGNBOARDS });
  assert.equal(response.status, 200);
  assert.equal(await response.text(), SVG);
  assert.equal(response.headers.get('content-type'), 'image/svg+xml');
  assert.equal(response.headers.get('etag'), `"etag-${BOARD}"`);
  assertFolderHeaders(response, 'from the bucket');
  assert.deepEqual(ASSETS.asked, []);
});

test('a board the bucket lacks is the site file, with the same headers', async () => {
  const ASSETS = files({ [BOARD]: { body: SVG, headers: { 'content-type': 'image/svg+xml' } } });
  for (const SIGNBOARDS of [bucket(), undefined]) {
    const response = await serve(`/data/signboards/${BOARD}`, { ASSETS, SIGNBOARDS });
    assert.equal(response.status, 200);
    assert.equal(await response.text(), SVG);
    assertFolderHeaders(response, SIGNBOARDS ? 'missing from the bucket' : 'no binding');
  }
});

test('a board in neither place is a 404 that is never cached, not the map page', async () => {
  const response = await serve(`/data/signboards/${OTHER_BOARD}`, {
    ASSETS: files(),
    SIGNBOARDS: bucket({ [BOARD]: SVG }),
  });
  assert.equal(response.status, 404);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.doesNotMatch(await response.text(), /doctype/i);
});

test("a browser's current copy is a 304 with no body; HEAD has none either", async () => {
  const env = { ASSETS: files(), SIGNBOARDS: bucket({ [BOARD]: SVG }) };
  const current = await serve(`/data/signboards/${BOARD}`, env, {
    headers: { 'if-none-match': `"etag-${BOARD}"` },
  });
  assert.equal(current.status, 304);
  assert.equal(await current.text(), '');
  const head = await serve(`/data/signboards/${BOARD}`, env, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});

test('only a uuid-named SVG is looked for in the bucket; the folder licence is the site file', async () => {
  const SIGNBOARDS = bucket();
  const ASSETS = files({
    'LICENSE.md': { body: '# Licence', headers: { 'content-type': 'text/markdown' } },
  });
  const licence = await serve('/data/signboards/LICENSE.md', { ASSETS, SIGNBOARDS });
  assert.equal(licence.status, 200);
  assert.equal(await licence.text(), '# Licence');
  assertFolderHeaders(licence, 'LICENSE.md');
  for (const name of ['NOTES.md', BOARD.toUpperCase(), `x${BOARD}`]) {
    const response = await serve(`/data/signboards/${name}`, { ASSETS, SIGNBOARDS });
    assert.equal(response.status, 404, name);
  }
  assert.deepEqual(SIGNBOARDS.asked, []);
});

test('wrangler.jsonc sends the folder to the script and binds the bucket for production and Previews', () => {
  const config = JSON.parse(
    readFileSync('wrangler.jsonc', 'utf8')
      .replace(/^\s*\/\/.*$/gm, '')
      .replace(/,(\s*[}\]])/g, '$1'),
  );
  assert.ok(config.assets.run_worker_first.includes('/data/signboards/*'));
  const binding = { binding: 'SIGNBOARDS', bucket_name: 'para-signboards' };
  assert.deepEqual(config.r2_buckets, [binding]);
  assert.deepEqual(config.previews.r2_buckets, [binding]);
});
