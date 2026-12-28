// The walking service, para-walk (workers/walk/), with a stand-in container: the pool and its sleep
// for this phase, the container started on the deployed image and moved off an old one, /health
// that never wakes a container, the address shut to anyone without the check token, the check
// walk's guard, and osrm-routed's answer turned into Para's.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/walk-worker-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { NO_WALK_SECONDS as SUITE_NO_WALK, walkQuery } from '../../scripts/router/check-walks.mjs';
import { ContainerKeeper, READY_PATH } from '../../workers/walk/src/container-keeper.ts';
import {
  CHECK_TOKEN_HEADER,
  handleRequest,
  walkThroughPool,
} from '../../workers/walk/src/front.ts';
import { NO_WALK_SECONDS, routePath, toWalkAnswer } from '../../workers/walk/src/osrm.ts';
import { LOCATION_HINT, pickName, POOL, SLEEP_AFTER_MS } from '../../workers/walk/src/pool.ts';
import { CHECK_EVERY_MS, checkWith } from '../../workers/walk/src/walk.ts';
import { readWranglerConfig } from './fixtures/run-worker-first.mjs';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const NEW = 'registry.cloudflare.com/account/para-walk-osrm@sha256:new';
const OLD = 'registry.cloudflare.com/account/para-walk-osrm@sha256:old';
const noWait = () => Promise.resolve();

/** A container that starts at once and answers `answer(path)` once started. */
function standIn({
  running = false,
  image = NEW,
  answer = () => new Response('{}'),
  monitor = () => new Promise(() => {}),
} = {}) {
  const calls = [];
  const container = {
    running,
    images: { osrm: NEW },
    start(options) {
      calls.push(['start', options]);
      container.running = true;
      image = options.image;
    },
    inspect: async () => (container.running ? { image } : null),
    monitor: () => monitor(),
    signal(signal) {
      calls.push(['signal', signal]);
    },
    async destroy() {
      calls.push(['destroy']);
      container.running = false;
    },
    getTcpPort: (port) => ({
      fetch: async (url) => {
        calls.push(['fetch', port, new URL(url).pathname]);
        return answer(new URL(url).pathname + new URL(url).search);
      },
    }),
    async setInactivityTimeout(ms) {
      calls.push(['sleep after', ms]);
    },
  };
  return { container, calls };
}

test('this phase: one name in the pool, near Manila, asleep after 10 quiet minutes', () => {
  assert.deepEqual([...POOL], ['walk-0']);
  assert.equal(
    pickName(() => 0.99),
    'walk-0',
  );
  assert.equal(LOCATION_HINT, 'apac');
  // Well under the watch's 15 minutes, so its /health never keeps a container awake.
  assert.equal(SLEEP_AFTER_MS, 10 * 60 * 1000);
});

test('the walk is asked as the walk suite asks it, never along a trunk road', () => {
  const [from, to] = [
    [120.9837, 14.5987],
    [120.9852, 14.6008],
  ];
  assert.match(routePath(from, to), /[?&]exclude=trunk(&|$)/);
  assert.equal(walkQuery(from, to).replace('&annotations=nodes', ''), routePath(from, to));
  assert.equal(NO_WALK_SECONDS, SUITE_NO_WALK);
});

test('the image is OSRM pinned as the suite pins it; nothing is logged', () => {
  const dockerfile = read('workers/walk/Dockerfile');
  assert.equal(/^FROM (\S+)$/m.exec(dockerfile)?.[1], read('router/osrm-image.txt').trim());
  assert.match(dockerfile, /"--verbosity", "WARNING"/);
  const config = readWranglerConfig('workers/walk/wrangler.jsonc');
  assert.deepEqual(config.observability, { enabled: false });
  assert.equal(config.containers[0].scheduling_policy, 'durable_object');
  assert.deepEqual(Object.keys(config.containers[0].images), ['osrm']);
  assert.deepEqual(config.containers[0].observability, { enabled: false });
});

test('a walk starts a sleeping container on the deployed image and waits for osrm-routed', async () => {
  let tries = 0;
  const { container, calls } = standIn({
    answer: () => (++tries < 3 ? new Response('loading', { status: 503 }) : new Response('{}')),
  });
  const keeper = new ContainerKeeper(container, SLEEP_AFTER_MS, noWait);
  await keeper.ready();
  assert.deepEqual(calls[0], ['start', { image: NEW, instance: 'basic', enableInternet: false }]);
  assert.deepEqual(calls[1], ['sleep after', SLEEP_AFTER_MS]);
  assert.equal(calls.filter(([what]) => what === 'fetch').length, 3);
  assert.deepEqual(calls.at(-1), ['fetch', 5000, READY_PATH]);
  await keeper.ready();
  assert.equal(
    calls.filter(([what]) => what === 'fetch').length,
    3,
    'ready once per Durable Object',
  );
});

test('/health never wakes a sleeping container', async () => {
  const { container, calls } = standIn();
  const health = await new ContainerKeeper(container, SLEEP_AFTER_MS, noWait).health();
  assert.deepEqual(health, { isAwake: false, isCurrentImage: true });
  assert.deepEqual(calls, []);
});

test('an awake container on an old image is stopped and started on the new one', async () => {
  const { container, calls } = standIn({ running: true, image: OLD });
  const health = await new ContainerKeeper(container, SLEEP_AFTER_MS, noWait).health();
  assert.deepEqual(health, { isAwake: true, isCurrentImage: true });
  assert.deepEqual(calls.slice(0, 3), [
    ['signal', 15],
    ['destroy'],
    ['start', { image: NEW, instance: 'basic', enableInternet: false }],
  ]);
});

