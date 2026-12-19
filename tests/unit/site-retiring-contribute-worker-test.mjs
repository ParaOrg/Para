// The contributor page's offline worker retired on the old address: what it does when it runs,
// against stand-ins for the worker's globals, and that the stores it clears are the ones the
// contributor page's own worker (src/app/contribute/contribute-sw.ts) names.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/site-retiring-contribute-worker-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

import {
  CONTRIBUTE_CACHE_PREFIXES,
  RETIRING_CONTRIBUTE_WORKER,
} from '../../workers/site/src/retiring-contribute-worker.ts';

const CONTRIBUTE_WORKER = readFileSync(
  new URL('../../src/app/contribute/contribute-sw.ts', import.meta.url),
  'utf8',
);

/** The value of `const <name> = '<value>';` in the contributor page's worker. */
function workerConstant(name) {
  const match = CONTRIBUTE_WORKER.match(new RegExp(`const ${name} = '([^']+)';`));
  assert.ok(match, `${name} is in contribute-sw.ts`);
  return match[1];
}

test("it clears the stores by the prefixes the contributor page's worker gives them, the old name's too", () => {
  assert.deepEqual(
    [...CONTRIBUTE_CACHE_PREFIXES].sort(),
    [workerConstant('CACHE_PREFIX'), workerConstant('OLD_NAME_PREFIX')].sort(),
  );
});

/** Loads the worker's script against stand-ins for its globals; returns its listeners and a log. */
function loadWorker(cacheNames) {
  const listeners = {};
  const log = { order: [], deleted: [] };
  const self = {
    addEventListener: (type, listener) => (listeners[type] = listener),
    skipWaiting: async () => void log.order.push('skipWaiting'),
    clients: {
      claim: async () => void log.order.push('claim'),
      matchAll: async () => [],
    },
    registration: { unregister: async () => void log.order.push('unregister') },
  };
  const caches = {
    keys: async () => [...cacheNames],
    delete: async (name) => {
      log.deleted.push(name);
      log.order.push('delete');
      return true;
    },
  };
  // Any reach into IndexedDB, where unsent rides wait, is recorded: it must never happen.
  const indexedDB = new Proxy(
    {},
    { get: (_, name) => log.order.push(`indexedDB.${String(name)}`) },
  );
  runInNewContext(RETIRING_CONTRIBUTE_WORKER, { self, caches, indexedDB });
  return { listeners, log };
}

/** Dispatches an extendable event and waits for what it was given to wait on. */
async function dispatch(listener, event = {}) {
  const waits = [];
  listener?.({ ...event, waitUntil: (promise) => waits.push(promise) });
  await Promise.all(waits);
}

test('it never skips the wait on install, and answers no requests', async () => {
  const { listeners, log } = loadWorker([]);
  await dispatch(listeners.install);
  assert.equal(listeners.fetch, undefined);
  assert.deepEqual(log.order, []);
  assert.equal(RETIRING_CONTRIBUTE_WORKER.match(/skipWaiting/g)?.length, 1);
});

test("it takes over only on the page's SKIP_WAITING, which the page sends with no recording open", async () => {
  const { listeners, log } = loadWorker([]);
  for (const data of [null, 'SKIP_WAITING', { type: 'OTHER' }, {}]) {
    await dispatch(listeners.message, { data });
  }
  assert.deepEqual(log.order, []);
  await dispatch(listeners.message, { data: { type: 'SKIP_WAITING' } });
  assert.deepEqual(log.order, ['skipWaiting']);
});

test('it never names IndexedDB, where unsent rides wait, so they stay for any rescue', () => {
  assert.doesNotMatch(RETIRING_CONTRIBUTE_WORKER, /indexedDB|IDB/);
});
test("active, it clears the contributor page's stores and no other, then claims and removes itself", async () => {
  const { listeners, log } = loadWorker([
    'para-contribute-abc123',
    'para-contribute-def456',
    'parapo-contribute-old',
    'map-file',
    'workbox-precache-v2-https://www.para-commute.org/',
    'something-else',
  ]);
  await dispatch(listeners.activate);
  assert.deepEqual(log.deleted.sort(), [
    'para-contribute-abc123',
    'para-contribute-def456',
    'parapo-contribute-old',
  ]);
  assert.deepEqual(log.order, ['delete', 'delete', 'delete', 'claim', 'unregister']);
});
