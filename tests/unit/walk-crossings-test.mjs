// The walk suite's crossing finder (scripts/router/walk-crossings.mjs): a ground crossing of a
// trunk or primary road, at a junction, at signals or mid-block; a short step onto the big road's
// line and off it again; walking along a road; a footbridge; metres along a trunk road.
//
//   node --test tests/unit/walk-crossings-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { readWays } from '../../scripts/router/road-facts.mjs';
import { analyseWalk, withRoadFacts } from '../../scripts/router/walk-crossings.mjs';

// Taft runs east along y=14.6 from x=121.000 to x=121.010 (one degree of x is about 107 km).
// Side streets meet it at n2 (121.001). A footway crosses it mid-block at n7 (121.005), a
// signalled one at n9 (121.008). At n16, 21 m east of n2, a footway leaves its north side and
// stairs leave its south side. A footbridge spans it at x=121.009.
const OPL = [
  'n9 v1 dV c0 t i0 u Thighway=crossing,crossing=traffic_signals x121.008 y14.6',
  'w1 v1 dV c0 t i0 u Thighway=primary,name=Taft%20%Avenue Nn1x121.000y14.6,n2x121.001y14.6,n16x121.0012y14.6,n3x121.0015y14.6,n7x121.005y14.6,n9x121.008y14.6,n10x121.010y14.6',
  'w2 v1 dV c0 t i0 u Thighway=residential,name=South Nn4x121.001y14.599,n2x121.001y14.6',
  'w3 v1 dV c0 t i0 u Thighway=residential,name=North Nn2x121.001y14.6,n5x121.001y14.601',
  'w4 v1 dV c0 t i0 u Thighway=footway Nn6x121.005y14.599,n7x121.005y14.6,n8x121.005y14.601',
  'w5 v1 dV c0 t i0 u Thighway=footway Nn11x121.008y14.599,n9x121.008y14.6,n12x121.008y14.601',
  'w6 v1 dV c0 t i0 u Thighway=footway,bridge=yes,name=Taft%20%Footbridge Nn13x121.009y14.599,n14x121.009y14.601',
  'w7 v1 dV c0 t i0 u Thighway=residential,name=Short Nn15x121.0015y14.599,n3x121.0015y14.6',
  'w9 v1 dV c0 t i0 u Thighway=footway Nn16x121.0012y14.6,n17x121.0012y14.601',
  'w10 v1 dV c0 t i0 u Thighway=steps Nn16x121.0012y14.6,n18x121.0012y14.5995',
  'w8 v1 dV c0 t i0 u Thighway=trunk,name=EDSA Nn20x121.02y14.6,n21x121.021y14.6,n22x121.022y14.6',
  // Aurora is drawn in two ways that meet at n31, where a footway crosses it, a lane merges in
  // and Ortigas leaves north.
  'w12 v1 dV c0 t i0 u Thighway=primary,name=Aurora Nn30x121.03y14.6,n31x121.031y14.6',
  'w13 v1 dV c0 t i0 u Thighway=primary,name=Aurora Nn31x121.031y14.6,n32x121.032y14.6',
  'w14 v1 dV c0 t i0 u Thighway=footway Nn33x121.031y14.599,n31x121.031y14.6,n34x121.031y14.601',
  'w15 v1 dV c0 t i0 u Thighway=primary,name=Aurora Nn35x121.0305y14.6005,n31x121.031y14.6',
  'w16 v1 dV c0 t i0 u Thighway=primary,name=Ortigas Nn31x121.031y14.6,n36x121.0312y14.6015',
  // Roxas is a dual carriageway: its eastbound half on y=14.6, its westbound one 44 m north. Side
  // Street meets the eastbound half only, at n42; a footway crosses both halves there.
  'w40 v1 dV c0 t i0 u Thighway=primary,oneway=yes,name=Roxas Nn49x121.04y14.6,n42x121.045y14.6,n50x121.05y14.6',
  'w41 v1 dV c0 t i0 u Thighway=primary,oneway=yes,name=Roxas Nn47x121.05y14.6004,n44x121.045y14.6004,n48x121.04y14.6004',
  'w42 v1 dV c0 t i0 u Thighway=residential,name=Side Nn43x121.045y14.599,n42x121.045y14.6',
  'w43 v1 dV c0 t i0 u Thighway=footway Nn42x121.045y14.6,n45x121.045y14.6002,n44x121.045y14.6004,n46x121.045y14.6008',
  // Mabini, a two-way road: Cross Street crosses it at n52, a footway 35 m east at n53.
  'w50 v1 dV c0 t i0 u Thighway=primary,name=Mabini Nn51x121.06y14.6,n52x121.061y14.6,n53x121.06133y14.6,n54x121.065y14.6',
  'w51 v1 dV c0 t i0 u Thighway=residential,name=Cross Nn55x121.061y14.599,n52x121.061y14.6,n56x121.061y14.60005',
  'w52 v1 dV c0 t i0 u Thighway=footway Nn56x121.061y14.60005,n57x121.06133y14.60005',
  'w53 v1 dV c0 t i0 u Thighway=footway Nn57x121.06133y14.60005,n53x121.06133y14.6,n58x121.06133y14.599',
];