test('a container that stops before the drain ends has its drain timer cleared', async () => {
  const { container } = standIn({ running: true, image: OLD, monitor: async () => undefined });
  const drains = [];
  const wait = (ms, signal) => {
    if (signal) drains.push(signal);
    return ms === 30_000 ? new Promise(() => {}) : Promise.resolve();
  };
  await new ContainerKeeper(container, SLEEP_AFTER_MS, wait).health();
  assert.equal(drains.length, 1);
  assert.equal(drains[0].aborted, true);
});

const OSRM_OK = {
  code: 'Ok',
  routes: [
    {
      distance: 453.4,
      duration: 326.4,
      weight: 330,
      geometry: {
        coordinates: [
          [120.98371234, 14.5987],
          [120.9852, 14.6008],
        ],
      },
    },
  ],
  waypoints: [{ distance: 12.4 }, { distance: 3.6 }],
};

test("osrm-routed's answer becomes Para's walk, or none", () => {
  assert.deepEqual(toWalkAnswer(200, OSRM_OK).walk, {
    line: [
      [120.983712, 14.5987],
      [120.9852, 14.6008],
    ],
    metres: 453,
    fromStepMetres: 12,
    toStepMetres: 4,
  });
  assert.match(toWalkAnswer(200, OSRM_OK).attribution, /OpenStreetMap/);
  const midBlock = { ...OSRM_OK, routes: [{ ...OSRM_OK.routes[0], weight: 326.4 + 3000 }] };
  assert.deepEqual(toWalkAnswer(200, midBlock), { walk: null, because: 'no-path' });
  assert.deepEqual(toWalkAnswer(400, { code: 'NoSegment' }), { walk: null, because: 'no-path' });
  assert.throws(() => toWalkAnswer(500, { code: 'InvalidQuery' }));
});

test('the walk method takes two near points only', async () => {
  const asked = [];
  const walkerOf = (name) => ({ walk: async (ends) => (asked.push([name, ends]), OSRM_OK) });
  const far = { from: [120.98, 14.59], to: [121.0, 14.59] };
  for (const ends of [null, { from: [120.98, 'x'], to: [120.98, 14.59] }, far]) {
    assert.deepEqual(await walkThroughPool(ends, walkerOf), { walk: null, because: 'bad-ends' });
  }
  const near = { from: [120.9837, 14.5987], to: [120.9852, 14.6008], extra: 'dropped' };
  await walkThroughPool(near, walkerOf);
  assert.deepEqual(asked, [['walk-0', { from: near.from, to: near.to }]]);
});

const TOKEN = 'a-long-random-check-token';

/** A pool whose one instance is awake: any call to it would renew its inactivity timeout. */
function awakePool() {
  const asked = [];
  const walkerOf = (name) => {
    asked.push(name);
    return {
      health: async () => ({ isAwake: true, isCurrentImage: false }),
      check: async () => ({ isChecked: false, because: 'checked-recently' }),
    };
  };
  return { walkerOf, asked };
}

const askWith =
  (walkerOf, checkToken, headers = { [CHECK_TOKEN_HEADER]: TOKEN }) =>
  (path, method = 'GET') =>
    handleRequest(
      new Request(`https://para-walk.example${path}`, { method, headers }),
      walkerOf,
      checkToken,
    );

test('without the check token the address is 404 and no Durable Object is asked', async () => {
  const { walkerOf, asked } = awakePool();
  const strangers = [
    askWith(walkerOf, TOKEN, {}),
    askWith(walkerOf, TOKEN, { [CHECK_TOKEN_HEADER]: 'wrong' }),
    askWith(walkerOf, TOKEN, { [CHECK_TOKEN_HEADER]: `${TOKEN}x` }),
    askWith(walkerOf, TOKEN, { [CHECK_TOKEN_HEADER]: '' }),
    // No secret set: shut, even to a request that sends an empty or any header.
    askWith(walkerOf, undefined),
    askWith(walkerOf, '', { [CHECK_TOKEN_HEADER]: '' }),
  ];
  for (const ask of strangers) {
    for (const path of ['/health', '/check', '/']) {
      for (const method of ['GET', 'POST']) {
        const response = await ask(path, method);
        assert.equal(response.status, 404, `${method} ${path}`);
      }
    }
  }
  // So an uptime monitor pinging /health never keeps the awake container awake.
  assert.deepEqual(asked, []);
});

test('with the check token the address answers GET /health and /check only', async () => {
  const { walkerOf } = awakePool();
  const ask = askWith(walkerOf, TOKEN);
  assert.equal((await ask('/health')).status, 503);
  assert.equal((await ask('/check')).status, 429);
  assert.equal((await ask('/health', 'POST')).status, 405);
  assert.equal((await ask('/route/v1/foot/1,2;3,4')).status, 404);
});

test('the check walk wakes a container once per image, else once an hour', async () => {
  const stored = new Map();
  const storage = {
    get: async (key) => stored.get(key),
    put: async (k, v) => void stored.set(k, v),
  };
  const walk = async () => toWalkAnswer(200, OSRM_OK);
  const failing = async () => {
    throw new Error('osrm-routed did not get ready');
  };
  await assert.rejects(checkWith(storage, NEW, 0, failing));
  assert.deepEqual(await checkWith(storage, NEW, 0, walk), { isChecked: true, metres: 453 });
  assert.equal((await checkWith(storage, NEW, CHECK_EVERY_MS - 1, walk)).isChecked, false);
  assert.equal((await checkWith(storage, OLD, CHECK_EVERY_MS - 1, walk)).isChecked, true);
  assert.equal((await checkWith(storage, OLD, 2 * CHECK_EVERY_MS, walk)).isChecked, true);
});
