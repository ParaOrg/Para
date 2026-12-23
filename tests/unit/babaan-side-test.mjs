// The babaan side (src/features/routes/geo/right-of-line.ts): a hintuan box drawn
// across the road, cut along a direction's line, keeps the half on the
// line's right — the owner's rule of 2026-09-26, papunta and balikan alike.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/babaan-side-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readPublished } from '../../scripts/checks/check-map-data.mjs';
import { rightOfLine } from '../../src/features/routes/geo/right-of-line.ts';
import { pointInRing } from '../../src/features/routes/geo/ring.ts';
import { babaanSideFeatures } from '../../src/features/routes/map/babaan-sides.ts';
import { hotspotRing } from '../../src/features/routes/model/hotspots.ts';
import { seeded } from './fixtures/made-up-walks.mjs';

/** The committed map, every line in full: the index and its lines/ (check-map-data.mjs). */
const published = () =>
  readPublished(fileURLToPath(new URL('../../public/data/index.v4.json', import.meta.url))).file;

const square = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];
// Measured from the first corner, or a small box at 121°E is lost in the rounding.
const area = (r) => {
  const [ox, oy] = r[0];
  return (
    Math.abs(
      r.reduce((a, p, i) => {
        const q = r[(i + 1) % r.length];
        return a + (p[0] - ox) * (q[1] - oy) - (q[0] - ox) * (p[1] - oy);
      }, 0),
    ) / 2
  );
};
const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-9, `${x} is not ${y}`);
const ys = (r) => r.map((p) => p[1]);
/**
 * Whether a line's two directions' halves of a box make the box, to a millionth of its area; a
 * box neither direction cuts makes it too.
 */
const halvesMakeBox = (ring, forward, backward) =>
  forward && backward
    ? Math.abs(area(forward) + area(backward) - area(ring)) < area(ring) * 1e-6
    : forward === backward;

test('eastbound, the right is the south half; westbound on the same road, the north half', () => {
  const east = [
    [-1, 0.5],
    [2, 0.5],
  ];
  // The half's own corners and no other: one more would be drawn, though it adds no area.
  const corners = (half) => half.map(String).sort();
  // Whichever way round the box was drawn.
  for (const ring of [square, [...square].reverse()]) {
    const [right, left] = [rightOfLine(ring, east), rightOfLine(ring, [...east].reverse())];
    assert.deepEqual(corners(right), ['0,0', '0,0.5', '1,0', '1,0.5']);
    assert.deepEqual(corners(left), ['0,0.5', '0,1', '1,0.5', '1,1']);
  }
});

test('a line off centre cuts the box where it runs', () => {
  close(
    area(
      rightOfLine(square, [
        [-1, 0.3],
        [2, 0.3],
      ]),
    ),
    0.3,
  );
  close(
    area(
      rightOfLine(square, [
        [2, 0.3],
        [-1, 0.3],
      ]),
    ),
    0.7,
  );
});

test('a line that starts or ends inside is carried on until it is out', () => {
  close(
    area(
      rightOfLine(square, [
        [0.5, 0.5],
        [2, 0.5],
      ]),
    ),
    0.5,
  );
  close(
    area(
      rightOfLine(square, [
        [-1, 0.5],
        [0.4, 0.5],
      ]),
    ),
    0.5,
  );
});

test('a line that turns inside: east then north keeps all but the top left', () => {
  close(
    area(
      rightOfLine(square, [
        [-1, 0.5],
        [0.5, 0.5],
        [0.5, 2],
      ]),
    ),
    0.75,
  );
});

test('a box beside the road is not cut', () => {
  assert.equal(
    rightOfLine(square, [
      [-1, -0.00001],
      [2, -0.00001],
    ]),
    null,
  );
});

test('every line of the committed map cuts a road hintuan into two halves that make its box', () => {
  const file = published();
  // A line may run through a station's long box twice, and a station has no babaan side (ADR 0010).
  const boxes = file.hotspots.filter((s) => s.kind === 'hintuan' && s.area && !s.line);
  let cut = 0;
  for (const v of file.directions.filter((v) => v.shape)) {
    const line = v.shape.coordinates;
    const back = [...line].reverse();
    for (const box of boxes) {
      const ring = hotspotRing(box);
      const [right, left] = [rightOfLine(ring, line), rightOfLine(ring, back)];
      assert.ok(halvesMakeBox(ring, right, left), `${v.name}, ${box.name}: not the box`);
      if (!right) continue;
      cut++;
      assert.ok(area(right) > 0 && area(left) > 0, `${v.name}, ${box.name}: an empty half`);
    }
  }
  assert.ok(cut > 0, 'no box in the committed map is cut');
});

