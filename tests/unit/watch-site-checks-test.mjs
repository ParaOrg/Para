// The watch's checks of the site's addresses (scripts/watch/site-checks.mjs), fed fake answers: no
// request leaves the test.
//
//   node --test tests/unit/watch-site-checks-test.mjs
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  OLD_SITE,
  checkAllLeadToSite,
  checkLeadsToSite,
  checkPublishedMap,
  checkSite,
} from '../../scripts/watch/site-checks.mjs';

function fakeFetch(answers) {
  const asked = [];
  const fetchImpl = async (url, init = {}) => {
    asked.push({ url, redirect: init.redirect ?? 'follow' });
    const { status = 200, body = '', location } = answers[url] ?? { status: 404 };
    return new Response(status >= 300 && status < 400 ? null : body, {
      status,
      headers: location ? { location } : {},
    });
  };
  return { fetchImpl, asked };
}

// The production site's page: Coming soon, read from the file it serves.
const page = readFileSync(new URL('../../public/coming-soon/index.html', import.meta.url), 'utf8');
const mapPage = '<html><div id="root"><p>Loading map…</p></div></html>';
const SITE_PAGE = { 'https://para.ph/': { body: page } };
const to = (location, status = 302) => ({ status, location });

test('the site passes on Coming soon, and fails on an error, a parked page, the map or a redirect', async () => {
  assert.equal((await checkSite(fakeFetch(SITE_PAGE).fetchImpl)).ok, true);
  const down = fakeFetch({ 'https://para.ph/': { status: 522, body: 'oops' } });
  assert.match((await checkSite(down.fetchImpl)).answer, /522/);
  const parked = fakeFetch({ 'https://para.ph/': { body: 'Domain for sale' } });
  assert.match((await checkSite(parked.fetchImpl)).answer, /without Coming soon/);
  const map = fakeFetch({ 'https://para.ph/': { body: mapPage } });
  assert.match((await checkSite(map.fetchImpl)).answer, /shows the map's page, not Coming soon/);
  const moved = fakeFetch({ 'https://para.ph/': to('https://www.para.ph/') });
  assert.match((await checkSite(moved.fetchImpl)).answer, /answered 302/);
});

test('every old address leads to para.ph, in one hop or two, each followed by hand', async () => {
  const { fetchImpl, asked } = fakeFetch({
    ...SITE_PAGE,
    'https://www.para.ph/': to('https://para.ph/', 301),
    // Before the bare domain's rule names para.ph, it goes through www first.
    'https://para-commute.org/': to('https://www.para-commute.org/'),
    'https://www.para-commute.org/': to('https://para.ph/'),
  });
  const result = await checkAllLeadToSite(fetchImpl);
  assert.equal(result.ok, true, result.answer);
  assert.deepEqual(result.answer.split('\n'), [
    'https://www.para.ph/ 301 to https://para.ph/; 200 (Coming soon)',
    'https://para-commute.org/ 302 to https://www.para-commute.org/, 302 to https://para.ph/; 200 (Coming soon)',
    'https://www.para-commute.org/ 302 to https://para.ph/; 200 (Coming soon)',
  ]);
  assert.ok(asked.every((request) => request.redirect === 'manual'));
});

test('a Location relative to the hop is followed, and the chain still has to end at para.ph', async () => {
  const { fetchImpl } = fakeFetch({ ...SITE_PAGE, 'https://www.para.ph/': to('//para.ph/') });
  assert.equal((await checkLeadsToSite(fetchImpl, 'https://www.para.ph')).ok, true);
});

test('an old address that serves a page, or leads anywhere but para.ph, fails', async () => {
  const served = fakeFetch({ ...SITE_PAGE, 'https://www.para-commute.org/': { body: page } });
  const answer = (await checkLeadsToSite(served.fetchImpl, OLD_SITE)).answer;
  assert.match(answer, /answered 200, not a redirect/);
  for (const elsewhere of ['https://para.ph.example.com/', '/relative', 'https://para.ph/x']) {
    const away = fakeFetch({ ...SITE_PAGE, 'https://para-commute.org/': to(elsewhere) });
    const result = await checkLeadsToSite(away.fetchImpl, 'https://para-commute.org');
    assert.equal(result.ok, false, elsewhere);
    assert.match(result.answer, /ends at .*, not https:\/\/para\.ph\/$/, elsewhere);
  }
});

test('a chain that ends at para.ph without Coming soon fails, naming the chain', async () => {
  const { fetchImpl } = fakeFetch({
    'https://para.ph/': { body: mapPage },
    'https://www.para.ph/': to('https://para.ph/'),
  });
  const result = await checkLeadsToSite(fetchImpl, 'https://www.para.ph');
  assert.equal(result.ok, false);
  assert.match(
    result.answer,
    /^https:\/\/www\.para\.ph\/ 302 to https:\/\/para\.ph\/; .*map's page/,
  );
});

test('a redirect with no Location, or a loop, fails instead of running on', async () => {
  const bare = fakeFetch({ 'https://www.para.ph/': { status: 301 } });
  const noWhere = await checkLeadsToSite(bare.fetchImpl, 'https://www.para.ph');
  assert.match(noWhere.answer, /301 with no usable Location/);
  const loop = fakeFetch({
    'https://para-commute.org/': to('https://www.para-commute.org/'),
    'https://www.para-commute.org/': to('https://para-commute.org/'),
  });
  const result = await checkLeadsToSite(loop.fetchImpl, 'https://para-commute.org');
  assert.match(result.answer, /redirects more than 4 times/);
  assert.equal(loop.asked.length, 5);
});

test('one old address failing fails them all, and its own line says which', async () => {
  const { fetchImpl } = fakeFetch({
    ...SITE_PAGE,
    'https://www.para.ph/': to('https://para.ph/'),
    'https://para-commute.org/': to('https://para.ph/'),
    'https://www.para-commute.org/': { status: 522 },
  });
  const result = await checkAllLeadToSite(fetchImpl);
  assert.equal(result.ok, false);
  assert.match(result.answer.split('\n')[2], /^https:\/\/www\.para-commute\.org\/ answered 522/);
});

test('the published map passes when its index answers and parses, whatever its age', async () => {
  const url = 'https://para.ph/data/index.v6.json';
  const old = fakeFetch({ [url]: { body: '{"published_at":"2026-10-01T00:00:00Z"}' } });
  assert.equal((await checkPublishedMap(old.fetchImpl)).ok, true);
  const html = fakeFetch({ [url]: { body: '<html>' } });
  assert.match((await checkPublishedMap(html.fetchImpl)).answer, /not JSON/);
  const empty = fakeFetch({ [url]: { body: '{}' } });
  assert.match((await checkPublishedMap(empty.fetchImpl)).answer, /no readable/);
  const gone = fakeFetch({});
  assert.match((await checkPublishedMap(gone.fetchImpl)).answer, /404/);
});

test('the old address serves the map file itself: a redirect fails, even to the same file', async () => {
  const url = `${OLD_SITE}/data/index.v6.json`;
  const served = fakeFetch({ [url]: { body: '{"published_at":"2026-12-18T00:00:00Z"}' } });
  const result = await checkPublishedMap(served.fetchImpl, OLD_SITE);
  assert.equal(result.ok, true);
  assert.equal(result.answer, `${url} 200, published_at 2026-12-18T00:00:00Z`);
  assert.deepEqual(served.asked, [{ url, redirect: 'manual' }]);
  const moved = fakeFetch({ [url]: to('https://para.ph/data/index.v6.json', 301) });
  const redirected = await checkPublishedMap(moved.fetchImpl, OLD_SITE);
  assert.equal(redirected.ok, false);
  assert.match(
    redirected.answer,
    /answered 301 to https:\/\/para\.ph\/data\/index\.v6\.json, not the file/,
  );
});
