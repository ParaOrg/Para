// A trip's timeline with the rows past its ends apart (src/features/routes/model/trip-timeline.ts):
// the hintuans its line passes before the Start's box listed above the Start, those past the End's
// under the End, each where a ride to it would end; a terminal past the
// End is no row. Where a ride lies among them (ride-rows.ts) and each row's state on the card
// (timeline-row-states.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/trip-timeline-test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

import { tripRows, tripTimeline } from '../../src/features/routes/model/trip-timeline.ts';
import { drawnTimeline } from '../../src/features/studio/panels/drawn-timeline.ts';
import { orderLinked } from '../../src/features/routes/model/timeline.ts';
import { rideRows, rowsOutsideRide } from '../../src/features/routes/model/ride-rows.ts';
import { timelineRowStates } from '../../src/features/routes/cards/timeline-row-states.ts';
import { readPublished } from '../../scripts/checks/check-map-data.mjs';
import { setBeside } from '../../src/features/routes/model/beside-slot.ts';
import { besideReader } from '../../src/features/routes/model/beside-source.ts';
import { keepLinePass } from '../../src/features/routes/model/published-pass.ts';
import { rideCut, rideSpan } from '../../src/features/routes/model/ride.ts';
import { placeKey } from '../../src/features/routes/model/places.ts';
import { lineLength } from '../../src/shared/utils/geo.ts';

// The line files' reader of beside stops (ADR 0013), as the public page has it once a trip's
// timeline is fetched: a ride to a row the line stops at beside its box is cut where its file says.
before(() => setBeside(besideReader(null)));
after(() => setBeside(null));

/** A box about 22 m a side around (lng, 14.65), a jeep hintuan unless said otherwise. */
const box = (id, lng, { informal = null, kind = 'hintuan' } = {}) => ({
  id,
  name: id,
  informal,
  aliases: [],
  kind,
  point: { type: 'Point', coordinates: [lng, 14.65] },
  area: {
    type: 'Polygon',
    coordinates: [
      [
        [lng - 0.0001, 14.6499],
        [lng + 0.0001, 14.6499],
        [lng + 0.0001, 14.6501],
        [lng - 0.0001, 14.6501],
        [lng - 0.0001, 14.6499],
      ],
    ],
  },
  createdAt: '2026-11-30T00:00:00Z',
});
/** A road east from 121.000 to 121.010, a vertex every 0.001°. */
const ROAD = Array.from({ length: 11 }, (_, i) => [Number((121 + i * 0.001).toFixed(3)), 14.65]);
const jeep = (head, tail) => ({
  id: 'v',
  routeId: 'r',
  name: `${head.id} → ${tail.id}`,
  shape: { type: 'LineString', coordinates: ROAD },
  reversed: false,
  route: { id: 'r', mode: 'jeepney', headHotspotId: head.id, tailHotspotId: tail.id },
});

// Pasong before the Start's box, Bayan between, City Hall and a terminal past the End's.
const HEAD = box('Novaliches', 121.002, { kind: 'terminal' });
const TAIL = box('Philcoa', 121.007);
const PASONG = box('Pasong', 121.001);
const BAYAN = box('Bayan', 121.004);
const CITY_HALL = box('City Hall', 121.008);
const NHA = box('NHA Interchange', 121.009, { kind: 'terminal' });
const ALL = [HEAD, TAIL, PASONG, BAYAN, CITY_HALL, NHA];
const ALONG = [PASONG, BAYAN, TAIL, CITY_HALL];
const labels = (rows) => rows.map((r) => r.label);

// A place passed twice with another place's row between (row-run.ts): the Mall's terminal, a
// Station, then the Mall's babaan past the End. The card lists the Mall twice; each row rides to
// its own box, and the list files each where its own ride ends.
const MALL = box('Mall', 121.005);
const STATION = box('Station', 121.006);
const MALL_BABAAN = box('Mall babaan', 121.0085, { informal: 'Mall' });
const ids = (rows) => rows.map((r) => r.id);

