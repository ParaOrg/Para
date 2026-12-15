// Which way round the public map's route list shows each route (src/features/routes/model/
// compass-way.ts, the WayRule handed to departures.ts): from the end nearer the commuter; with no
// place for them, or neither end clearly nearer, from the north end, or the east end on a route
// mainly east–west. Vice Versa turns every route. The ‹ fan (card-stack.ts, tripBack) and Vice
// Versa's words (list-way.ts, listWay) read the same rule.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/compass-way-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tripBack } from '../../src/features/routes/cards/card-stack.ts';
import { listWay } from '../../src/features/routes/cards/list-way.ts';
import {
  backOf,
  compassWay,
  NEARER_BY_M,
  restingDirections,
  routeEnds,
  startsAtTail,
} from '../../src/features/routes/model/compass-way.ts';
import {
  departures,
  directionToOpen,
  HEAD_FIRST,
  otherWayHasRoutes,
} from '../../src/features/routes/model/departures.ts';
import { NO_PICKS } from '../../src/features/routes/model/mode-filter.ts';
import { railBound } from '../../src/features/routes/model/rail-codes.ts';

const COMPASS = compassWay(null);

/**
 * A route's two directions between `head` and `tail`, straight, named `Head → Tail`; its way back
 * a slot, with no line, when `isBackDrawn` is false. Sample data.
 */
