// Which way round the idle map draws each route (src/features/routes/model/facing-bound.ts):
// toward the middle of Para's routes from where the commuter is, southbound with no place.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/facing-bound-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NO_PLACE_BOUND,
  boundToward,
  directionBound,
  facingDirections,
} from '../../src/features/routes/model/facing-bound.ts';

const CENTRE = [121.0, 14.6];

/** A road direction along `coords`; sample data only. */
const road = (routeId, reversed, coords, extra = {}) => ({
  id: `${routeId}-${reversed ? 'back' : 'out'}`,
  routeId,
  name: reversed ? 'B → A' : 'A → B',
  reversed,
  confidence: 'drawn',
  shape: coords ? { type: 'LineString', coordinates: coords } : null,
  route: { name: 'A – B', mode: 'jeepney' },
  ...extra,
});

/** A route's two directions along `coords`, the way back reversed. */
const both = (routeId, coords) => [
  road(routeId, false, coords),
  road(routeId, true, [...coords].reverse()),
];

test('the commuter north, west, south or east of the centre sees the bound toward it', () => {
  assert.equal(boundToward([121.0, 14.7], CENTRE), 'Southbound');
  assert.equal(boundToward([120.9, 14.6], CENTRE), 'Eastbound');
  assert.equal(boundToward([121.0, 14.5], CENTRE), 'Northbound');
  assert.equal(boundToward([121.1, 14.6], CENTRE), 'Westbound');
});

test('east–west is weighed on the ground: a degree east is shorter than a degree north', () => {
  // 0.1° east and 0.098° north: in degrees east is larger, on the ground north is (cos 14.6° ≈ 0.97).
  assert.equal(boundToward([120.9, 14.502], CENTRE), 'Northbound');
});

test('with no place, or at the centre itself, the bound is southbound', () => {
  assert.equal(NO_PLACE_BOUND, 'Southbound');
  assert.equal(boundToward(null, CENTRE), 'Southbound');
  assert.equal(boundToward(CENTRE, CENTRE), 'Southbound');
});

test('an exactly diagonal place goes north–south', () => {
  // On the equator a degree is a degree each way: one south and one west of the centre is diagonal.
  assert.equal(boundToward([-1, 0], [0, 1]), 'Northbound');
  assert.equal(boundToward([1, 1], [0, 0]), 'Southbound');
});

test('a road direction takes its bound from its line, start to end', () => {
  assert.equal(
    directionBound(
      road('r', false, [
        [121, 14.7],
        [121.01, 14.6],
      ]),
    ),
    'Southbound',
  );
  assert.equal(
    directionBound(
      road('r', false, [
        [121, 14.6],
        [121.1, 14.61],
      ]),
    ),
    'Eastbound',
  );
  assert.equal(directionBound(road('r', false, null)), null);
});

test('a loop has no bound', () => {
  const loop = road(
    'l',
    false,
    [
      [121, 14.6],
      [121.01, 14.61],
      [121, 14.6],
    ],
    {
      route: { name: 'Loop', mode: 'jeepney', isLoop: true },
    },
  );
  assert.equal(directionBound(loop), null);
});

test('each route shows its direction on the bound asked for', () => {
  const northSouth = both('ns', [
    [121, 14.7],
    [121, 14.5],
  ]);
  const eastWest = both('ew', [
    [120.9, 14.6],
    [121.1, 14.6],
  ]);
  const all = [...northSouth, ...eastWest];
  const ids = (bound) => facingDirections(all, bound).map((v) => v.id);
  // The road across the bound shows the one running most toward it: an exact tie, outbound.
  assert.deepEqual(ids('Southbound'), ['ns-out', 'ew-out']);
  assert.deepEqual(ids('Northbound'), ['ns-back', 'ew-out']);
  assert.deepEqual(ids('Eastbound'), ['ns-out', 'ew-out']);
  assert.deepEqual(ids('Westbound'), ['ns-out', 'ew-back']);
});

test('a route across the bound shows the direction that leans toward it', () => {
  // East–west, falling a little south outbound: southbound picks it, northbound the way back.
  const leaning = both('lean', [
    [120.9, 14.62],
    [121.1, 14.6],
  ]);
  assert.deepEqual(
    facingDirections(leaning, 'Southbound').map((v) => v.id),
    ['lean-out'],
  );
  assert.deepEqual(
    facingDirections(leaning, 'Northbound').map((v) => v.id),
    ['lean-back'],
  );
});

test('a loop, or a route with one drawn direction, always shows it', () => {
  const loop = road(
    'l',
    false,
    [
      [121, 14.6],
      [121.01, 14.61],
      [121, 14.6],
    ],
    {
      route: { name: 'Loop', mode: 'jeepney', isLoop: true },
    },
  );
  const half = [
    road('h', false, [
      [121, 14.5],
      [121, 14.7],
    ]),
    road('h', true, null),
  ];
  for (const bound of ['Northbound', 'Southbound', 'Eastbound', 'Westbound']) {
    assert.deepEqual(
      facingDirections([loop, ...half], bound).map((v) => v.id),
      ['l-out', 'h-out'],
    );
  }
});

test('a train takes its bound as riders say it, whatever its line', () => {
  // MRT-3 North Avenue → Taft Avenue is Southbound by the stations, though this line runs north.
  const out = road(
    'mrt',
    false,
    [
      [121, 14.5],
      [121, 14.7],
    ],
    {
      name: 'North Avenue → Taft Avenue',
      route: { name: 'North Avenue – Taft Avenue', mode: 'train', routeCode: 'MRT-3' },
    },
  );
  assert.equal(directionBound(out), 'Southbound');
});
