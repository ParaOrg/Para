// The site Worker's pages: on a Preview every address but /api/* and /app is the built file; on
// the production site a page but the editor's and the contributor page's is Coming soon and /sw.js
// the retiring worker; on the old address a page redirects to para.ph; and /app redirects to the
// map everywhere. The static-assets binding is stood in for. Coming soon
// (site-coming-soon-test.mjs), the retiring worker (site-retiring-worker-test.mjs), the old address
// (site-old-address-test.mjs) and the route report (report-worker-test.mjs) have their own.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/site-worker-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import site from '../../workers/site/src/index.ts';
import { hasAppTabs } from '../../src/app/public-map/app-tabs-hosts.ts';

const PRODUCTION = ['para.ph', 'para.para-ph-info.workers.dev'];
const OLD = ['www.para-commute.org', 'para-commute.org'];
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
        : pathname.endsWith('.txt')
          ? 'text/plain'
          : 'text/html; charset=utf-8';
    return new Response(`built ${pathname}`, { headers: { 'content-type': type } });
  };
  return { fetch, asked };
}

const serve = (url, ASSETS) => site.fetch(new Request(url), { ASSETS }, { waitUntil: () => {} });

test('every Preview serves the map, its offline worker, the editor and the contributor page as built', async () => {
  for (const host of PREVIEWS) {
    for (const path of ['/', '/sw.js', '/studio/', '/contribute/', '/some/route']) {
      const binding = assets();
      const response = await serve(`https://${host}${path}`, binding);
      assert.equal(response.status, 200, `${host}${path}`);
      assert.equal(await response.text(), `built ${path}`, `${host}${path}`);
      assert.deepEqual(binding.asked, [path], `${host}${path}`);
    }
  }
});

test('the production site answers the map and any other page with Coming soon, at the same address', async () => {
  for (const host of PRODUCTION) {
    for (const path of ['/', '/?route=12', '/some/route', '/index.html', '/studio/nothing']) {
      const binding = assets();
      const response = await serve(`https://${host}${path}`, binding);
      assert.equal(response.status, 200, `${host}${path}`);
      assert.equal(await response.text(), 'built /coming-soon/', `${host}${path}`);
    }
  }
});

test("the old address sends the editor to para.ph, and the Worker's workers.dev host shows Coming soon", async () => {
  for (const host of OLD) {
    const response = await serve(`https://${host}/studio/`, assets());
    assert.equal(response.status, 302, host);
    assert.equal(response.headers.get('location'), 'https://para.ph/studio/', host);
  }
  const response = await serve('https://para.para-ph-info.workers.dev/studio/', assets());
  assert.equal(await response.text(), 'built /coming-soon/');
});

test('the production site serves the contributor page and files as built', async () => {
  for (const host of PRODUCTION) {
    for (const path of ['/contribute/', '/contribute/sw.js', '/robots.txt']) {
      const binding = assets();
      const response = await serve(`https://${host}${path}`, binding);
      assert.equal(await response.text(), `built ${path}`, `${host}${path}`);
      assert.deepEqual(binding.asked, [path], `${host}${path}`);
    }
  }
});

test('the production site answers /sw.js with the retiring worker, never the built one', async () => {
  for (const host of [...PRODUCTION, ...OLD]) {
    const binding = assets();
    const response = await serve(`https://${host}/sw.js`, binding);
    assert.match(await response.text(), /removes the installed copy/, host);
    assert.deepEqual(binding.asked, [], host);
  }
});

test('every host but the old address redirects /app and everything under it to its own map, with a 302', async () => {
  for (const host of [...PRODUCTION, ...PREVIEWS]) {
    for (const path of ['/app', '/app/', '/app/para-logo.svg', '/app/?from=poster']) {
      const binding = assets();
      const response = await serve(`https://${host}${path}`, binding);
      assert.equal(response.status, 302, `${host}${path}`);
      assert.equal(response.headers.get('location'), `https://${host}/`, `${host}${path}`);
      assert.deepEqual(binding.asked, [], `${host}${path}`);
    }
  }
});

test('an address that only starts like /app is served as built', async () => {
  for (const path of ['/apps', '/application']) {
    const response = await serve(`https://para.ph${path}`, assets());
    assert.equal(response.status, 200, path);
  }
});

test('an /api/ address never reaches the built files: an unknown one is a JSON 404', async () => {
  for (const host of [...PRODUCTION, ...OLD, ...PREVIEWS]) {
    const binding = assets();
    const response = await serve(`https://${host}/api/unknown`, binding);
    assert.equal(response.status, 404, host);
    assert.deepEqual(await response.json(), { code: 'not_found' }, host);
    assert.deepEqual(binding.asked, [], host);
  }
});

// Unlisted, not off: rides a phone has not sent yet need the page, and its live worker (ADR 0019).
test('para.ph serves the contributor page, and /contribute/sw.js is its live worker', async () => {
  for (const path of ['/contribute/', '/contribute/sw.js']) {
    const binding = assets();
    const response = await serve(`https://para.ph${path}`, binding);
    assert.equal(response.status, 200, path);
    assert.equal(await response.text(), `built ${path}`, path);
    assert.deepEqual(binding.asked, [path], path);
  }
});

test("the public map's App tabs, which link to the contributor page, are not on production", () => {
  for (const host of [...PRODUCTION, ...OLD]) assert.equal(hasAppTabs(host), false, host);
  for (const host of PREVIEWS) assert.equal(hasAppTabs(host), true, host);
});
