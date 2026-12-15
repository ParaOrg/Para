// The OSM sketch's end rows (src/features/studio/osm-routes/osm-sketch-ends.ts): each end's Start
// or End pill and name beside it, and the end's row moved clear of the start's when they would meet.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/osm-sketch-ends-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { endRows, ROW_HEIGHT } from '../../src/features/studio/osm-routes/osm-sketch-ends.ts';

const BOX = { width: 432, height: 190 };

const meet = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + ROW_HEIGHT && b.y < a.y + ROW_HEIGHT;

test('a line across the box: the start reads above and right of it, the end below and left', () => {
  const [start, end] = endRows([28, 80], [404, 120], BOX);
  assert.deepEqual(start, { x: 40, y: 56, width: 388, isLeftHalf: true });
  assert.deepEqual(end, { x: 4, y: 124, width: 388, isLeftHalf: false });
});

test('ends at the top and foot keep their rows inside the box', () => {
  const [start, end] = endRows([28, 28], [404, 162], BOX);
  assert.equal(start.y, 32);
  assert.equal(end.y, 138);
});

test('ends close together near the top: the end row moves clear of the start row', () => {
  const [start, end] = endRows([60, 30], [380, 34], BOX);
  assert.ok(!meet(start, end), JSON.stringify({ start, end }));
  assert.ok(end.y >= 0 && end.y + ROW_HEIGHT <= BOX.height);
  assert.equal(end.y, start.y + ROW_HEIGHT + 2);
});

test('ends close together near the foot: the end row moves up, clear and inside the box', () => {
  const [start, end] = endRows([60, 160], [380, 158], BOX);
  assert.ok(!meet(start, end), JSON.stringify({ start, end }));
  assert.ok(end.y >= 0 && end.y + ROW_HEIGHT <= BOX.height);
});

test('a relation that comes back on itself: start and end at one spot still read apart', () => {
  const [start, end] = endRows([100, 100], [104, 102], BOX);
  assert.ok(!meet(start, end), JSON.stringify({ start, end }));
});
