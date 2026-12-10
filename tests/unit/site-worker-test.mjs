// The site Worker's pages: what it answers for a page on the production site and on a Preview,
// with the static-assets binding stood in for. The route report has its own checks
// (report-worker-test.mjs).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/site-worker-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import site from '../../workers/site/src/index.ts';
import { isProductionHost } from '../../workers/site/src/app-page.ts';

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

test('the production hosts are the custom domain, bare and www, and the Worker on workers.dev', () => {
  for (const host of PRODUCTION) assert.equal(isProductionHost(host), true, host);
  for (const host of [...PREVIEWS, 'tiles.para-commute.org', 'para-commute.org.example.com'])
    assert.equal(isProductionHost(host), false, host);
});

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

test('on the production site the download page redirects to the map; its pictures are served', async () => {
  for (const host of PRODUCTION) {
    for (const path of ['/app/', '/app']) {
      const response = await serve(`https://${host}${path}`, assets());
      assert.equal(response.status, 302, `${host}${path}`);
      assert.equal(response.headers.get('location'), `https://${host}/`, `${host}${path}`);
    }
    const logo = await serve(`https://${host}/app/para-logo.svg`, assets());
    assert.equal(await logo.text(), 'built /app/para-logo.svg');
  }
});

test('every Preview, staging among them, shows the download page', async () => {
  for (const host of PREVIEWS) {
    const response = await serve(`https://${host}/app/`, assets());
    assert.equal(response.status, 200, host);
    assert.equal(await response.text(), 'built /app/', host);
  }
});
