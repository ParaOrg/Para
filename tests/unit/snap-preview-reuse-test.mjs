// A click on the spot Snap's preview just asked about takes the preview's answer
// (src/features/studio/drawing/router-fetch.ts) instead of waiting a second for its
// own turn to ask the router the same question. The preview is let finish once sent,
// even when the press calls it off; one called off while it waits for its turn
// leaves the queue, and the click asks for itself. Requests stay a second apart.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/snap-preview-reuse-test.mjs
import { after, before, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { previewRoute, snapSegments } from '../../src/features/studio/drawing/snap.ts';

const A = [121.05, 14.7];
const B = [121.05, 14.71];
const C = [121.06, 14.71];

const step = (name, distance, coordinates) => ({ name, distance, geometry: { coordinates } });

/**
 * fetch answering every request with one road from A to B, after `delayMs`, or failing as soon as
 * its signal is called off, as the browser's does; counts the requests.
 */
const router = (delayMs = 0) => {
  const asked = [];
  globalThis.fetch = async (url, { signal }) => {
    asked.push(String(url));
    await new Promise((resolve, reject) => {
      setTimeout(resolve, delayMs);
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    });
    return new Response(
      JSON.stringify({
        code: 'Ok',
        routes: [{ legs: [{ steps: [step('Tandang Sora', 1100, [A, [121.05, 14.705], B])] }] }],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };
  return asked;
};

// The queue, the preview's 2 s and the router's delays all run on this clock, so no test waits.
before(() => mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() }));
after(() => mock.timers.reset());

/** Lets what is already answered be read: a Response's body takes a few turns of the event loop. */
const settle = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setImmediate(resolve));
};
/** Moves the clock on by `ms`, 10 ms at a time, each step's work done before the next. */
const pass = async (ms) => {
  for (let gone = 0; gone < ms; gone += 10) {
    mock.timers.tick(10);
    await settle();
  }
};
/** Moves the clock on until `promise` is settled, and hands back what it came to. */
const comes = async (promise) => {
  let isSettled = false;
  const done = () => (isSettled = true);
  promise.then(done, done);
  await settle();
  for (let gone = 0; !isSettled; gone += 10) {
    assert.ok(gone < 20_000, 'settled within 20 s of the clock');
    await pass(10);
  }
  return promise;
};

/** Lets the queue hand out the turn after the last test's request. */
const nextTurn = () => pass(1050);

test('a click where the preview asked takes its answer: one request, no wait', async () => {
  await nextTurn();
  const asked = router(50);
  const preview = new AbortController();
  const line = await comes(previewRoute(A, B, preview.signal));
  const started = Date.now();
  const [segment] = await comes(snapSegments([A, B]));
  assert.ok(Date.now() - started < 100, 'the click did not wait for a turn');
  assert.equal(asked.length, 1);
  assert.deepEqual(segment.coordinates, line);
  assert.equal(segment.snap, 'snapped');
});

test('the press calls the preview off once it is sent: the click still takes its answer', async () => {
  await nextTurn();
  const asked = router(200);
  const preview = new AbortController();
  const previewing = previewRoute(A, B, preview.signal);
  // The press, while the preview's request is out.
  await pass(20);
  preview.abort();
  await assert.rejects(previewing, { name: 'AbortError' });
  const started = Date.now();
  const [segment] = await comes(snapSegments([A, B]));
  assert.ok(Date.now() - started < 400, 'the click waited for the same answer, not a new turn');
  assert.equal(asked.length, 1);
  assert.equal(segment.snap, 'snapped');
});

test('a preview called off while it waits leaves the queue, and the click asks for itself', async () => {
  await nextTurn();
  const asked = router();
  // Takes this second's turn, so the preview after it waits.
  await comes(snapSegments([B, C]));
  const preview = new AbortController();
  const previewing = previewRoute(A, B, preview.signal);
  preview.abort();
  await assert.rejects(previewing, { name: 'AbortError' });
  const [segment] = await comes(snapSegments([A, B]));
  assert.equal(asked.length, 2, 'the preview never reached the router');
  assert.equal(segment.snap, 'snapped');
});

test('a click elsewhere asks for itself, a turn after the preview', async () => {
  await nextTurn();
  const asked = router();
  await comes(previewRoute(A, B, new AbortController().signal));
  const started = Date.now();
  await comes(snapSegments([A, C]));
  assert.ok(Date.now() - started >= 900, 'the router is still asked at most once a second');
  assert.equal(asked.length, 2);
});

test('a click called off while it waits for the preview\u2019s answer throws, and asks nothing', async () => {
  await nextTurn();
  const asked = router(200);
  const previewing = previewRoute(A, B, new AbortController().signal);
  const click = new AbortController();
  const snapping = snapSegments([A, B], click.signal);
  click.abort();
  await assert.rejects(snapping, { name: 'AbortError' });
  await comes(previewing);
  // Past the turn the click would have taken had it gone on to ask for itself.
  await nextTurn();
  assert.equal(asked.length, 1);
});

test('a refusal the preview got is the click\u2019s answer too: the gap is drawn straight, asked once', async () => {
  await nextTurn();
  const asked = [];
  globalThis.fetch = async (url) => {
    asked.push(String(url));
    return new Response(JSON.stringify({ code: 'NoSegment', message: 'coordinate 1' }), {
      status: 400,
      headers: { 'content-type': 'application/json' },
    });
  };
  await assert.rejects(comes(previewRoute(A, B, new AbortController().signal)));
  const [segment] = await comes(snapSegments([A, B]));
  assert.equal(segment.snap, 'freehand');
  assert.equal(asked.length, 1);
});

test('a preview the router has not answered in 2 s: the click asks for itself', async () => {
  await nextTurn();
  const asked = router(3000);
  void previewRoute(A, B, new AbortController().signal).catch(() => null);
  const started = Date.now();
  const [segment] = await comes(snapSegments([A, B]));
  const waited = Date.now() - started;
  // 2 s for the preview, then the click's own request, answered 3 s later.
  assert.equal(asked.length, 2);
  assert.ok(waited >= 5000 && waited < 6000, `answered after ${waited} ms`);
  assert.equal(segment.snap, 'snapped');
});