test('a line ending in the box on a repeated point still cuts it', () => {
  const once = rightOfLine(square, [
    [-1, 0.5],
    [0.6, 0.5],
  ]);
  const twice = rightOfLine(square, [
    [-1, 0.5],
    [0.6, 0.5],
    [0.6, 0.5],
  ]);
  close(area(once), 0.5);
  assert.ok(twice);
  close(area(twice), 0.5);
  const start = rightOfLine(square, [
    [0.4, 0.5],
    [0.4, 0.5],
    [2, 0.5],
  ]);
  assert.ok(start);
  close(area(start), 0.5);
});

test('a line that starts in the box and passes it again is cut along its start, both ways', () => {
  // From inside, east and out, round, and back west across the box higher up: two passes.
  const line = [
    [0.5, 0.2],
    [2, 0.2],
    [2, 0.8],
    [-1, 0.8],
  ];
  const forward = rightOfLine(square, line);
  const backward = rightOfLine(square, [...line].reverse());
  assert.ok(forward && backward);
  // Cut along y = 0.2 (the start pass) both ways: east, the right is the strip below it.
  close(Math.max(...ys(forward)), 0.2);
  close(area(forward), 0.2);
  close(area(backward), 0.8);
  assert.ok(halvesMakeBox(square, forward, backward));
});

test('which pass of a box a line cuts it along, and where a line only touches it', () => {
  const notched = [...square.slice(0, 3), [0.5, 0.4], [0, 1]];
  // The share of the box on the line's right, going and coming back; null, it is not cut.
  for (const [what, ring, line, going, back] of [
    ['one point', square, ['.5 .5'], null, null],
    ['one point three times', square, ['.5 .5', '.5 .5', '.5 .5'], null, null],
    ['along an edge', square, ['-1 1', '2 1'], null, null],
    ['past a corner, touching it', square, ['.5 1.5', '1.5 .5'], null, null],
    ['in, and back out the way it came', square, ['-1 .5', '.5 .5', '-1 .5'], null, null],
    ['touches a corner, then crosses', square, ['-.5 .5', '.5 1.5', '.5 -1'], 0.5, 0.5],
    ['from corner to corner', square, ['-1 -1', '2 2'], 0.5, 0.5],
    ['points of the line on both edges', square, ['-1 .3', '0 .3', '1 .3', '2 .3'], 0.3, 0.7],
    ['in and out by one edge', square, ['-1 .2', '.5 .2', '.5 .6', '-1 .6'], 0.8, 0.2],
    ['turning due north, ending in it', square, ['-1 .2', '.3 .2', '.3 .6'], 0.76, 0.24],
    // The notch is out of the box: the line is in, out and in again.
    ['a notched box, along the first of two', notched, ['-1 .7', '2 .7'], 0.6625, 0.0375],
    ['twice, no end in the box: the first', square, ['-1 .2', '2 .2', '2 .7', '-1 .7'], 0.2, 0.7],
    ['twice, both ends in it: the first', square, ['.5 .2', '2 .2', '2 .7', '.5 .7'], 0.2, 0.7],
    ['twice, ending in it: the end', square, ['-1 .2', '2 .2', '2 .7', '.5 .7'], 0.3, 0.7],
    ['twice, ending on its edge: the first', square, ['-1 .2', '2 .2', '2 .7', '1 .7'], 0.2, 0.7],
  ]) {
    const points = line.map((p) => p.split(' ').map(Number));
    for (const [walked, share] of [
      [points, going],
      [[...points].reverse(), back],
    ]) {
      const right = rightOfLine(ring, walked);
      if (share === null) assert.equal(right, null, what);
      else {
        assert.ok(right, what);
        assert.ok(Math.abs(area(right) - share) < 1e-9, `${what}: ${area(right)}`);
      }
    }
  }
});

