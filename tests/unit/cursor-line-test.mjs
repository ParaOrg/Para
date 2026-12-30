// The line to the cursor while a line is drawn, the stretch a click there would add: Draw's
// (src/features/studio/drawing/use-cursor-line.ts), and where Snap's preview routes from
// (use-snap-preview.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/cursor-line-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { curveSegment } from '../../src/features/studio/drawing/curves.ts';
import { cursorLine } from '../../src/features/studio/drawing/use-cursor-line.ts';
import { previewFrom } from '../../src/features/studio/drawing/use-snap-preview.ts';

const A = [121.0, 14.7];
const B = [121.01, 14.7];
const C = [121.02, 14.7];
const ref = (current) => ({ current });
const refsOf = (over = {}) => ({
  points: ref([A]),
  segments: ref([]),
  freehand: ref(true),
  moving: ref(false),
  area: ref(null),
  picking: ref(null),
  join: ref(null),
  pendingOut: ref(null),
  ...over,
});

test('Draw, from a corner: straight from the last point to the cursor', () => {
  assert.deepEqual(cursorLine(refsOf(), B), [A, B]);
});

test("Draw, after a smooth point: bent along its handle, as a click's stretch would be", () => {
  const out = [121.001, 14.702];
  const line = cursorLine(refsOf({ pendingOut: ref({ point: A, out }) }), B);
  assert.deepEqual(line, curveSegment(A, B, out, B).coordinates);
});

test('Draw, before a borrowed end: straight from the point a click goes in after', () => {
  assert.deepEqual(cursorLine(refsOf({ points: ref([A, C]), join: ref(C) }), B), [A, B]);
});

test('Draw, none in Snap, in Move, for a hotspot, while picking, or before anything is drawn', () => {
  assert.equal(cursorLine(refsOf({ freehand: ref(false) }), B), null);
  assert.equal(cursorLine(refsOf({ moving: ref(true) }), B), null);
  assert.equal(cursorLine(refsOf({ area: ref({ kind: 'terminal', hotspotId: null }) }), B), null);
  assert.equal(cursorLine(refsOf({ picking: ref({ direction: {}, spot: null }) }), B), null);
  assert.equal(cursorLine(refsOf({ points: ref([]) }), B), null);
});

test('Snap, from the last point drawn', () => {
  assert.equal(previewFrom([A, B, C], null, true), C);
});

test('Snap, before a borrowed end, from the point just ahead of the join', () => {
  assert.equal(previewFrom([A, B, C], B, true), A);
});

test('Snap, a join that is the first point has nothing ahead of it to route from', () => {
  assert.equal(previewFrom([A, B, C], A, true), null);
});

test('Snap, nothing before a point is drawn, and nothing when not snapping', () => {
  assert.equal(previewFrom([], null, true), null);
  assert.equal(previewFrom([A, B], null, false), null);
});
