// The old address, www.para-commute.org: its pages send people to para.ph, keeping the path and
// query, while its files, /data/ among them, are served as before for old Android apps and any old
// page still open. Every other host is untouched. The static-assets binding is stood in for.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/site-old-address-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import site from '../../workers/site/src/index.ts';
import { isOldHost, isPageAddress } from '../../workers/site/src/old-address.ts';
import { RETIRING_CONTRIBUTE_WORKER } from '../../workers/site/src/retiring-contribute-worker.ts';
import { RETIRING_WORKER } from '../../workers/site/src/retiring-worker.ts';

const OLD_HOSTS = ['www.para-commute.org', 'para-commute.org'];
const OTHER_HOSTS = [
  'para.ph',
  'www.para.ph',
  'para.para-ph-info.workers.dev',
  'staging-para.para-ph-info.workers.dev',
  'claude-x-para.para-ph-info.workers.dev',
  'localhost',
];

/** A stand-in for the assets binding: each address answers with its own body and type. */
function assets() {
  const asked = [];
  const fetch = async (request) => {
    const { pathname } = new URL(request.url);
    asked.push(pathname);
    const isFile = /\.(?!html?$)[a-z0-9]+$/i.test(pathname);
    const type = isFile ? 'application/octet-stream' : 'text/html; charset=utf-8';
    return new Response(`built ${pathname}`, { headers: { 'content-type': type } });
  };
  return { fetch, asked };
}

const serve = (url, ASSETS, init) =>
  site.fetch(new Request(url, init), { ASSETS }, { waitUntil: () => {} });

const PAGES = [
  '/',
  '/?route=12',
  '/contribute/',
  '/contribute/?view=history&x=1',
  '/contribute',
  '/studio/',
  '/studio',
  '/studio/?map=osm',
  '/route/123',
  '/index.html',
  '/coming-soon/',
  '/apps',
];

test('the old hosts are www.para-commute.org and the bare domain, in any case, with or without a trailing dot', () => {
  for (const host of [...OLD_HOSTS, 'WWW.Para-Commute.org', 'www.para-commute.org.'])
    assert.equal(isOldHost(host), true, host);
  for (const host of [...OTHER_HOSTS, 'tiles.para-commute.org', 'para-commute.org.example.com'])
    assert.equal(isOldHost(host), false, host);
});

test('a page is any address but a file, /data/ and /api/', () => {
  for (const path of PAGES.map((page) => page.split('?')[0]))
    assert.equal(isPageAddress(path), true, path);
  for (const path of [
    '/data/index.v6.json',
    '/data/',
    '/data/lines/abc',
    '/data/signboards/LICENSE.md',
    '/api/report',
    '/assets/index-abc.js',
    '/contribute/assets/page-abc.js',
    '/icons/favicon.png',
    '/manifest.webmanifest',
    '/robots.txt',
    '/sw.js',
    '/contribute/sw.js',
  ])
    assert.equal(isPageAddress(path), false, path);
});

test('on the old hosts every page answers 302 to para.ph, same path and query, never stored', async () => {
  for (const host of OLD_HOSTS) {
    for (const path of PAGES) {
      for (const method of ['GET', 'HEAD']) {
        const binding = assets();
        const response = await serve(`https://${host}${path}`, binding, { method });
        const label = `${method} ${host}${path}`;
        assert.equal(response.status, 302, label);
        assert.equal(response.headers.get('location'), `https://para.ph${path}`, label);
        assert.equal(response.headers.get('cache-control'), 'no-store', label);
        assert.deepEqual(binding.asked, [], label);
      }
    }
  }
});

test('on the old hosts, the retired download page at /app goes straight to para.ph/, in one hop', async () => {
  for (const host of OLD_HOSTS) {
    for (const path of ['/app', '/app/', '/app/para-logo.svg', '/app/?from=poster']) {
      const binding = assets();
      const response = await serve(`https://${host}${path}`, binding);
      assert.equal(response.status, 302, `${host}${path}`);
      assert.equal(response.headers.get('location'), 'https://para.ph/', `${host}${path}`);
      assert.equal(response.headers.get('cache-control'), 'no-store', `${host}${path}`);
      assert.deepEqual(binding.asked, [], `${host}${path}`);
    }
  }
});
test('a path that looks like another host still lands on para.ph', async () => {
  for (const path of ['//evil.example/x', '/\\evil.example/x']) {
    const response = await serve(`https://www.para-commute.org${path}`, assets());
    assert.equal(new URL(response.headers.get('location')).origin, 'https://para.ph', path);
  }
});

test('on the old hosts, files and /data/ are served as built, with no redirect', async () => {
  for (const host of OLD_HOSTS) {
    for (const path of [
      '/data/index.v6.json',
      '/data/lines/abc.json',
      '/assets/index-abc.js',
      '/contribute/assets/page-abc.js',
      '/icons/favicon.png',
      '/manifest.webmanifest',
      '/robots.txt',
    ]) {
      const binding = assets();
      const response = await serve(`https://${host}${path}`, binding);
      assert.equal(response.status, 200, `${host}${path}`);
      assert.equal(await response.text(), `built ${path}`, `${host}${path}`);
      assert.deepEqual(binding.asked, [path], `${host}${path}`);
    }
  }
});

test("on the old hosts, /sw.js stays the map's retiring worker and /contribute/sw.js is the contributor page's", async () => {
  for (const host of OLD_HOSTS) {
    const binding = assets();
    const map = await serve(`https://${host}/sw.js`, binding);
    assert.equal(await map.text(), RETIRING_WORKER, host);
    const contribute = await serve(`https://${host}/contribute/sw.js`, binding);
    assert.equal(contribute.status, 200, host);
    assert.equal(await contribute.text(), RETIRING_CONTRIBUTE_WORKER, host);
    assert.equal(contribute.headers.get('content-type'), 'text/javascript; charset=utf-8');
    assert.match(contribute.headers.get('cache-control') ?? '', /no-store/);
    assert.equal(contribute.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(binding.asked, [], host);
  }
});

test('on the old hosts, a POST is never redirected, so it is not turned into a GET', async () => {
  const response = await serve('https://www.para-commute.org/api/report', assets(), {
    method: 'POST',
  });
  assert.notEqual(response.status, 302);
  const page = await serve('https://www.para-commute.org/', assets(), { method: 'POST' });
  assert.notEqual(page.status, 302);
});

test('para.ph, www.para.ph, workers.dev and every Preview are untouched: no redirect, the built contributor worker', async () => {
  for (const host of OTHER_HOSTS) {
    for (const path of ['/', '/contribute/', '/studio/', '/route/123']) {
      const response = await serve(`https://${host}${path}`, assets());
      assert.equal(response.status, 200, `${host}${path}`);
      assert.equal(response.headers.get('location'), null, `${host}${path}`);
    }
    const binding = assets();
    const worker = await serve(`https://${host}/contribute/sw.js`, binding);
    assert.equal(await worker.text(), 'built /contribute/sw.js', host);
    assert.deepEqual(binding.asked, ['/contribute/sw.js'], host);
  }
});
