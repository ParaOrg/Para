// The site Worker's pages: every address but /api/* is the built file, on the production site and
// on a Preview alike, with the static-assets binding stood in for. The route report has its own
// checks (report-worker-test.mjs).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/site-worker-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import site from '../../workers/site/src/index.ts';

const PRODUCTION = ['www.para-commute.org', 'para-commute.org', 'para.para-ph-info.workers.dev'];
const PREVIEWS = ['staging-para.para-ph-info.workers.dev', 'localhost'];

/** A stand-in for the assets binding: each address answers with its own body and type. */
function assets() {
  const asked = [];
  const fetch = async (request) => {
    const { pathname } = new URL(request.url);
    asked.push(pathname);
    const type = pathname.endsWith('.js')
      ? 'text/javascript'
      : pathname.endsWith('.svg')
        ? 'image/svg+xml'
        : 'text/html; charset=utf-8';
    return new Response(`built ${pathname}`, { headers: { 'content-type': type } });
  };
  return { fetch, asked };
}

const serve = (url, ASSETS) => site.fetch(new Request(url), { ASSETS }, { waitUntil: () => {} });

test('every host serves the map, its offline worker, the editor and the contributor page as built', async () => {
  for (const host of [...PRODUCTION, ...PREVIEWS]) {
    for (const path of ['/', '/sw.js', '/studio/', '/contribute/', '/some/route']) {
      const binding = assets();
      const response = await serve(`https://${host}${path}`, binding);
      assert.equal(response.status, 200, `${host}${path}`);
      assert.equal(await response.text(), `built ${path}`, `${host}${path}`);
      assert.deepEqual(binding.asked, [path], `${host}${path}`);
    }
  }
});

test('every host serves the download page and its pictures as built, the production site among them', async () => {
  for (const host of [...PRODUCTION, ...PREVIEWS]) {
    for (const path of ['/app/', '/app/para-logo.svg']) {
      const response = await serve(`https://${host}${path}`, assets());
      assert.equal(response.status, 200, `${host}${path}`);
      assert.equal(await response.text(), `built ${path}`, `${host}${path}`);
    }
  }
});

test('an /api/ address never reaches the built files: an unknown one is a JSON 404', async () => {
  for (const host of [...PRODUCTION, ...PREVIEWS]) {
    const binding = assets();
    const response = await serve(`https://${host}/api/unknown`, binding);
    assert.equal(response.status, 404, host);
    assert.deepEqual(await response.json(), { code: 'not_found' }, host);
    assert.deepEqual(binding.asked, [], host);
  }
});