test('a place split by another row: its first row stays between, its second lies past the End', () => {
  const v = jeep(HEAD, TAIL);
  const hotspots = [HEAD, TAIL, MALL, STATION, MALL_BABAAN];
  const t = tripTimeline(v, hotspots, [MALL, STATION, TAIL, MALL_BABAAN]);
  assert.deepEqual(ids(t.between), ['Mall', 'Station']);
  assert.deepEqual(ids(t.after), ['Mall babaan']);
  assert.equal(rideCut(v, hotspots, 'Mall').endHotspotId, 'Mall');
  assert.equal(rideCut(v, hotspots, 'Mall babaan').endHotspotId, 'Mall babaan');
});

test('a place split by a stop beside the line: the same, the beside stop the row between', () => {
  // The Station's box off the road, the line stopping beside it level with 121.006 (ADR 0013).
  const besideBox = { ...STATION, id: 'Beside', name: 'Beside' };
  const metres = lineLength(ROAD.slice(0, 7));
  setBeside({
    stretches: () => [],
    metres: () => null,
    dots: (v, ride, hotspots, place) =>
      place === null || place === placeKey(besideBox)
        ? [{ hotspotId: besideBox.id, at: [121.006, 14.65], metres }]
        : [],
  });
  try {
    const v = jeep(HEAD, TAIL);
    const hotspots = [HEAD, TAIL, MALL, { ...besideBox, area: null }, MALL_BABAAN];
    const t = tripTimeline(v, hotspots, [MALL, hotspots[3], TAIL, MALL_BABAAN]);
    assert.deepEqual(ids(t.between), ['Mall', 'Beside']);
    assert.deepEqual(ids(t.after), ['Mall babaan']);
    assert.equal(rideCut(v, hotspots, 'Mall').endHotspotId, 'Mall');
  } finally {
    setBeside(besideReader(null));
  }
});

test('a loop: a place split by another row rides to its own box; one at the seam, round past it', () => {
  /** A box like `box`'s, about (lng, lat). */
  const boxAt = (id, lng, lat, informal = null) => {
    const b = box(id, lng, { informal });
    const ring = b.area.coordinates[0].map(([x, y]) => [x, y - 14.65 + lat]);
    return {
      ...b,
      point: { type: 'Point', coordinates: [lng, lat] },
      area: { ...b.area, coordinates: [ring] },
    };
  };
  // East along the road, back west 0.002° north, and down to where it set off.
  const line = [...ROAD, [121.01, 14.652], [121.0, 14.652], [121.0, 14.65]];
  const plaza = boxAt('Plaza', 121.0005, 14.65);
  const plazaPastSeam = boxAt('Plaza corner', 121.0, 14.6515, 'Plaza');
  const market = box('Market', 121.003);
  const church = box('Church', 121.005);
  const marketSide = box('Market side', 121.007, { informal: 'Market' });
  const hotspots = [plaza, market, church, marketSide, plazaPastSeam];
  const loop = {
    id: 'loop',
    routeId: 'lr',
    name: 'Loop',
    shape: { type: 'LineString', coordinates: line },
    reversed: false,
    route: {
      id: 'lr',
      mode: 'jeepney',
      isLoop: true,
      headHotspotId: 'Plaza',
      tailHotspotId: 'Plaza',
    },
  };
  assert.equal(rideCut(loop, hotspots, 'Market').endHotspotId, 'Market');
  assert.equal(rideCut(loop, hotspots, 'Market side').endHotspotId, 'Market side');
  // The Plaza is one row, its first box's: going round, the jeep passes the corner, then crosses
  // the seam to the Plaza's own box, the last of its run.
  const plazaCut = rideCut(loop, hotspots, 'Plaza');
  assert.equal(plazaCut.endHotspotId, 'Plaza');
  const span = rideSpan(loop, hotspots, 'Church', 'Plaza');
  const churchM = rideCut(loop, hotspots, 'Church').metres;
  assert.ok(span.metres > lineLength(line) - churchM, `${span.metres}: on round past the seam`);
});

