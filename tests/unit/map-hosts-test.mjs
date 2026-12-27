// Where the public map is on show (src/shared/config/map-hosts.ts), the hosts the site Worker
// keeps the map on rather than Coming soon (workers/site/src/coming-soon.ts): the two rules are
// written twice, for the page and for the edge, and checked here to agree.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/map-hosts-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isMapHost } from '../../src/shared/config/map-hosts.ts';
import { isComingSoonHost } from '../../workers/site/src/coming-soon.ts';

const MAP_HOSTS = [
  'claude-app-tabs-para.para-ph-info.workers.dev',
  'staging-para.para-ph-info.workers.dev',
  'd5971c15-para.para-ph-info.workers.dev',
  'Staging-Para.para-ph-info.workers.dev.',
  'localhost',
  '127.0.0.1',
];

const COMING_SOON_HOSTS = [
  'para.ph',
  'para.ph.',
  'www.para.ph',
  'www.para-commute.org',
  'www.para-commute.org.',
  'para-commute.org',
  'para.para-ph-info.workers.dev',
  'staging.para-commute.org',
  'evil-para.para-ph-info.workers.dev.example.com',
  'para-app.vercel.app',
];

test("a branch's Preview, staging's, a version preview's and a local server show the map", () => {
  for (const host of MAP_HOSTS) assert.equal(isMapHost(host), true, host);
});

test('production, its bare domain, the Worker’s own address and any other name show Coming soon', () => {
  for (const host of COMING_SOON_HOSTS) assert.equal(isMapHost(host), false, host);
});

test('the page and the site Worker agree on every host: the map where there is no Coming soon', () => {
  for (const host of [...MAP_HOSTS, ...COMING_SOON_HOSTS]) {
    assert.equal(isMapHost(host), !isComingSoonHost(host), host);
  }
});
