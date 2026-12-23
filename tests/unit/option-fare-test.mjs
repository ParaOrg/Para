// A way's fare in Go here (src/features/routes/cards/option-fare.ts): the trip card's own rule, for
// the ride between the two hintuans the way boards and gets off at, and the picks its trip opens
// with, so the row and the trip never say two fares.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/option-fare-test.mjs
import { after, before, mock, test } from 'node:test';
import assert from 'node:assert/strict';

import { optionFare, optionPicks } from '../../src/features/routes/cards/option-fare.ts';
import { FREE } from '../../src/features/routes/cards/trip-fare.ts';
import { setBeside } from '../../src/features/routes/model/beside-slot.ts';
import { besideReader } from '../../src/features/routes/model/beside-source.ts';
import { railFares } from '../../src/features/routes/model/rail-fares.ts';

// The line files' reader of beside stops, as the page has it once a trip's timeline is fetched.
before(() => {
  setBeside(besideReader(null));
  // Fares change with the date: one after the guides of 28 September 2026 and their month of grace.
  mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-01T04:00:00Z') });
});
after(() => {
  setBeside(null);
  mock.timers.reset();
});

/** Metres east of 121 on the 14.6 parallel. */
const at = (eastM) => [121 + eastM / 107_604, 14.6];
const box = (id, name, eastM, kind = 'hintuan') => {
  const [lng, lat] = at(eastM);
  const d = 0.0001;
  const ring = [
    [lng - d, lat - d],
    [lng + d, lat - d],
    [lng + d, lat + d],
    [lng - d, lat + d],
    [lng - d, lat - d],
  ];
  return {
    id,
    name,
    informal: null,
    aliases: [],
    kind,
    point: { type: 'Point', coordinates: [lng, lat] },
    area: { type: 'Polygon', coordinates: [ring] },
    line: null,
  };
};

const HEAD = box('head', 'Cubao', 0, 'terminal');
const NEAR = box('near', 'Anonas', 1200);
const FAR = box('far', 'Katipunan', 7700);
const TAIL = box('tail', 'Antipolo', 10_400, 'terminal');
const HOTSPOTS = [HEAD, NEAR, FAR, TAIL];
const STOPS = { hotspots: HOTSPOTS, hotspotsAlong: () => [NEAR, FAR] };
// The full line, a point every 100 m.
const FULL = {
  type: 'LineString',
  coordinates: Array.from({ length: 105 }, (_, i) => at(i * 100)),
};

/** A way on a direction of `mode`, from one hintuan to another. */
const way = (mode, boardAt, getOffAt, routeCode = null) => ({
  direction: {
    id: 'd',
    name: 'Cubao → Antipolo',
    // The overview, simplified: never what a fare is read from.
    shape: { type: 'LineString', coordinates: [at(0), at(10_400)] },
    reversed: false,
    route: { mode, routeCode, headHotspotId: HEAD.id, tailHotspotId: TAIL.id },
  },
  boardAt,
  getOffAt,
});

test('a jeep is priced by the metres between its two hintuans on the full line', () => {
  // 6.5 km: ₱14 for the first 4 and ₱2 for each after, the part km counted down and up.
  const { regular } = optionFare(way('jeepney', NEAR, FAR), FULL, STOPS);
  assert.equal(regular, '₱18–20');
  // Boarding where the route leaves, 7.7 km.
  assert.equal(optionFare(way('jeepney', HEAD, FAR), FULL, STOPS).regular, '₱20–22');
  // Getting off where it ends, 9.2 km.
  assert.equal(optionFare(way('jeepney', NEAR, TAIL), FULL, STOPS).regular, '₱24–26');
  // From end to end, 10.4 km.
  assert.equal(optionFare(way('jeepney', HEAD, TAIL), FULL, STOPS).regular, '₱26–28');
});

test('a train is priced by its two stations, never by metres', () => {
  const fare = optionFare(way('lrt', NEAR, FAR, 'LRT-2'), FULL, STOPS);
  assert.deepEqual(fare, railFares('LRT-2', 'Anonas', 'Katipunan'));
  assert.notEqual(fare, undefined);
});

test('the ferry is free, and a ride no rule prices has no fare', () => {
  assert.equal(optionFare(way('ferry', NEAR, FAR), FULL, STOPS), FREE);
  assert.equal(optionFare(way('p2p', NEAR, FAR), FULL, STOPS), undefined);
});

test("a way opens its trip with its two hintuans picked, an end of the route as that end's own row", () => {
  const picks = (boardAt, getOffAt) => optionPicks(way('jeepney', boardAt, getOffAt), STOPS, null);
  assert.deepEqual(picks(NEAR, FAR), { startId: 'near', pickedId: 'far', endPicked: null });
  assert.deepEqual(picks(HEAD, FAR), { startId: null, pickedId: 'far', endPicked: null });
  assert.deepEqual(picks(NEAR, TAIL), { startId: 'near', pickedId: null, endPicked: 'to' });
});