test('the hintuans past the ends: Pasong above the Start, City Hall under the End, no terminal row', () => {
  const t = tripTimeline(jeep(HEAD, TAIL), ALL, ALONG);
  assert.deepEqual(labels(t.before), ['Pasong']);
  assert.deepEqual(labels(t.between), ['Bayan']);
  assert.deepEqual(labels(t.after), ['City Hall']);
  assert.deepEqual(labels(tripRows(t)), ['Pasong', 'Novaliches', 'Bayan', 'Philcoa', 'City Hall']);
});

test('a line between its own boxes: nothing apart', () => {
  const head = box('Head', 121.0);
  const tail = box('Tail', 121.01);
  const t = tripTimeline(jeep(head, tail), [head, tail, BAYAN], [BAYAN]);
  assert.deepEqual([t.before, labels(t.between), t.after], [[], ['Bayan'], []]);
});

test('the save panel’s Route line: a line drawn from its far end is read the way it is ridden', () => {
  const drawn = [...ROAD].reverse();
  const t = drawnTimeline([HEAD, TAIL], false, [...ALONG].reverse(), drawn, ALL, {
    mode: 'jeepney',
  });
  assert.deepEqual(
    [labels(t.before), labels(t.between), labels(t.after)],
    [['Pasong'], ['Bayan'], ['City Hall']],
  );
});

test('a ride among the rows past the ends: from the Start to City Hall, Pasong outside it', () => {
  const t = tripTimeline(jeep(HEAD, TAIL), ALL, ALONG);
  const beyond = { before: t.before, after: t.after };
  const ride = rideRows(t.between, null, 'City Hall', null, false, beyond);
  assert.deepEqual(ride, { first: -1, last: 2 });
  assert.deepEqual(
    [...rowsOutsideRide(t.between, null, 'City Hall', null, false, beyond)],
    ['Pasong'],
  );
  // Rows: Pasong, the Start, Bayan, the End, City Hall.
  assert.deepEqual(timelineRowStates(1, ride, false, { before: 1, after: 1 }), [
    'unselected',
    'selectedTop',
    'rest',
    'rest',
    'selected',
  ]);
  // Pasong the start and Bayan the end: ridden through the Start.
  const fromPasong = rideRows(t.between, 'Pasong', 'Bayan', null, false, beyond);
  assert.deepEqual(fromPasong, { first: -2, last: 0 });
  assert.deepEqual(timelineRowStates(1, fromPasong, false, { before: 1, after: 1 }), [
    'selected',
    'rest',
    'selectedBottom',
    'unselected',
    'unselected',
  ]);
  // Pasong the start, the End row its end.
  assert.deepEqual(rideRows(t.between, 'Pasong', null, 'to', false, beyond), {
    first: -2,
    last: 1,
  });
});

// Philcoa's place with a second box, Quezon City Hall, past the route's own: the End on the last.
const PHILCOA = box('Philcoa', 121.007, { informal: 'Philcoa' });
const QC_HALL = box('Quezon City Hall', 121.008, { informal: 'Philcoa' });
const DEPOT = box('Depot', 121.009);

