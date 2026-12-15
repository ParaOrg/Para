// Which way round a route list shows each route (src/features/routes/model/compass-way.ts, and
// departures in departures.ts): from the end nearer the commuter; with no place for them, or
// neither end clearly nearer, from the north end, or the east end on a route mainly east–west.
// Vice Versa turns every route.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/compass-way-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  backOf,
  isOnWay,
  NEARER_BY_M,
  routeEnds,
  startsAtTail,
} from '../../src/features/routes/model/compass-way.ts';
import { departures, otherWayHasRoutes } from '../../src/features/routes/model/departures.ts';
import { railBound } from '../../src/features/routes/model/rail-codes.ts';

/** A route's two directions between `head` and `tail`, straight, named `Head → Tail`. Sample data. */
const route = (id, [headName, head], [tailName, tail]) =>
  [false, true].map((reversed) => ({
    id: `${id}-${reversed ? 'back' : 'out'}`,
    routeId: id,
    name: reversed ? `${tailName} → ${headName}` : `${headName} → ${tailName}`,
    reversed,
    shape: { type: 'LineString', coordinates: reversed ? [tail, head] : [head, tail] },
    route: { id, name: `${headName} – ${tailName}`, mode: 'bus' },
  }));

// The owner's example, its ends where the published map has them.
const PITX = ['PITX', [120.99193, 14.51216]];
const PALAY = ['S. Palay', [121.05759, 14.8586]];
const KAMUNING = ['GMA Kamuning', [121.04228, 14.63733]];
const pitxPalay = route('pitx', PITX, PALAY);
const palayKamuning = route('kamuning', PALAY, KAMUNING);

const listed = (places) => places.map((p) => [p.from, p.directions.map((d) => d.to)]);

test('a route running north–south leaves from its north end', () => {
  assert.equal(startsAtTail({ head: [121, 14.7], tail: [121, 14.5] }, null), false);
  assert.equal(startsAtTail({ head: [121, 14.5], tail: [121, 14.7] }, null), true);
});

test('a route running mainly east–west leaves from its east end', () => {
  assert.equal(startsAtTail({ head: [121.1, 14.6], tail: [120.9, 14.62] }, null), false);
  assert.equal(startsAtTail({ head: [120.9, 14.6], tail: [121.1, 14.62] }, null), true);
});

test('a diagonal goes by its larger part, a degree east shrunk by the cosine of the latitude', () => {
  // 0.05° west and 0.049° north: east–west on the map's grid, north–south on the ground.
  assert.equal(startsAtTail({ head: [121, 14.6], tail: [120.95, 14.649] }, null), true);
  // North-east: the north end and the east end are the same end.
  assert.equal(startsAtTail({ head: [121, 14.6], tail: [121.1, 14.65] }, null), true);
});

test('an exact tie between the axes goes north–south', () => {
  // At the equator a degree each way is the same ground: the tail is south-east of the head.
  assert.equal(startsAtTail({ head: [0, 0.005], tail: [0.01, -0.005] }, null), false);
  assert.equal(startsAtTail({ head: [0.01, -0.005], tail: [0, 0.005] }, null), true);
});

test('the commuter near the south end sees the route go north, near the north end south', () => {
  const ends = routeEnds(pitxPalay); // Head PITX in the south, tail S. Palay in the north.
  assert.equal(startsAtTail(ends, [120.995, 14.515]), false, 'by PITX: PITX → S. Palay');
  assert.equal(startsAtTail(ends, [121.05, 14.85]), true, 'by S. Palay: S. Palay → PITX');
});

test('the commuter about as far from both ends, or not located, goes by the compass', () => {
  const ends = { head: [121, 14.5], tail: [121, 14.7] };
  const middle = [121, 14.6];
  assert.equal(startsAtTail(ends, middle), true, 'midway: from the north end');
  // Nearer the head, but by less than NEARER_BY_M: still the compass's.
  const step = (NEARER_BY_M / 2 - 50) / 111_195;
  assert.equal(startsAtTail(ends, [121, 14.6 - step]), true);
  assert.equal(startsAtTail(ends, null), true, 'no place: from the north end');
});

test('a loop has no ends, and is on both ways round', () => {
  const loop = { ...pitxPalay[0], route: { ...pitxPalay[0].route, isLoop: true } };
  assert.equal(routeEnds([loop]), null);
  assert.equal(isOnWay(loop, [loop], false, null), true);
  assert.equal(isOnWay(loop, [loop], true, null), true);
});

test('a slot is decided by its drawn direction’s line, the same way round as its route', () => {
  const [out, back] = pitxPalay;
  const slot = { ...out, shape: null };
  assert.equal(backOf(slot, [slot, back], null), true, 'PITX → S. Palay is turned');
  assert.equal(backOf(back, [slot, back], null), false, 'S. Palay → PITX is the default');
});

test('routes sharing a place leave from it together, and Vice Versa turns them all', () => {
  const all = [...pitxPalay, ...palayKamuning];
  assert.deepEqual(listed(departures(all, false, null)), [['S. Palay', ['PITX', 'GMA Kamuning']]]);
  assert.deepEqual(listed(departures(all, true, null)), [
    ['PITX', ['S. Palay']],
    ['GMA Kamuning', ['S. Palay']],
  ]);
  assert.equal(otherWayHasRoutes(all, false, null), true);
});

test('by PITX, the list starts there; Vice Versa still turns every route', () => {
  const all = [...pitxPalay, ...palayKamuning];
  const byPitx = [120.995, 14.515];
  // GMA Kamuning is nearer PITX than S. Palay is: that route leaves from it, northbound too.
  assert.deepEqual(listed(departures(all, false, byPitx)), [
    ['PITX', ['S. Palay']],
    ['GMA Kamuning', ['S. Palay']],
  ]);
  assert.deepEqual(listed(departures(all, true, byPitx)), [['S. Palay', ['PITX', 'GMA Kamuning']]]);
});

test('every train on the committed map shows Southbound or Westbound by default, as its bound says', () => {
  const index = JSON.parse(
    readFileSync(new URL('../../public/data/index.v6.json', import.meta.url), 'utf8'),
  );
  const trains = index.variants
    .filter((v) => ['LRT-1', 'LRT-2', 'MRT-3'].includes(v.route.route_code))
    .map((v) => ({
      id: v.id,
      routeId: v.route_id,
      name: v.direction_name,
      reversed: v.reversed,
      shape: v.overview,
      route: { name: v.route.name, mode: v.route.mode, routeCode: v.route.route_code },
    }));
  assert.equal(new Set(trains.map((v) => v.routeId)).size, 3, 'LRT-1, LRT-2 and MRT-3');
  for (const back of [false, true]) {
    const shown = departures(trains, back, null).flatMap((p) => p.directions.map((d) => d.v));
    const want = back ? ['Northbound', 'Eastbound'] : ['Southbound', 'Westbound'];
    for (const v of shown) assert.ok(want.includes(railBound(v)), `${v.name}: ${railBound(v)}`);
    assert.equal(shown.length, 3);
  }
});