const route = (id, [headName, head], [tailName, tail], isBackDrawn = true) =>
  [false, true].map((reversed) => ({
    id: `${id}-${reversed ? 'back' : 'out'}`,
    routeId: id,
    name: reversed ? `${tailName} → ${headName}` : `${headName} → ${tailName}`,
    reversed,
    shape:
      reversed && !isBackDrawn
        ? null
        : { type: 'LineString', coordinates: reversed ? [tail, head] : [head, tail] },
    route: {
      id,
      name: `${headName} – ${tailName}`,
      mode: 'bus',
      headHotspotId: headName,
      tailHotspotId: tailName,
    },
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
  for (const back of [false, true]) {
    const shown = departures([loop], back, COMPASS).flatMap((p) => p.directions.map((d) => d.v));
    assert.deepEqual(shown, [loop]);
  }
});

test('a slot is decided by its drawn direction’s line, the same way round as its route', () => {
  const [out, back] = pitxPalay;
  const slot = { ...out, shape: null };
  assert.equal(backOf(slot, [slot, back], null), true, 'PITX → S. Palay is turned');
  assert.equal(backOf(back, [slot, back], null), false, 'S. Palay → PITX is the default');
});

test('routes sharing a place leave from it together, and Vice Versa turns them all', () => {
  const all = [...pitxPalay, ...palayKamuning];
  assert.deepEqual(listed(departures(all, false, COMPASS)), [
    ['S. Palay', ['PITX', 'GMA Kamuning']],
  ]);
  assert.deepEqual(listed(departures(all, true, COMPASS)), [
    ['PITX', ['S. Palay']],
    ['GMA Kamuning', ['S. Palay']],
  ]);
  assert.equal(otherWayHasRoutes(all, false, COMPASS), true);
});

test('by PITX, the list starts there; Vice Versa still turns every route', () => {
  const all = [...pitxPalay, ...palayKamuning];
  const byPitx = [120.995, 14.515];
  // GMA Kamuning is nearer PITX than S. Palay is: that route leaves from it, northbound too.
  assert.deepEqual(listed(departures(all, false, compassWay(byPitx))), [
    ['PITX', ['S. Palay']],
    ['GMA Kamuning', ['S. Palay']],
  ]);
  assert.deepEqual(listed(departures(all, true, compassWay(byPitx))), [
    ['S. Palay', ['PITX', 'GMA Kamuning']],
  ]);
});

test('a route drawn northward shows its way back by default, and so does its ‹ and Vice Versa', () => {
  // PITX – S. Palay, drawn from PITX; Novaliches – S. Palay, mainly east–west from its east end,
  // drawn one way only. They share a tail, S. Palay, so drawn as they are they would fan together.
  const novaliches = route('nova', ['Novaliches', [121.2, 14.85]], PALAY, false);
  const all = [...pitxPalay, ...novaliches];
  const [pitxOut, pitxBack] = pitxPalay;
  assert.equal(COMPASS(pitxOut, all), true, 'PITX → S. Palay is the turned way');
  assert.equal(COMPASS(pitxBack, all), false, 'S. Palay → PITX is the default');
  // As drawn, PITX → S. Palay fans with Novaliches → S. Palay; by the compass it is listed turned
  // and Novaliches → S. Palay not, so S. Palay → PITX is the one that fans with it.
  assert.equal(tripBack(pitxOut, all, false, HEAD_FIRST), 'fan');
  assert.equal(tripBack(pitxBack, all, false, HEAD_FIRST), null);
  assert.equal(tripBack(pitxOut, all, false, COMPASS), null);
  assert.equal(tripBack(pitxBack, all, false, COMPASS), 'fan');
  assert.deepEqual(listed(departures(all, false, COMPASS)), [
    ['S. Palay', ['PITX']],
    ['Novaliches', ['S. Palay']],
  ]);
  assert.deepEqual(listWay(all, false, 'way-round', NO_PICKS, COMPASS), {
    way: 'Vice Versa',
    wayTo: 'Vice Versa',
    isSwitchable: true,
  });
  // A lone tap on the route opens it the way the list would show it.
  assert.equal(directionToOpen(pitxPalay, COMPASS), pitxBack);
  assert.equal(directionToOpen(pitxPalay, HEAD_FIRST), pitxOut);
});

test('a trip’s ‹ opens the list at the back that shows it, by the rule that offered the ‹', () => {
  // useSavedRoutes' openList sets back = way(showing, all), the rule tripBack read: under it the
  // list always holds the trip.
  const all = [...pitxPalay, ...palayKamuning];
  for (const way of [COMPASS, compassWay([120.995, 14.515]), HEAD_FIRST]) {
    for (const trip of all) {
      const shown = departures(all, way(trip, all), way).flatMap((p) => p.directions);
      assert.ok(
        shown.some((d) => d.v === trip),
        trip.name,
      );
    }
  }
});

test('the idle map draws each route the way its list shows it by default', () => {
  const novaliches = route('nova', ['Novaliches', [121.2, 14.85]], PALAY, false);
  const loop = { ...route('ikot', PITX, PITX)[0], route: { ...pitxPalay[0].route, isLoop: true } };
  const all = [...pitxPalay, ...palayKamuning, ...novaliches, loop];
  const ids = (list) => list.map((v) => v.id);
  // S. Palay → PITX, S. Palay → GMA Kamuning, Novaliches → S. Palay, the loop: in the order given.
  assert.deepEqual(ids(restingDirections(all, COMPASS)), [
    'pitx-back',
    'kamuning-out',
    'nova-out',
    'ikot-out',
  ]);
  const listed = departures(all, false, COMPASS).flatMap((p) => p.directions.map((d) => d.v.id));
  assert.deepEqual(new Set(ids(restingDirections(all, COMPASS))), new Set(listed));
  // From beside PITX, PITX – S. Palay rests from PITX, as its list would show it.
  assert.ok(ids(restingDirections(all, compassWay([120.995, 14.515]))).includes('pitx-out'));
  // A route drawn only the way its rule turns still rests on that one line.
  const drawnBackOnly = route('back', PALAY, PITX).map((v) =>
    v.reversed ? v : { ...v, shape: null },
  );
  assert.deepEqual(ids(restingDirections(drawnBackOnly, COMPASS)), ['back-back']);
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
    const shown = departures(trains, back, COMPASS).flatMap((p) => p.directions.map((d) => d.v));
    const want = back ? ['Northbound', 'Eastbound'] : ['Southbound', 'Westbound'];
    for (const v of shown) assert.ok(want.includes(railBound(v)), `${v.name}: ${railBound(v)}`);
    assert.equal(shown.length, 3);
  }
});
