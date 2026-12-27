// Each direction's lane side (scripts/publish/lane-sides.mjs, shared-stretches.mjs): two directions
// that run a stretch the same way take the same side, opposite ways opposite sides, the heaviest
// stretches settled first; a group's longest direction takes +1 running north, or east. The map
// multiplies a stripe's offset by it (CONTEXT.md, Lane).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/lane-sides-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { M_PER_DEG } from '../../src/shared/utils/geo.ts';
import { laneSideNotes, laneSides } from '../../scripts/publish/lane-sides.mjs';
import { sharedStretches } from '../../scripts/publish/shared-stretches.mjs';
import { readPublished } from '../../scripts/checks/check-map-data.mjs';

const LAT = 14.6;
/** A point `east` and `north` metres from a spot in Manila. */
const at = ([east, north]) => [
  121 + east / (M_PER_DEG * Math.cos((LAT * Math.PI) / 180)),
  LAT + north / M_PER_DEG,
];

/** A drawn direction of `mode` through `points` (metres east and north). Sample data. */
const direction = (id, mode, points, extra = {}) => ({
  id,
  routeId: id,
  name: `${id} way`,
  route: { id, mode, name: `Route ${id}` },
  shape: { type: 'LineString', coordinates: points.map(at) },
  ...extra,
});

const sidesOf = (directions) => Object.fromEntries(laneSides(directions).sides);

test("one route's two directions, on one street opposite ways, take opposite sides", () => {
  const sides = sidesOf([
    direction('out', 'bus', [
      [0, 0],
      [0, 2000],
    ]),
    direction('back', 'bus', [
      [5, 2000],
      [5, 0],
    ]),
  ]);
  assert.deepEqual(sides, { out: 1, back: -1 });
});

test('two bus routes the same way along one road take the same side', () => {
  const { sides, split } = laneSides([
    direction('a', 'bus', [
      [0, 0],
      [0, 2000],
    ]),
    direction('b', 'bus', [
      [3, -500],
      [3, 1500],
    ]),
  ]);
  assert.equal(sides.get('a'), sides.get('b'));
  assert.deepEqual(split, []);
});

test('a bus and a UV Express running a road opposite ways take opposite sides', () => {
  const sides = sidesOf([
    direction('bus', 'bus', [
      [0, 0],
      [0, 2000],
    ]),
    direction('uv', 'uv_express', [
      [4, 2000],
      [4, 0],
    ]),
  ]);
  assert.equal(sides.bus, -sides.uv);
});

test('lines that only cross share nothing, and each takes its side by the compass', () => {
  const north = direction('north', 'bus', [
    [0, 0],
    [0, 2000],
  ]);
  const east = direction('east', 'e_jeepney', [
    [-1000, 1000],
    [1000, 1000],
  ]);
  assert.deepEqual(sharedStretches([north, east].map((v) => v.shape.coordinates)), []);
  assert.deepEqual(sidesOf([north, east]), { north: 1, east: 1 });
});

test("a lone line's side follows the north, or east, rule from its first point to its last", () => {
  const lone = (points) => sidesOf([direction('v', 'bus', points)]).v;
  assert.equal(
    lone([
      [0, 0],
      [100, 2000],
    ]),
    1,
  );
  assert.equal(
    lone([
      [0, 2000],
      [100, 0],
    ]),
    -1,
  );
  assert.equal(
    lone([
      [0, 0],
      [2000, -500],
    ]),
    1,
  );
  assert.equal(
    lone([
      [2000, 0],
      [0, 500],
    ]),
    -1,
  );
});

/**
 * Three directions that can't agree: A and B run one road east together (1.5 km), B and C another
 * north (1.2 km), and A and C a third opposite ways (300 m).
 */
const TRIANGLE = [
  direction('A', 'bus', [
    [0, 0],
    [1500, 0],
    [300, 10000],
    [0, 10000],
  ]),
  direction('B', 'bus', [
    [0, 5],
    [1500, 5],
    [10000, 0],
    [10000, 1200],
  ]),
  direction('C', 'uv_express', [
    [10005, 0],
    [10005, 1200],
    [0, 9995],
    [300, 9995],
  ]),
];