const index = withRoadFacts(await readWays(OPL));

test('a walk straight across at a junction crosses once, at it', () => {
  const { crossings } = analyseWalk(index, [4, 2, 5]);
  assert.equal(crossings.length, 1);
  assert.equal(crossings[0].road, 'Taft Avenue');
  assert.equal(crossings[0].toJunction, 0);
  assert.equal(crossings[0].isMidBlock, false);
});

test('a footway across with no street within 30 m is mid-block', () => {
  const [crossing] = analyseWalk(index, [6, 7, 8]).crossings;
  assert.equal(crossing.isMidBlock, true);
  assert.equal(crossing.toJunction, null);
});

test('a crossing with its own signals is not mid-block', () => {
  const [crossing] = analyseWalk(index, [11, 9, 12]).crossings;
  assert.equal(crossing.isSignalled, true);
  assert.equal(crossing.isMidBlock, false);
});

test('a short step onto the big road and off it again is a crossing', () => {
  // South Street to n2, 21 m along Taft's line, then off north at n16: crossed at n2.
  const [crossing, ...more] = analyseWalk(index, [4, 2, 16, 17]).crossings;
  assert.equal(more.length, 0);
  assert.equal(crossing.toJunction, 0);
  // South Street to n2, 54 m along Taft to n3, then off onto Short Street: walking along.
  assert.equal(analyseWalk(index, [4, 2, 16, 3, 15]).crossings.length, 0);
});

test('a short step along the kerb, back to the same side, is not a crossing', () => {
  // South Street to n2, 21 m along Taft's line, then off south to the stairs at n16.
  assert.equal(analyseWalk(index, [4, 2, 16, 18]).crossings.length, 0);
});

test('a road drawn in two ways that meet where the walk crosses is crossed once', () => {
  const { crossings } = analyseWalk(index, [33, 31, 34]);
  assert.deepEqual(
    crossings.map(({ road }) => road),
    ['Aurora'],
  );
});

test('walking along a road past a lane that merges into it is not a crossing', () => {
  assert.equal(analyseWalk(index, [30, 31, 32]).crossings.length, 0);
});

test("turning from one big road's line onto another's is a crossing at the junction", () => {
  const [crossing, ...more] = analyseWalk(index, [30, 31, 36]).crossings;
  assert.equal(more.length, 0);
  assert.equal(crossing.road, 'Ortigas');
});

test('walking along the big road from a street is not a crossing', () => {
  assert.equal(analyseWalk(index, [4, 2, 16, 3, 7, 9, 10]).crossings.length, 0);
});

test('a footbridge is named, and never counted as a ground crossing', () => {
  const { crossings, footbridges } = analyseWalk(index, [13, 14]);
  assert.deepEqual(footbridges, ['Taft Footbridge']);
  assert.equal(crossings.length, 0);
});

test('metres along a trunk road are counted', () => {
  const { alongTrunkMetres } = analyseWalk(index, [20, 21, 22]);
  assert.ok(alongTrunkMetres > 200 && alongTrunkMetres < 230, `${alongTrunkMetres}`);
});

test('both halves of a dual carriageway are one crossing, as good as its worse half', () => {
  // At Side Street's junction on the eastbound half, then mid-block on the westbound half.
  const { crossings } = analyseWalk(index, [43, 42, 45, 44, 46]);
  assert.equal(crossings.length, 1);
  assert.equal(crossings[0].halves, 2);
  assert.equal(crossings[0].isMidBlock, true);
});

test('a road crossed at a junction and back mid-block nearby is two crossings', () => {
  const { crossings } = analyseWalk(index, [55, 52, 56, 57, 53, 58]);
  assert.deepEqual(
    crossings.map(({ road, isMidBlock }) => [road, isMidBlock]),
    [
      ['Mabini', false],
      ['Mabini', true],
    ],
  );
});

test("metres along each big road's line are counted", () => {
  const { alongMetres } = analyseWalk(index, [4, 2, 16, 3, 15]);
  assert.ok(alongMetres['Taft Avenue'] > 50 && alongMetres['Taft Avenue'] < 58);
});
