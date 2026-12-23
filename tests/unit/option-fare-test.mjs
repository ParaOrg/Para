// A way's fare in Go here (src/features/routes/cards/option-fare.ts): the trip card's own rule, for
// the ride between the two hintuans the way boards and gets off at, and the picks its trip opens
// with; and which ways are shown, by what title, and the signboard they say.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/option-fare-test.mjs
import { after, before, mock, test } from 'node:test';
import assert from 'node:assert/strict';

import { fareRoom, optionFare, optionPicks } from '../../src/features/routes/cards/option-fare.ts';
import {
  optionTitle,
  signboardWords,
  titlesAlike,
  waysShown,
} from '../../src/features/routes/cards/option-words.ts';
import { FREE } from '../../src/features/routes/cards/trip-fare.ts';
import { setBeside } from '../../src/features/routes/model/beside-slot.ts';
import { besideReader } from '../../src/features/routes/model/beside-source.ts';
import { rideFare } from '../../src/features/routes/model/fares.ts';
import { rideSpan } from '../../src/features/routes/model/ride.ts';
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
// The full line, a point every 100 m, up a side road at 3 km and back down at 4: 12.4 km, where the
// overview goes 10.4.
const north = ([lng, lat], northM) => [lng, lat + northM / 111_195];
const FULL = {
  type: 'LineString',
  coordinates: [
    ...Array.from({ length: 31 }, (_, i) => at(i * 100)),
    ...Array.from({ length: 11 }, (_, i) => north(at(3000 + i * 100), 1000)),
    ...Array.from({ length: 65 }, (_, i) => at(4000 + i * 100)),
  ],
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
  // 8.5 km: ₱14 for the first 4 and ₱2 for each after, the part km counted down and up.
  const { regular } = optionFare(way('jeepney', NEAR, FAR), FULL, STOPS);
  assert.equal(regular, '₱22–24');
  // Boarding where the route leaves, 9.7 km.
  assert.equal(optionFare(way('jeepney', HEAD, FAR), FULL, STOPS).regular, '₱24–26');
  // Getting off where it ends, 11.2 km.
  assert.equal(optionFare(way('jeepney', NEAR, TAIL), FULL, STOPS).regular, '₱28–30');
  // From end to end, 12.4 km.
  assert.equal(optionFare(way('jeepney', HEAD, TAIL), FULL, STOPS).regular, '₱30–32');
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

test('before the full line is read, a row keeps room for as wide a fare, and for none where none comes', () => {
  const room = (mode, isDiscounted, boardAt = NEAR, getOffAt = FAR, code = null) =>
    fareRoom(way(mode, boardAt, getOffAt, code), STOPS, isDiscounted);
  const shapeOf = (fare) => fare.replace(/\d/g, '0');
  // The overview is 2 km short of the ride, so its own fare is another one, of the same width.
  assert.equal(room('jeepney', false), '₱00–00');
  assert.equal(shapeOf(optionFare(way('jeepney', NEAR, FAR), FULL, STOPS).regular), '₱00–00');
  // The first 4 km are one fare, whole.
  assert.equal(room('jeepney', false, HEAD, NEAR), '₱00');
  assert.equal(
    room('jeepney', true, HEAD, NEAR),
    shapeOf(rideFare('jeepney', 1200, undefined, 'discounted')),
  );
  assert.equal(room('ferry', false), 'Free');
  assert.equal(room('p2p', false), null);
});

test('a way opens its trip with its two hintuans picked, an end of the route as that end', () => {
  const picks = (boardAt, getOffAt) => optionPicks(way('jeepney', boardAt, getOffAt), STOPS);
  assert.deepEqual(picks(NEAR, FAR), { startId: 'near', pickedId: 'far', endPicked: null });
  assert.deepEqual(picks(HEAD, FAR), { startId: null, pickedId: 'far', endPicked: null });
  assert.deepEqual(picks(NEAR, TAIL), { startId: 'near', pickedId: null, endPicked: 'to' });
});

test("another box of an end's place is a stop of its own: the ride is cut and priced there, where it is marked", () => {
  // The line stops at Cubao again 600 m on, before Anonas, and at Antipolo twice before its end.
  const [head2, tail2] = [box('head2', 'Cubao', 600), box('tail2', 'Antipolo', 8600)];
  const tail3 = box('tail3', 'Antipolo', 9900);
  const hotspots = [...HOTSPOTS, head2, tail2, tail3];
  const stops = { ...STOPS, hotspots };
  const { direction } = way('jeepney', NEAR, tail2);
  const picks = (boardAt, getOffAt) => optionPicks(way('jeepney', boardAt, getOffAt), stops);
  assert.deepEqual(picks(NEAR, tail2), { startId: 'near', pickedId: 'tail2', endPicked: null });
  assert.deepEqual(picks(head2, FAR), { startId: 'head2', pickedId: 'far', endPicked: null });
  const span = rideSpan({ ...direction, shape: FULL }, hotspots, 'head2', 'tail2', null, true);
  const marks = [span.from, span.at].map(([lng]) => Math.round((lng - 121) * 107_604));
  assert.deepEqual(marks, [600, 8600]);
  // 9.4 km to it, not the 11.2 to the End.
  assert.equal(optionFare(way('jeepney', NEAR, tail2), FULL, stops).regular, '₱24–26');
  // Nor is a ride to the End priced from another box of the place it boards at, further on.
  const near2 = { ...stops, hotspots: [...hotspots, box('near2', 'Anonas', 2900)] };
  assert.equal(optionFare(way('jeepney', NEAR, TAIL), FULL, near2).regular, '₱28–30');
  // On a trip card a row is its place: its ride goes on to the last box of it.
  const row = rideSpan({ ...direction, shape: FULL }, hotspots, 'near', 'tail2');
  assert.equal(Math.round(row.metres), 10_700);
});

test('an end of the route partway along its line is a stop like any other: the ride is cut there', () => {
  // The route leaves from Anonas and ends at Katipunan, its line drawn on past both.
  const { direction } = way('jeepney', NEAR, FAR);
  const route = { ...direction.route, headHotspotId: NEAR.id, tailHotspotId: FAR.id };
  const option = { direction: { ...direction, route }, boardAt: NEAR, getOffAt: FAR };
  assert.deepEqual(optionPicks(option, STOPS), {
    startId: 'near',
    pickedId: 'far',
    endPicked: null,
  });
  // The 8.5 km between them, not the line's 12.4.
  assert.equal(optionFare(option, FULL, STOPS).regular, '₱22–24');
});

test("an end's box that the line does not stop at is still that end", () => {
  const aside = { ...box('aside', 'Antipolo', 10_300) };
  aside.area = { type: 'Polygon', coordinates: [[at(20_000), at(20_010), at(20_005), at(20_000)]] };
  const stops = { ...STOPS, hotspots: [...HOTSPOTS, aside] };
  assert.equal(optionPicks(way('jeepney', NEAR, aside), stops).endPicked, 'to');
});

test("a train's stop is picked by its station's row, whichever of its boxes it was found by", () => {
  const far2 = box('far2', 'Katipunan', 7800);
  const stops = { ...STOPS, hotspots: [...HOTSPOTS, far2] };
  const picks = (mode) => optionPicks(way(mode, NEAR, far2, 'LRT-2'), stops);
  assert.equal(picks('lrt').pickedId, 'far');
  assert.equal(picks('jeepney').pickedId, 'far2');
  assert.deepEqual(
    optionFare(way('lrt', NEAR, far2, 'LRT-2'), FULL, stops),
    railFares('LRT-2', 'Anonas', 'Katipunan'),
  );
});

test('a road route says its signboard; a train has none to look for, whatever its record says', () => {
  const signboardOf = (mode) => {
    const { direction } = way(mode, NEAR, FAR);
    return signboardWords({ ...direction, route: { ...direction.route, signboard: 'CUBAO' } });
  };
  assert.equal(signboardOf('jeepney'), 'Signboard: CUBAO');
  assert.equal(signboardOf('lrt'), null);
});

test("the Start's place, passed again further on, is priced by where it is passed, never as the Start", () => {
  // 7 km along: the line leaves Cubao, passes Anonas, and passes Cubao once more.
  const again = box('head2', 'Cubao', 5000);
  const hotspots = [...HOTSPOTS, again];
  const stops = { hotspots, hotspotsAlong: () => [NEAR, again, FAR] };
  // 5.8 km from Anonas to it, and 2.7 on from it.
  assert.equal(optionFare(way('jeepney', NEAR, again), FULL, stops).regular, '₱16–18');
  assert.equal(optionFare(way('jeepney', again, FAR), FULL, stops).regular, '₱14');
  // From the Start itself, 9.7 km as ever.
  assert.equal(optionFare(way('jeepney', HEAD, FAR), FULL, stops).regular, '₱24–26');
  const picks = (boardAt, getOffAt) => optionPicks(way('jeepney', boardAt, getOffAt), stops);
  assert.deepEqual(picks(NEAR, again), { startId: 'near', pickedId: 'head2', endPicked: null });
  assert.equal(picks(again, FAR).startId, 'head2');
});

test('the best five ways are shown, and More ways counts the rest', () => {
  const ways = Array.from({ length: 8 }, () => way('jeepney', NEAR, FAR));
  assert.deepEqual(waysShown(ways, false), { shown: ways.slice(0, 5), moreCount: 3 });
  assert.deepEqual(waysShown(ways, true), { shown: ways, moreCount: 0 });
  assert.deepEqual(waysShown(ways.slice(0, 5), false), { shown: ways.slice(0, 5), moreCount: 0 });
});

test('a way says its via only where another in the list has the same title', () => {
  const viaOf = (via, mode = 'jeepney') => {
    const one = way(mode, NEAR, FAR);
    return { ...one, direction: { ...one.direction, route: { ...one.direction.route, via } } };
  };
  const [almar, maligaya, bus] = [viaOf('Almar'), viaOf('Maligaya'), viaOf('Almar', 'bus')];
  const alike = titlesAlike([almar, maligaya, bus]);
  const titles = [almar, maligaya, bus].map(({ direction }) =>
    optionTitle(direction, alike.has(optionTitle(direction))),
  );
  assert.deepEqual(titles, [
    'Jeep · Cubao to Antipolo via Almar',
    'Jeep · Cubao to Antipolo via Maligaya',
    'Bus · Cubao to Antipolo',
  ]);
  assert.equal(titlesAlike([almar, bus]).size, 0);
});