test('made-up lines once through a box, ends in it and points repeated: the half on the right, and the two make the box', () => {
  const { rand, pick } = seeded(20261004);
  const boxes = [
    [0, 0, 1, 1],
    [0, 0, 2, 0.2],
    [121, 14.6, 121.0001, 14.6001], // ten metres at Manila
  ];
  for (let n = 0; n < 2000; n++) {
    const [w, s, e, north] = pick(boxes);
    const [wide, high] = [e - w, north - s];
    const ring = [
      [w, s],
      [e, s],
      [e, north],
      [w, north],
    ];
    if (rand() < 0.5) ring.reverse();
    // Of the box's width or height: half of them on quarters, where they meet its corners.
    const part = (lo, hi) => lo + (hi - lo) * (rand() < 0.5 ? pick([0.25, 0.5, 0.75]) : rand());
    // Always onward, west to east or south to north, so the line never crosses itself.
    const inside = Array.from({ length: pick([2, 3, 4]) }, () => [part(0, 1), part(0, 1)]);
    inside.sort((a, b) => a[0] - b[0]);
    const onward = inside.filter((p, i) => i === 0 || p[0] > inside[i - 1][0]);
    const isEndIn = [rand() < 0.3, rand() < 0.3];
    if (onward.length < 2) isEndIn.fill(false);
    if (!isEndIn[0]) onward.unshift([part(-2, 0), part(-2, 2)]);
    if (!isEndIn[1]) onward.push([part(1, 3), part(-2, 2)]);
    const isNorthward = rand() < 0.5;
    const toBox = ([along, across]) => (isNorthward ? [across, along] : [along, across]);
    const line = onward
      .map(toBox)
      .map(([x, y]) => [w + x * wide, s + y * high])
      .flatMap((p) => (rand() < 0.2 ? [p, p] : [p]));
    const said = JSON.stringify({ ring, line });

    const right = rightOfLine(ring, line);
    const left = rightOfLine(ring, [...line].reverse());
    assert.ok(right && left, `not cut: ${said}`);
    assert.ok(halvesMakeBox(ring, right, left), `not the box: ${said}`);
    // A hair to the right of the line, just past its first point inside. In shares of the box, where
    // pointInRing can tell a hair even in ten metres.
    const first = onward.indexOf(inside[0]);
    const [[x, y], [toX, toY]] = [toBox(onward[first]), toBox(onward[first + 1])];
    const [dx, dy] = [(toX - x) / 1000, (toY - y) / 1000];
    const hair = 1e-6 / Math.hypot(dx, dy);
    const beside = [x + dx + dy * hair, y + dy - dx * hair];
    const inShares = (piece) => piece.map(([px, py]) => [(px - w) / wide, (py - s) / high]);
    assert.ok(pointInRing(beside, inShares(right)), `not on the right: ${said}`);
    assert.ok(!pointInRing(beside, inShares(left)), `on both sides: ${said}`);
  }
});