test('a line that passes its own tail box, then a later box of its place: the ride, fare and rows to that box', async () => {
  const { haversine } = await import('../../src/shared/utils/geo.ts');
  const { rideSpan, rideToEnd } = await import('../../src/features/routes/model/ride.ts');
  const { wholeRideMetres } = await import('../../src/features/routes/model/trip-timeline.ts');
  const { fareFor } = await import('../../src/features/routes/cards/trip-facts.ts');
  const { rideFare } = await import('../../src/features/routes/model/fares.ts');
  const hotspots = [HEAD, PHILCOA, BAYAN, QC_HALL, DEPOT];
  // The index's full line, long enough that the End's move crosses a km: 4.48 km.
  const v = { ...jeep(HEAD, PHILCOA), metres: 4480 };
  const t = tripTimeline(v, hotspots, [BAYAN, PHILCOA, QC_HALL, DEPOT]);
  const toQcHall = haversine(ROAD[0], QC_HALL.point.coordinates);
  assert.ok(Math.abs(t.span.toM - toQcHall) < 2, `the End ${t.span.toM.toFixed(0)} m in`);
  assert.deepEqual(labels(t.after), ['Depot']);
  // The ride from Bayan on to the End stops at Quezon City Hall's box.
  const toEnd = haversine(BAYAN.point.coordinates, QC_HALL.point.coordinates);
  assert.ok(Math.abs(rideSpan(v, hotspots, 'Bayan', null).metres - toEnd) < 2);
  assert.ok(Math.abs(rideToEnd(v, hotspots, 'Bayan', 'to').metres - toEnd) < 2);
  // The whole ride runs to there, and is priced to there: past 4 km now, not on Philcoa's box.
  const { fromM, lineM } = t.span;
  const whole = wholeRideMetres(v, t.span);
  assert.ok(Math.abs(whole - (4480 - fromM - (lineM - toQcHall))) < 2);
  const atPhilcoa = 4480 - fromM - (lineM - haversine(ROAD[0], PHILCOA.point.coordinates));
  assert.deepEqual(fareFor(v, whole, t).regular, rideFare('jeepney', whole));
  assert.notEqual(rideFare('jeepney', whole), rideFare('jeepney', atPhilcoa));
});

test('a line that never passes its own tail box but passes another box of its place: the End on that box, the rows past it under it', async () => {
  const { haversine } = await import('../../src/shared/utils/geo.ts');
  const offRoad = box('Philcoa', 121.02, { informal: 'Philcoa' });
  const t = tripTimeline(jeep(HEAD, offRoad), [HEAD, offRoad, QC_HALL, DEPOT], [QC_HALL, DEPOT]);
  const toQcHall = haversine(ROAD[0], QC_HALL.point.coordinates);
  assert.ok(Math.abs(t.span.toM - toQcHall) < 2, `the End ${t.span.toM.toFixed(0)} m in`);
  assert.deepEqual(labels(t.after), ['Depot']);
});

test('a line that passes no box of its tail’s place: the End at its last point', () => {
  const offRoad = box('Philcoa', 121.02, { informal: 'Philcoa' });
  const t = tripTimeline(jeep(HEAD, offRoad), [HEAD, offRoad, BAYAN, DEPOT], [BAYAN, DEPOT]);
  assert.equal(t.span.toM, t.span.lineM);
  assert.deepEqual(t.after, []);
});

/**
 * The committed map, every line in full (check-map-data.mjs). Each line
 * keeps what its file brought with it, as the app's reader does (fetch-line.ts): the beside stops a
 * ride is cut at.
 */
const published = () => {
  const { file } = readPublished(
    fileURLToPath(new URL('../../public/data/index.v6.json', import.meta.url)),
  );
  for (const v of file.directions) if (v.shape) keepLinePass(v.shape, v);
  return file;
};
const timelineOf = (m, v) => {
  const linked = m.links
    .filter((l) => l.directionId === v.id)
    .map((l) => ({ hotspot: m.hotspots.find((s) => s.id === l.hotspotId), sequence: l.sequence }))
    .filter((l) => l.hotspot);
  return tripTimeline(v, m.hotspots, orderLinked(linked, v.shape.coordinates));
};

test('the committed map: Novaliches → Philcoa lists Quezon City Hall under its End, not the NHA terminal', () => {
  const m = published();
  const t = timelineOf(
    m,
    m.directions.find((d) => d.id === 'ab14dfb3-b3b4-4c44-b5eb-110323fc257a'), // Novaliches → Philcoa
  );
  assert.equal(t.to.label, 'Philcoa');
  assert.deepEqual(labels(t.after), ['Quezon City Hall']);
  assert.deepEqual(t.before, []);
  assert.ok(!labels(t.between).includes('Quezon City Hall'));
});

