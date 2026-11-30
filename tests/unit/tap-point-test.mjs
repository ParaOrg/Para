// Where a tap adds a route's point (src/features/studio/drawing/tap-point.ts): inside a
// hotspot's box, a hintuan's or a terminal's, at the box's centre, a point inside it however it
// bends (src/features/routes/geo/box-centre.ts, boxCentre); outside every box, where it landed.
// Where boxes overlap, the smallest holds the tap, so a hintuan drawn inside a terminal keeps
// its own centre.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/tap-point-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boxCentre, ringCentroid } from '../../src/features/routes/geo/box-centre.ts';
import { pointInRing } from '../../src/features/routes/geo/ring.ts';
import { tapPoint } from '../../src/features/studio/drawing/tap-point.ts';

/** A hotspot as the drawing reads it: its kind, and its box as GeoJSON closes it. */
const hotspot = (kind, ring) => ({
  kind,
  area: { type: 'Polygon', coordinates: [[...ring, ring[0]]] },
});

/** A box west to east and south to north, its corners anticlockwise. */
const rect = ([w, s], [e, n]) => [
  [w, s],
  [e, s],
  [e, n],
  [w, n],
];

// About 10 m by 8 m on Quirino Highway's roadside.
const hintuan = hotspot('hintuan', rect([121.040123, 14.700456], [121.040215, 14.700528]));
// About 110 m by 90 m, some way east.
const terminal = hotspot('terminal', rect([121.05, 14.7], [121.051, 14.7008]));

test('a tap inside a hintuan adds its point at the box centre', () => {
  const placed = tapPoint([121.04014, 14.70047], [hintuan, terminal]);
  assert.deepEqual(placed, ringCentroid(rect([121.040123, 14.700456], [121.040215, 14.700528])));
});

test('a tap inside a terminal adds its point at the box centre', () => {
  const placed = tapPoint([121.0508, 14.7001], [hintuan, terminal]);
  assert.ok(Math.abs(placed[0] - 121.0505) < 1e-9 && Math.abs(placed[1] - 14.7004) < 1e-9);
});

test('a tap outside every box is left where it landed, the very array', () => {
  const tap = [121.045, 14.7003];
  assert.equal(tapPoint(tap, [hintuan, terminal]), tap);
  assert.equal(tapPoint(tap, []), tap);
});

test('a tap on a box edge counts as inside, as a line on its kerb passes it', () => {
  const placed = tapPoint([121.05, 14.7004], [terminal]);
  assert.ok(Math.abs(placed[0] - 121.0505) < 1e-9);
});

test('a hotspot with no box (a legacy point-only row) takes no tap', () => {
  const tap = [121.0505, 14.7004];
  assert.equal(tapPoint(tap, [{ kind: 'hintuan', area: null }]), tap);
});

// A long, thin hintuan drawn inside a terminal, reaching toward its middle: a tap at the
// hintuan's west end is nearer the terminal's centre than its own, yet it is the hintuan's.
const strip = rect([121.0506, 14.7004], [121.0509, 14.70045]);
const nested = hotspot('hintuan', strip);

test('overlapping boxes: the smallest holds the tap, whichever comes first', () => {
  const tap = [121.05061, 14.70042];
  const own = ringCentroid(strip);
  const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  assert.ok(gap(tap, [121.0505, 14.7004]) < gap(tap, own), 'nearer the terminal centre');
  assert.deepEqual(tapPoint(tap, [terminal, nested]), own);
  assert.deepEqual(tapPoint(tap, [nested, terminal]), own);
  // Outside the hintuan but inside the terminal, the terminal's centre.
  const elsewhere = tapPoint([121.0502, 14.7002], [nested, terminal]);
  assert.ok(Math.abs(elsewhere[0] - 121.0505) < 1e-9 && Math.abs(elsewhere[1] - 14.7004) < 1e-9);
});

// A U, open to the north: its centroid falls in the gap between its arms.
const u = [
  [121.0, 14.6],
  [121.0003, 14.6],
  [121.0003, 14.6003],
  [121.0002, 14.6003],
  [121.0002, 14.6001],
  [121.0001, 14.6001],
  [121.0001, 14.6003],
  [121.0, 14.6003],
];

test('a concave box whose centroid lies outside it places the point inside it', () => {
  assert.ok(!pointInRing(ringCentroid(u), u), 'the U leaves its centroid in the gap');
  const placed = tapPoint([121.00005, 14.60025], [hotspot('terminal', u)]);
  assert.deepEqual(placed, boxCentre(u));
  assert.ok(pointInRing(placed, u), `${placed} is inside the U`);
  // The gap between the arms is no part of the box: a tap there stays.
  const gap = [121.00015, 14.60025];
  assert.equal(tapPoint(gap, [hotspot('terminal', u)]), gap);
});
