// The router's answer (src/features/studio/drawing/snap.ts, snapSegments),
// read through its schema: a good answer gives routed segments with their
// streets, a refusal straightens the gaps it names, and an answer of any other
// shape is one the router could not give, so every gap is drawn straight
// rather than the drawing breaking. A request called off while its answer is
// still being read is an abort, not an answer of another shape. Requests are a
// second apart, as the public router asks.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/snap-reply-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ReadableStream } from 'node:stream/web';
import { routerNote, straightNotice } from '../../src/features/studio/drawing/router-misses.ts';
import { snapSegments } from '../../src/features/studio/drawing/snap.ts';

const A = [121.05, 14.7];
const B = [121.05, 14.71];
const C = [121.06, 14.71];

/** fetch answering every request with `body` on `status`. */
const answer = (status, body) => {
  globalThis.fetch = async () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
};

/** What the strip says of a line, with the points in `selected` picked. */
const said = (segments, selected = []) => routerNote({ segments, selected });

const step = (name, distance, coordinates) => ({ name, distance, geometry: { coordinates } });

test('a good answer: one routed segment per gap, with its streets', async () => {
  answer(200, {
    code: 'Ok',
    routes: [{ legs: [{ steps: [step('Tandang Sora', 1100, [A, [121.05, 14.705], B])] }] }],
  });
  const [s] = await snapSegments([A, B]);
  assert.equal(s.snap, 'snapped');
  assert.deepEqual(s.coordinates, [A, [121.05, 14.705], B]);
  assert.deepEqual(s.streets, [{ name: 'Tandang Sora', metres: 1100 }]);
});

test('a refusal straightens the gaps that touch the point it names', async () => {
  answer(400, { code: 'NoSegment', message: 'Could not find a matching segment for coordinate 1' });
  const segments = await snapSegments([A, B, C]);
  assert.deepEqual(
    segments.map((s) => s.snap),
    ['freehand', 'freehand'],
  );
});

test('an answer of another shape draws every gap straight, and does not throw', async () => {
  answer(200, { code: 'Ok', routes: [{ legs: [{ steps: 'not steps' }] }] });
  const segments = await snapSegments([A, B, C]);
  assert.deepEqual(
    segments.map((s) => [s.snap, s.coordinates]),
    [
      ['freehand', [A, B]],
      ['freehand', [B, C]],
    ],
  );
});

test('no answer is said as no answer, wherever the stretch is, with the stretches to ask again', async () => {
  answer(503, null);
  const unanswered = await snapSegments([A, B, C]);
  assert.match(said(unanswered).text, /no answer from the router/);
  assert.deepEqual(said(unanswered).retry, [0, 1]);
  globalThis.fetch = async () => {
    throw new TypeError('Failed to fetch');
  };
  const [first] = await snapSegments([A, B]);
  const drawn = { snap: 'freehand', coordinates: [B, C] };
  assert.deepEqual(said([first, drawn]).retry, [0]);
});

test('a refusal is said of the last stretch or a selected point, too far apart from no way', async () => {
  answer(400, { code: 'NoSegment', message: 'Could not find a matching segment for coordinate 1' });
  const [far] = await snapSegments([A, B]);
  assert.match(said([far]).text, /too far from a road/);
  assert.deepEqual(said([far]).retry, [0]);
  answer(400, { code: 'NoRoute', message: 'Impossible route between points' });
  const [noWay] = await snapSegments([A, B]);
  assert.match(said([noWay]).text, /found no way/);

  const drawn = { snap: 'freehand', coordinates: [B, C] };
  assert.equal(said([far, drawn]), null);
  assert.match(said([far, drawn], [1]).text, /too far from a road/);
  assert.equal(said([drawn]), null, 'a stretch drawn by hand has no reason to give');
});

test('the panel counts every stretch left straight, says why, and asks for all of them again', async () => {
  answer(503, null);
  const none = await snapSegments([A, B, C]);
  answer(400, { code: 'NoSegment', message: 'Could not find a matching segment for coordinate 1' });
  const [far] = await snapSegments([A, B]);
  const drawn = { snap: 'freehand', coordinates: [B, C] };
  assert.equal(straightNotice([drawn]), null, 'one drawn by hand is meant');
  assert.deepEqual(straightNotice([drawn, none[0]]), {
    text: '1 stretch is straight because the router didn’t answer.',
    retry: [1],
  });
  assert.equal(
    straightNotice(none).text,
    '2 stretches are straight because the router didn’t answer.',
  );
  assert.deepEqual(straightNotice([...none, drawn, far]), {
    text: '3 stretches are straight: 2 got no answer, 1 is too far from a road.',
    retry: [0, 1, 3],
  });
});

test('called off while the answer is read, it throws the abort: the gap is not drawn straight', async () => {
  let markSent = () => {};
  const sent = new Promise((resolve) => {
    markSent = resolve;
  });
  // The answer's head has come and its body is still on its way; a call-off then errors the body,
  // as a browser's fetch does.
  globalThis.fetch = async (_url, { signal }) => {
    const body = new ReadableStream({
      start(controller) {
        signal.addEventListener('abort', () => controller.error(signal.reason), { once: true });
      },
    });
    markSent();
    return new Response(body, { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const click = new AbortController();
  const snapping = snapSegments([A, B], click.signal);
  await sent;
  click.abort();
  await assert.rejects(snapping, { name: 'AbortError' });
});
