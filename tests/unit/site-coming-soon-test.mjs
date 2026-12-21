// The site Worker's Coming soon (workers/site/src/coming-soon.ts): which hosts show it, which
// addresses it takes, and what it serves, with the static-assets binding stood in for.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/site-coming-soon-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  COMING_SOON_PATH,
  isComingSoonHost,
  servePage,
  showsComingSoon,
} from '../../workers/site/src/coming-soon.ts';

import { readWranglerConfig, runsWorkerFirst } from './fixtures/run-worker-first.mjs';

test('the production site shows it: the custom domain, bare and www, the Worker on workers.dev, and any name no one listed', () => {
  for (const host of [
    'para.ph',
    'www.para.ph',
    'para.ph.',
    'www.para-commute.org',
    'para-commute.org',
    'para.para-ph-info.workers.dev',
    'www.para-commute.org.',
    'para.para-ph-info.workers.dev.',
    'WWW.Para-Commute.org',
    'tiles.para-commute.org',
    'para-commute.org.example.com',
    'staging-para.other-account.workers.dev',
    'para.para-ph-info.workers.dev.example.com',
  ])
    assert.equal(isComingSoonHost(host), true, host);
});

test('every Preview keeps the map, staging and version previews among them, and so does a local server', () => {
  for (const host of [
    'staging-para.para-ph-info.workers.dev',
    'staging-para.para-ph-info.workers.dev.',
    'claude-coming-soon-para.para-ph-info.workers.dev',
    '1a2b3c4d-para.para-ph-info.workers.dev',
    'localhost',
    '127.0.0.1',
  ])
    assert.equal(isComingSoonHost(host), false, host);
});

const WWW = 'www.para-commute.org';
const WORKERS_DEV = 'para.para-ph-info.workers.dev';

test('a page takes it, but the editor, the contributor page and Coming soon itself are kept', () => {
  for (const path of ['/', '/index.html', '/route/123', '/studio/review', '/contribute/x'])
    assert.equal(showsComingSoon(path, 'text/html; charset=utf-8', WWW), true, path);
  for (const path of ['/studio/', '/contribute/', COMING_SOON_PATH])
    assert.equal(showsComingSoon(path, 'text/html', WWW), false, path);
});

test('the editor is kept on www.para-commute.org and para.ph alone, where Access guards it', () => {
  for (const host of ['www.para-commute.org', 'para.ph'])
    assert.equal(showsComingSoon('/studio/', 'text/html', host), false, host);
  for (const host of [
    WORKERS_DEV,
    `${WORKERS_DEV}.`,
    'www.para-commute.org.',
    'para-commute.org',
    'para.ph.',
    'www.para.ph',
    'studio.para.ph',
    'tiles.para.ph',
  ])
    assert.equal(showsComingSoon('/studio/', 'text/html', host), true, host);
  for (const host of [WORKERS_DEV, 'www.para-commute.org.', 'para.ph'])
    assert.equal(showsComingSoon('/contribute/', 'text/html', host), false, host);
});

test('files are served as they are: scripts, data, pictures, robots.txt', () => {
  assert.equal(showsComingSoon('/contribute/sw.js', 'text/javascript', WWW), false);
  assert.equal(showsComingSoon('/data/signboards/a.svg', 'image/svg+xml', WWW), false);
  assert.equal(showsComingSoon('/manifest.webmanifest', 'application/manifest+json', WWW), false);
  assert.equal(showsComingSoon('/robots.txt', 'text/plain', WWW), false);
  assert.equal(showsComingSoon('/index.html', null, WWW), false);
});

/**
 * A stand-in for the assets binding: the map's page, 200, for any address it is not told
 * otherwise, and 304 for a request to `etagPath` carrying the page's validator `etag`.
 */
function assets(pages = {}, { etag, etagPath = '/' } = {}) {
  const asked = [];
  const methods = [];
  return {
    asked,
    methods,
    fetch: async (request) => {
      const { pathname } = new URL(request.url);
      asked.push(pathname);
      methods.push(request.method);
      if (etag && pathname === etagPath && request.headers.get('if-none-match') === etag) {
        return new Response(null, { status: 304 });
      }
      const page = pages[pathname] ?? { body: 'the map', type: 'text/html' };
      return new Response(page.body, { headers: { 'content-type': page.type } });
    },
  };
}