test("a group that can't all agree keeps its heaviest stretches and reports the light one split", () => {
  const { sides, split, sharedMetres, splitMetres } = laneSides(TRIANGLE);
  assert.equal(sides.get('A'), sides.get('B'));
  assert.equal(sides.get('B'), sides.get('C'));
  assert.equal(split.length, 1);
  assert.deepEqual([split[0].a, split[0].b], ['A', 'C']);
  assert.ok(split[0].metres > 250 && split[0].metres <= 310, `${split[0].metres} m`);
  assert.equal(splitMetres, split[0].metres);
  assert.ok(sharedMetres > 2900 && sharedMetres < 3100, `${sharedMetres} m`);
});

test('the sides and the split do not depend on the order of the rows', () => {
  const forward = laneSides(TRIANGLE);
  const backward = laneSides([...TRIANGLE].reverse());
  assert.deepEqual([...backward.sides].sort(), [...forward.sides].sort());
  assert.deepEqual(backward.split, forward.split);
});

test('a jeep, a tricycle, a train, the ferry and a slot take no side; P2P and the Carousel do', () => {
  const road = [
    [0, 0],
    [0, 2000],
  ];
  const sides = sidesOf([
    direction('jeep', 'jeepney', road),
    direction('tricycle', 'tricycle', road),
    direction('lrt', 'lrt', road),
    direction('ferry', 'ferry', road),
    { ...direction('slot', 'bus', road), shape: null },
    direction('p2p', 'p2p', road),
    direction('carousel', 'busway', road),
  ]);
  assert.deepEqual(sides, { carousel: 1, p2p: 1 });
});

test('a direction that doubles back along its own street is split there, and noted', () => {
  const there = [
    [0, 0],
    [0, 500],
    [0, 1000],
  ];
  const back = [
    [6, 1000],
    [6, 500],
  ];
  const uTurn = direction('U', 'bus', [...there, ...back]);
  const { split, sharedMetres } = laneSides([uTurn]);
  assert.equal(split.length, 1);
  assert.deepEqual([split[0].a, split[0].b], ['U', 'U']);
  assert.ok(split[0].metres > 450 && split[0].metres <= 510, `${split[0].metres} m`);
  assert.equal(sharedMetres, split[0].metres);
  const [note] = laneSideNotes([{ ...uTurn, laneSide: 1 }]);
  assert.match(note, /^Route U · U way doubles back along its own street for \d+ m/);
  // A bend is not a doubling back, nor a line that runs on without turning.
  const bend = direction('L', 'bus', [
    [0, 0],
    [0, 1000],
    [1000, 1000],
  ]);
  assert.deepEqual(laneSides([bend]).split, []);
});

test('the notes name a direction with no side, and a pair split over 200 m', () => {
  const notes = laneSideNotes([
    ...TRIANGLE.map((v) => ({ ...v, laneSide: 1 })),
    direction('D', 'bus', [
      [50000, 0],
      [50000, 2000],
    ]),
    direction('jeep', 'jeepney', [
      [60000, 0],
      [60000, 2000],
    ]),
  ]);
  assert.equal(notes.length, 2, notes.join(' | '));
  assert.match(
    notes[0],
    /^1 direction\(s\) off the centre lane have no lane side.*Route D · D way$/,
  );
  assert.match(notes[1], /^Route A · A way and Route C · C way share \d+ m/);
});

test('200 lines on shared roads are sided well under a second', () => {
  const lines = Array.from({ length: 200 }, (_, i) => {
    const road = (i % 20) * 500;
    const start = (i % 7) * 300;
    const ends = [
      [road + (i % 3) * 4, start],
      [road + (i % 3) * 4, start + 2000],
    ];
    return direction(`v${i}`, i % 2 ? 'bus' : 'uv_express', i % 4 < 2 ? ends : ends.reverse());
  });
  const started = performance.now();
  const { sides } = laneSides(lines);
  const took = performance.now() - started;
  assert.equal(sides.size, 200);
  assert.ok(took < 1000, `${took.toFixed(0)} ms`);
});

const INDEX = fileURLToPath(new URL('../../public/data/index.v6.json', import.meta.url));

test("the committed index's lane sides are the publish's own", (t) => {
  if (!existsSync(INDEX) || !readFileSync(INDEX, 'utf8').includes('"lane_side"')) {
    // Main's scheduled publish runs main's code and copies its data here; until this code reaches
    // main, that writes no sides.
    t.skip('the committed index carries no lane sides');
    return;
  }
  const { file } = readPublished(INDEX);
  const { sides } = laneSides(file.directions);
  const given = file.directions.filter((v) => v.laneSide !== undefined);
  assert.deepEqual(
    Object.fromEntries(given.map((v) => [v.id, v.laneSide])),
    Object.fromEntries(sides),
  );
});
