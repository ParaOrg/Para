// The contributor page, off on the production site (workers/site/src/contributor-page-off.ts,
// docs/adr/0019): there every address under /contribute is a 302 to the map but /contribute/sw.js,
// the page's retiring worker; every Preview, staging's among them, and a local server serve the
// page as built. The public map's own rule (src/app/public-map/contributor-page-hosts.ts), which
// keeps its tabs to where the page is on, is checked to agree. The static-assets binding is stood
// in for.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/site-contributor-page-off-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import site from '../../workers/site/src/index.ts';
import { isContributorPageOff } from '../../workers/site/src/contributor-page-off.ts';
import { RETIRING_CONTRIBUTE_WORKER } from '../../workers/site/src/retiring-contribute-worker.ts';
import { isContributorPageOn } from '../../src/app/public-map/contributor-page-hosts.ts';

const PRODUCTION = [
  'para.ph',
  'para.ph.',
  'PARA.PH',
  'www.para.ph',
  'para.para-ph-info.workers.dev',
  'evil-para.para-ph-info.workers.dev.example.com',
];
const PREVIEWS = [
  'staging-para.para-ph-info.workers.dev',
  'claude-contribute-off-para.para-ph-info.workers.dev',
  'd5971c15-para.para-ph-info.workers.dev',
  'Staging-Para.para-ph-info.workers.dev.',
  'localhost',
  '127.0.0.1',
];
const OLD = ['www.para-commute.org', 'para-commute.org'];

/** A stand-in for the assets binding: each address answers with its own body and type. */
function assets() {
  const asked = [];
  const fetch = async (request) => {
    const { pathname } = new URL(request.url);
    asked.push(pathname);
    const isFile = /\.(?!html?$)[a-z0-9]+$/i.test(pathname);
    const type = isFile ? 'text/javascript' : 'text/html; charset=utf-8';
    return new Response(`built ${pathname}`, { headers: { 'content-type': type } });
  };
  return { fetch, asked };
}

const serve = (url, ASSETS = assets(), init) =>
  site.fetch(new Request(url, init), { ASSETS }, { waitUntil: () => {} });

const OFF_PATHS = [
  '/contribute/',
  '/contribute',
  '/contribute/x?y=1',
  '/contribute/?view=history#profile',
  '/contribute/index.html',
  '/contribute/manifest.webmanifest',
];

test('on the production site, /contribute/ and every address under it are a 302 to the map, query dropped', async () => {
  for (const host of PRODUCTION) {
    for (const path of OFF_PATHS) {
      for (const method of ['GET', 'HEAD', 'POST']) {
        const binding = assets();
        const response = await serve(`https://${host}${path}`, binding, { method });
        const label = `${method} ${host}${path}`;
        assert.equal(response.status, 302, label);
        assert.equal(response.headers.get('location'), new URL('/', `https://${host}`).href, label);
        assert.equal(response.headers.get('cache-control'), 'no-store', label);
        assert.deepEqual(binding.asked, [], label);
      }
    }
  }
});

test("on the production site, /contribute/sw.js is the page's retiring worker, never the built one", async () => {
  for (const host of PRODUCTION) {
    const binding = assets();
    const response = await serve(`https://${host}/contribute/sw.js`, binding);
    assert.equal(response.status, 200, host);
    assert.equal(await response.text(), RETIRING_CONTRIBUTE_WORKER, host);
    assert.equal(response.headers.get('content-type'), 'text/javascript; charset=utf-8', host);
    assert.match(response.headers.get('cache-control') ?? '', /no-store/, host);
    assert.deepEqual(binding.asked, [], host);
  }
});

test('every Preview, staging among them, and a local server serve the contributor page as built', async () => {
  for (const host of PREVIEWS) {
    for (const path of ['/contribute/', '/contribute/sw.js', '/contribute/?view=history']) {
      const binding = assets();
      const response = await serve(`https://${host}${path}`, binding);
      const { pathname } = new URL(path, 'https://x');
      assert.equal(response.status, 200, `${host}${path}`);
      assert.equal(await response.text(), `built ${pathname}`, `${host}${path}`);
      assert.deepEqual(binding.asked, [pathname], `${host}${path}`);
    }
  }
});

test('an address that only starts like /contribute is not the contributor page', async () => {
  for (const path of ['/contributors', '/contribute-now']) {
    const response = await serve(`https://para.ph${path}`);
    assert.equal(response.status, 200, path);
  }
});

test('an old /contribute/ link ends on the map at para.ph, in two hops and no loop', async () => {
  for (const host of OLD) {
    for (const path of ['/contribute/', '/contribute/?view=history', '/contribute']) {
      const first = await serve(`https://${host}${path}`);
      assert.equal(first.status, 302, `${host}${path}`);
      const next = new URL(first.headers.get('location') ?? '');
      assert.equal(next.origin, 'https://para.ph', `${host}${path}`);
      const second = await serve(next.toString());
      assert.equal(second.status, 302, `${host}${path}`);
      assert.equal(second.headers.get('location'), 'https://para.ph/', `${host}${path}`);
      const map = await serve('https://para.ph/');
      assert.equal(map.status, 200, `${host}${path}`);
    }
    const worker = await serve(`https://${host}/contribute/sw.js`);
    assert.equal(await worker.text(), RETIRING_CONTRIBUTE_WORKER, host);
  }
});

test("the public map's tab rule and the edge's agree on where the contributor page is on", () => {
  for (const host of [...PRODUCTION, ...OLD]) {
    assert.equal(isContributorPageOff(host), true, host);
    assert.equal(isContributorPageOn(host), false, host);
  }
  for (const host of PREVIEWS) {
    assert.equal(isContributorPageOff(host), false, host);
    assert.equal(isContributorPageOn(host), true, host);
  }
});