const COMING_SOON = { [COMING_SOON_PATH]: { body: 'coming soon', type: 'text/html' } };

test('on the production site, / and any other page answer with Coming soon, 200 and noindex', async () => {
  for (const path of [
    '/',
    '/?route=12',
    '/route/123',
    '/studio/review',
    '/assets/made-up.js',
    '/icons/made-up',
    '/data/made-up.json',
  ]) {
    const binding = assets(COMING_SOON);
    const response = await servePage(new Request(`https://www.para-commute.org${path}`), binding);
    assert.equal(response.status, 200, path);
    assert.equal(await response.text(), 'coming soon', path);
    assert.equal(response.headers.get('x-robots-tag'), 'noindex', path);
    assert.equal(binding.asked.at(-1), COMING_SOON_PATH, path);
  }
});

test("a browser that kept the map's page still gets Coming soon, never a 304 onto its copy", async () => {
  const binding = assets(COMING_SOON, { etag: '"map"' });
  const request = new Request('https://www.para-commute.org/', {
    headers: { 'if-none-match': '"map"' },
  });
  const response = await servePage(request, binding);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'coming soon');
});

test("a file's 304 is passed on with one read of the files", async () => {
  const asked = [];
  const binding = {
    fetch: async (request) => {
      asked.push(new URL(request.url).pathname);
      return new Response(null, { status: 304 });
    },
  };
  for (const path of ['/data/index.v6.json', '/assets/index-abc.js', '/contribute/sw.js']) {
    asked.length = 0;
    const request = new Request(`https://www.para-commute.org${path}`, {
      headers: { 'if-none-match': '"file"' },
    });
    const response = await servePage(request, binding);
    assert.equal(response.status, 304, path);
    assert.deepEqual(asked, [path], path);
  }
});

test('on a Preview, / is the map, asked once', async () => {
  const binding = assets();
  const response = await servePage(
    new Request('https://staging-para.para-ph-info.workers.dev/'),
    binding,
  );
  assert.equal(await response.text(), 'the map');
  assert.deepEqual(binding.asked, ['/']);
});

test('on the production site, the editor, the contributor page and their files are served as they are', async () => {
  const binding = assets({
    '/contribute/sw.js': { body: 'contributor worker', type: 'text/javascript' },
    '/old-app-cleanup.js': { body: 'cleanup', type: 'text/javascript' },
  });
  for (const [path, body] of [
    ['/studio/', 'the map'],
    ['/contribute/', 'the map'],
    ['/contribute/sw.js', 'contributor worker'],
    ['/old-app-cleanup.js', 'cleanup'],
  ]) {
    const response = await servePage(new Request(`https://www.para-commute.org${path}`), binding);
    assert.equal(await response.text(), body, path);
  }
  assert.deepEqual(binding.asked, [
    '/studio/',
    '/contribute/',
    '/contribute/sw.js',
    '/old-app-cleanup.js',
  ]);
});

test('on para.ph the editor is served as built, and any other page under it is Coming soon', async () => {
  const editor = assets(COMING_SOON);
  const response = await servePage(new Request('https://para.ph/studio/'), editor);
  assert.equal(await response.text(), 'the map');
  assert.deepEqual(editor.asked, ['/studio/']);
  for (const path of ['/', '/studio/nothing']) {
    const binding = assets(COMING_SOON);
    const page = await servePage(new Request(`https://para.ph${path}`), binding);
    assert.equal(await page.text(), 'coming soon', path);
    assert.equal(page.headers.get('x-robots-tag'), 'noindex', path);
  }
});

test("on the Worker's workers.dev host, the editor and any page under it are Coming soon", async () => {
  for (const path of ['/studio/', '/studio/?map=osm', '/studio/nothing']) {
    const binding = assets(COMING_SOON);
    const response = await servePage(new Request(`https://${WORKERS_DEV}${path}`), binding);
    assert.equal(await response.text(), 'coming soon', path);
    assert.equal(response.headers.get('x-robots-tag'), 'noindex', path);
  }
  const contributor = await servePage(
    new Request(`https://${WORKERS_DEV}/contribute/`),
    assets(COMING_SOON),
  );
  assert.equal(await contributor.text(), 'the map');
});

const STUDIO_FILES = {
  '/studio/assets/studio-abc.js': { body: 'the editor', type: 'text/javascript' },
  '/studio/assets/studio-abc.css': { body: 'its styles', type: 'text/css' },
};