test('the babaan sides: each hintuan the line cuts, its half on the right, in the order the line reaches them', () => {
  // A road due east, a point every 100 m, and boxes 20 m wide beside it or across it.
  const at = (east, north) => [121 + east / 107_600, 14.6 + north / 111_195];
  const box = (id, east, { south = -10, north = 10, kind = 'hintuan', ...rest } = {}) => {
    const ring = [at(east, south), at(east + 20, south), at(east + 20, north), at(east, north)];
    const area = { type: 'Polygon', coordinates: [[...ring, ring[0]]] };
    const point = { type: 'Point', coordinates: at(east + 10, (south + north) / 2) };
    return { id, name: id, informal: null, kind, point, area, line: null, ...rest };
  };
  const hotspots = [
    box('start', 0, { kind: 'terminal' }),
    box('end', 380, { kind: 'terminal' }),
    box('third', 250),
    // Two on one segment, the farther read first.
    box('second', 160),
    box('first', 120),
    box('beside the road', 220, { south: 2, north: 20 }),
    box('on another street', 220, { south: 200, north: 220 }),
    box('terminal on the way', 310, { kind: 'terminal' }),
    box('station', 340, { line: 'LRT-1' }),
    box('no box drawn', 280, { area: null }),
  ];
  const east = [0, 100, 200, 300, 400].map((metres) => at(metres, 0));
  const west = [...east].reverse();
  const route = { mode: 'jeepney', routeCode: null, headHotspotId: 'start', tailHotspotId: 'end' };
  const sides = (coordinates, direction = {}) =>
    babaanSideFeatures(
      { id: 'v', reversed: false, route, shape: { type: 'LineString', coordinates }, ...direction },
      hotspots,
    ).map(({ properties, geometry }) => {
      const metres = geometry.coordinates[0].map(([, lat]) => Math.round((lat - 14.6) * 111_195));
      return `${properties.id}: ${Math.min(...metres)} to ${Math.max(...metres)}`;
    });

  const eastbound = ['first: -10 to 0', 'second: -10 to 0', 'third: -10 to 0'];
  const westbound = ['third: 0 to 10', 'second: 0 to 10', 'first: 0 to 10'];
  assert.deepEqual(sides(east), eastbound);
  assert.deepEqual(sides(west), eastbound, 'drawn from its far end, it still runs east');
  assert.deepEqual(sides(east, { reversed: true }), westbound);
  assert.deepEqual(sides(west, { reversed: true }), westbound);
  const unknownEnd = { ...route, tailHotspotId: null };
  assert.deepEqual(
    sides(east, { route: unknownEnd }),
    eastbound,
    'with an end not known, as drawn',
  );
  // Past two boxes on their north, 3 m clear, then back through them: cut where it crosses.
  const beside = [at(100, 13), at(200, 13), at(200, 0), at(100, 0)];
  assert.deepEqual(
    sides(beside),
    ['first: 0 to 10', 'second: 0 to 10'],
    'beside them, then back across them',
  );
  const train = { ...route, mode: 'lrt', routeCode: 'LRT-1' };
  assert.deepEqual(sides(east, { route: train }), [], 'a train, at its own station');
  assert.deepEqual(babaanSideFeatures(null, hotspots), [], 'nothing chosen');
});

test('a box bound the other way has no babaan side for a direction that does not stop there', () => {
  const file = published();
  // A box that is no direction's own end: those are stops whichever way they are bound.
  const isOwnEnd = (id, { route }) => id === route.headHotspotId || id === route.tailHotspotId;
  const [v, id] = file.directions
    .flatMap((d) => babaanSideFeatures(d, file.hotspots).map((f) => [d, f.properties.id]))
    .find(([d, box]) => !isOwnEnd(box, d));
  const boundTo = (directionIds) =>
    file.hotspots.map((s) => (s.id === id ? { ...s, directionIds } : s));
  const all = babaanSideFeatures(v, file.hotspots);
  assert.deepStrictEqual(babaanSideFeatures(v, boundTo([v.id])), all);
  assert.deepStrictEqual(
    babaanSideFeatures(v, boundTo(['back'])),
    all.filter((f) => f.properties.id !== id),
  );
});

test('of a line that passes a bounded box both ways, the side is the one of the pass it stops at', () => {
  // Up through the box's west part and back down through its east part, 0.6 of a box over.
  const [x, y, size] = [121, 14.6, 0.0004];
  const at = (e, n) => [x + e * size, y + n * size];
  const ring = [at(0, 0), at(1, 0), at(1, 1), at(0, 1), at(0, 0)];
  const line = [at(0.2, -3), at(0.2, 4), at(0.8, 4), at(0.8, -4)];
  const stop = {
    id: 's',
    name: 's',
    informal: null,
    kind: 'hintuan',
    point: { type: 'Point', coordinates: at(0.5, 0.5) },
    area: { type: 'Polygon', coordinates: [ring] },
  };
  const route = { mode: 'jeepney', isLoop: true, headHotspotId: null, tailHotspotId: null };
  const v = { id: 'v', reversed: false, route, shape: { coordinates: line } };
  const side = (bound) => {
    const [feature] = babaanSideFeatures(v, [{ ...stop, bound, directionIds: ['v'] }]);
    return area(feature.geometry.coordinates[0].slice(0, -1)) / size ** 2;
  };
  const isNear = (share, expected) => assert.ok(Math.abs(share - expected) < 1e-6, `${share}`);
  isNear(side('Northbound'), 0.8);
  isNear(side('Southbound'), 0.8);
  assert.deepStrictEqual(
    babaanSideFeatures(v, [{ ...stop, bound: 'Southbound', directionIds: ['v'] }])[0].geometry,
    babaanSideFeatures({ ...v, shape: { coordinates: line.slice(2) } }, [stop])[0].geometry,
  );
});