// Quezon City Hall, past Philcoa where each of these sets off or ends, by direction id so a renamed
// route keeps its case: each sets off by City Hall, before Philcoa Uncle Johns, the box its Start is on.
const CITY_HALL_PAST_ENDS = [
  [
    'c0d2d9f4-5501-4116-b61c-42b9571bcea4',
    'Bagong Silang Kanan 5 → Philcoa',
    [],
    ['Quezon City Hall'],
  ],
  ['ab14dfb3-b3b4-4c44-b5eb-110323fc257a', 'Novaliches → Philcoa', [], ['Quezon City Hall']],
  [
    'c7ac518c-cd8d-4d6b-a4a2-8133fb4698b6',
    'Philcoa → Bagong Silang Kanan 5',
    ['Quezon City Hall'],
    [],
  ],
  ['3852e02f-c457-4a3e-8dde-cf3451d76b9c', 'Philcoa → Novaliches', ['Quezon City Hall'], []],
];

test('the committed map: the directions that list a row past their ends', () => {
  const m = published();
  for (const [id, name, before, after] of CITY_HALL_PAST_ENDS) {
    const v = m.directions.find((x) => x.id === id);
    assert.ok(v, `${name} (${id}) is on the published map`);
    const t = timelineOf(m, v);
    assert.deepEqual([labels(t.before), labels(t.after)], [before, after], name);
  }
  // Every other direction, whatever a publish adds: a row past an end is one the direction links,
  // never its Start or End, and only a line that runs on past an end's box lists one.
  for (const v of m.directions.filter((x) => x.shape)) {
    const t = timelineOf(m, v);
    const apart = [...t.before, ...t.after];
    if (apart.length === 0) continue;
    const linked = new Set(m.links.filter((l) => l.directionId === v.id).map((l) => l.hotspotId));
    for (const row of apart) {
      assert.ok(linked.has(row.id), `${v.name}: ${row.label} past an end is linked`);
      assert.ok(![t.from?.id, t.to?.id].includes(row.id), `${v.name}: ${row.label} is not an end`);
    }
    if (t.before.length) assert.ok(t.span.fromM > 0, `${v.name}: runs on before its Start`);
    if (t.after.length) assert.ok(t.span.toM < t.span.lineM, `${v.name}: runs on past its End`);
  }
});

test('a train’s fare with a pick past its ends: priced by the stations, read off every row', async () => {
  const { pickedFareFor } = await import('../../src/features/routes/cards/trip-facts.ts');
  const { railFares } = await import('../../src/features/routes/model/rail-fares.ts');
  const station = (label) => ({ id: label, label, kind: 'hintuan' });
  const mrt = { id: 'mrt', route: { mode: 'mrt', routeCode: 'MRT-3' } };
  const timeline = {
    from: station('Quezon Avenue'),
    between: [station('Cubao')],
    to: station('Ayala'),
    before: [station('North Avenue')],
    after: [station('Magallanes')],
    span: { fromM: 0, toM: 0, lineM: 0 },
  };
  // A start before the Start, on to the End row.
  assert.deepEqual(
    pickedFareFor(mrt, undefined, timeline, 'North Avenue', null, 'to'),
    railFares('MRT-3', 'North Avenue', 'Ayala'),
  );
  // No start, a stop past the End picked: from the Start to it.
  assert.deepEqual(
    pickedFareFor(mrt, undefined, timeline, null, 'Magallanes', null),
    railFares('MRT-3', 'Quezon Avenue', 'Magallanes'),
  );
  assert.ok(railFares('MRT-3', 'Quezon Avenue', 'Magallanes'), 'a fare the table knows');
});