test("where the editor's page is shut, its built files are not found, never stored, and never read", async () => {
  for (const host of [WORKERS_DEV, 'www.para.ph', 'para.ph.']) {
    for (const path of Object.keys(STUDIO_FILES)) {
      const binding = assets(STUDIO_FILES);
      const response = await servePage(new Request(`https://${host}${path}`), binding);
      assert.equal(response.status, 404, `${host}${path}`);
      assert.equal(response.headers.get('cache-control'), 'no-store', `${host}${path}`);
      assert.deepEqual(binding.asked, [], `${host}${path}`);
    }
  }
});

test('where Access guards the editor, and on a Preview, its built files are served as built', async () => {
  for (const host of ['para.ph', WWW, 'staging-para.para-ph-info.workers.dev']) {
    for (const [path, { body }] of Object.entries(STUDIO_FILES)) {
      const binding = assets(STUDIO_FILES);
      const response = await servePage(new Request(`https://${host}${path}`), binding);
      assert.equal(response.status, 200, `${host}${path}`);
      assert.equal(await response.text(), body, `${host}${path}`);
      assert.deepEqual(binding.asked, [path], `${host}${path}`);
    }
  }
});

test("on the Worker's workers.dev host, a browser that kept the editor gets Coming soon, never a 304", async () => {
  const binding = assets(COMING_SOON, { etag: '"editor"', etagPath: '/studio/' });
  const request = new Request(`https://${WORKERS_DEV}/studio/`, {
    headers: { 'if-none-match': '"editor"' },
  });
  const response = await servePage(request, binding);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'coming soon');
  assert.equal(binding.asked.at(-1), COMING_SOON_PATH);
});

test("on the Worker's workers.dev host, a HEAD for the editor is answered with Coming soon's", async () => {
  const binding = assets(COMING_SOON);
  const response = await servePage(
    new Request(`https://${WORKERS_DEV}/studio/`, { method: 'HEAD' }),
    binding,
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-robots-tag'), 'noindex');
  assert.equal(binding.asked.at(-1), COMING_SOON_PATH);
  assert.deepEqual(binding.methods, ['HEAD', 'HEAD']);
});

test('on the production site, a redirect the files answer with is passed on as it is', async () => {
  const binding = {
    fetch: async () => new Response(null, { status: 307, headers: { location: '/studio/' } }),
  };
  const response = await servePage(new Request('https://www.para-commute.org/studio'), binding);
  assert.equal(response.status, 307);
  assert.equal(response.headers.get('location'), '/studio/');
});

test('wrangler.jsonc runs the Worker first for every address, files and made-up ones too', () => {
  const rules = readWranglerConfig().assets.run_worker_first;
  for (const path of [
    '/',
    '/index.html',
    '/sw.js',
    '/manifest.webmanifest',
    '/robots.txt',
    '/route/123',
    '/studio/',
    '/studio/nothing',
    '/contribute/',
    '/coming-soon/',
    '/app/',
    '/api/report',
    '/data/signboards/a.svg',
    '/data/nothing',
    '/assets/index-abc.js',
    '/assets/made-up.js',
    '/icons/favicon.png',
    '/data/index.v6.json',
  ])
    assert.equal(runsWorkerFirst(rules, path), true, path);
});

test('on the production site, the release notes are not found, never stored, and never read', async () => {
  for (const host of ['www.para-commute.org', 'para-commute.org', 'www.para-commute.org.']) {
    const binding = assets({ '/whats-new.json': { body: '[]', type: 'application/json' } });
    for (const method of ['GET', 'HEAD']) {
      const request = new Request(`https://${host}/whats-new.json?v=1`, { method });
      const response = await servePage(request, binding);
      assert.equal(response.status, 404, `${method} ${host}`);
      assert.equal(response.headers.get('cache-control'), 'no-store', `${method} ${host}`);
    }
    assert.deepEqual(binding.asked, [], host);
  }
});

test('on a Preview, staging among them, the release notes are the built file', async () => {
  const binding = assets({ '/whats-new.json': { body: '[]', type: 'application/json' } });
  const response = await servePage(
    new Request('https://staging-para.para-ph-info.workers.dev/whats-new.json'),
    binding,
  );
  assert.equal(response.status, 200);
  assert.equal(await response.text(), '[]');
  assert.deepEqual(binding.asked, ['/whats-new.json']);
});
