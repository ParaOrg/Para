// What's new's store (whats-new-store.ts): read once for every screen, and read again, once, when
// the update card asks for a waiting version's notes and the read it has was asked before that
// version waited (the changelog page opened earlier in the visit).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/whats-new-store-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createWhatsNewStore } from '../../src/features/published-map/whats-new-store.ts';

const OLD = { releases: [{ release: '2026-12-11', date: '2026-12-11', fixes: ['Old.'] }] };
const NEW = { releases: [{ release: '2026-12-15', date: '2026-12-15', fixes: ['New.'] }] };

/** A read the test answers by hand, and every read asked of it, in order. */
function reader() {
  const asked = [];
  const read = () =>
    new Promise((resolve, reject) => {
      asked.push({ resolve, reject });
    });
  return { read, asked };
}

/** Lets the answered reads' callbacks run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const releasesOf = (state) => (state.status === 'ready' ? state.releases[0].release : state.status);

test('every screen shares one read', async () => {
  const { read, asked } = reader();
  const store = createWhatsNewStore(read);
  store.subscribe(() => {}, false);
  store.subscribe(() => {}, false);
  assert.equal(asked.length, 1);
  asked[0].resolve(OLD);
  await settle();
  store.subscribe(() => {}, false);
  assert.equal(asked.length, 1);
  assert.equal(releasesOf(store.getState()), '2026-12-11');
});

test("a read from before a version waited is read again for the card, once, and the page's list follows", async () => {
  const { read, asked } = reader();
  const store = createWhatsNewStore(read);
  let pageHeard = 0;
  store.subscribe(() => (pageHeard += 1), false);
  asked[0].resolve(OLD);
  await settle();

  store.subscribe(() => {}, true);
  assert.equal(asked.length, 2, 'the card has the notes read again');
  assert.equal(releasesOf(store.getState()), '2026-12-11', 'the old ones shown meanwhile');
  asked[1].resolve(NEW);
  await settle();
  assert.equal(releasesOf(store.getState()), '2026-12-15');
  assert.equal(pageHeard, 2);

  store.subscribe(() => {}, true);
  store.subscribe(() => {}, false);
  assert.equal(asked.length, 2, 'never a third time');
});

test('a read still on its way when the version began waiting is read again, and a late answer from it is passed over', async () => {
  const { read, asked } = reader();
  const store = createWhatsNewStore(read);
  store.subscribe(() => {}, false);
  store.subscribe(() => {}, true);
  assert.equal(asked.length, 2);
  asked[1].resolve(NEW);
  await settle();
  asked[0].resolve(OLD);
  await settle();
  assert.equal(releasesOf(store.getState()), '2026-12-15');
});

test('a read asked once the version waits is not asked again', async () => {
  const { read, asked } = reader();
  const store = createWhatsNewStore(read);
  store.subscribe(() => {}, true);
  asked[0].resolve(NEW);
  await settle();
  store.subscribe(() => {}, false);
  store.subscribe(() => {}, true);
  assert.equal(asked.length, 1);
});

test('a failed read says so, and Try again reads again', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { read, asked } = reader();
  const store = createWhatsNewStore(read);
  store.subscribe(() => {}, false);
  asked[0].reject(new Error('offline'));
  await settle();
  assert.equal(store.getState().status, 'failed');
  store.readAgain();
  assert.equal(store.getState().status, 'loading');
  assert.equal(asked.length, 2);
  asked[1].resolve(OLD);
  await settle();
  assert.equal(releasesOf(store.getState()), '2026-12-11');
});

test('a failed read again for the card leaves the list already read on screen', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { read, asked } = reader();
  const store = createWhatsNewStore(read);
  store.subscribe(() => {}, false);
  asked[0].resolve(OLD);
  await settle();
  store.subscribe(() => {}, true);
  asked[1].reject(new Error('offline'));
  await settle();
  assert.equal(releasesOf(store.getState()), '2026-12-11');
});
