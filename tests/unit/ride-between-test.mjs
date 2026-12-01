// A ride between two picks (src/features/routes/model/ride.ts: rideSpan;
// ride-rows.ts: rowsOutsideRide): the owner's TimelineRouteDetail of 2026-10-15 (Figma
// 4137:9886). A start and an end picked on a trip price and draw the ride
// between them; an end picked before the start stays the end, and the ride
// runs back along the trip's own line (the owner, 2026-10-16: "reverse the
// arrow, dont' switch please"); the rows outside the ride fold.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/ride-between-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { rideSpan, rideToEnd, routeTimeline } from '../../src/features/routes/model/ride.ts';
import {
  rideRows,
  rowsOutsideRide,
  rowsOutsideStartAlone,
} from '../../src/features/routes/model/ride-rows.ts';
import { railFares } from '../../src/features/routes/model/rail-fares.ts';
import { rideFare } from '../../src/features/routes/model/fares.ts';
import { orderLinked } from '../../src/features/routes/model/timeline.ts';
import { tripTimeline, wholeRideMetres } from '../../src/features/routes/model/trip-timeline.ts';
import { lineLength } from '../../src/shared/utils/geo.ts';
import { readPublished } from '../../scripts/checks/check-map-data.mjs';

const pt = (lng, lat = 0) => ({ type: 'Point', coordinates: [lng, lat] });
const ringAt = (lng, lat = 0, r = 0.0002) => ({
  type: 'Polygon',
  coordinates: [
    [
      [lng - r, lat - r],
      [lng + r, lat - r],
      [lng + r, lat + r],
      [lng - r, lat + r],
      [lng - r, lat - r],
    ],
  ],
});
/** A hintuan box of the place people call `informal`, at [lng, lat]: sample data. */
const box = (id, lng, informal, lat = 0) => ({
  id,
  kind: 'hintuan',
  name: informal,
  informal,
  aliases: [],
  point: pt(lng, lat),
  area: ringAt(lng, lat),
  createdAt: `2026-10-15T00:00:00Z`,
});
const HOTSPOTS = [
  { id: 'h', kind: 'terminal', name: 'Head', informal: null, aliases: [], point: pt(0) },
  { id: 't', kind: 'terminal', name: 'Tail', informal: null, aliases: [], point: pt(0.05) },
  box('a', 0.01, 'Amparo'),
  box('b', 0.02, 'Bestlink'),
  box('c', 0.03, 'Camarin'),
  box('d', 0.04, 'Deparo'),
];
const LINE = [
  [0, 0],
  [0.01, 0],
  [0.02, 0],
  [0.03, 0],
  [0.04, 0],
  [0.05, 0],
];
/** A direction along `coordinates`, from the head to the tail, or back when `reversed`. */
const direction = (id, coordinates, reversed = false) => ({
  id,
  reversed,
  route: { headHotspotId: 'h', tailHotspotId: 't', routeCode: null },
  shape: { type: 'LineString', coordinates },
});
const there = direction('there', LINE);
const KM = 3339.6 / 3; // one 0.01° step at the equator, in metres
const near = (a, b, tolerance = 30) => Math.abs(a - b) < tolerance;

test('a ride between two picks runs from the start’s dot to the end’s, the rest of the line on either side', () => {
  const span = rideSpan(there, HOTSPOTS, 'a', 'c');
  assert.ok(near(span.metres, 2 * KM), `${span.metres}`);
  assert.ok(near(lineLength(span.ridden), span.metres, 1));
  assert.deepEqual(span.ridden[0], span.from);
  assert.deepEqual(span.ridden.at(-1), span.at);
  assert.deepEqual(span.before.at(-1), span.from, 'the pale before the start meets it');
  assert.deepEqual(span.rest[0], span.at, 'and the pale after the end');
  assert.equal(span.isBackwards, false);
  const whole = lineLength(LINE);
  const parts = lineLength(span.before) + span.metres + lineLength(span.rest);
  assert.ok(near(parts, whole, 1), `${parts} of ${whole}`);
});

test('no start picked: the ride leaves where the direction does, as a picked end always has', () => {
  const span = rideSpan(there, HOTSPOTS, null, 'b');
  assert.deepEqual(span.before, []);
  assert.deepEqual(span.from, LINE[0]);
  assert.ok(near(span.metres, 2 * KM), `${span.metres}`);
});

test('no end picked: the ride runs on from the start to where the direction goes (Variant3)', () => {
  const span = rideSpan(there, HOTSPOTS, 'c', null);
  assert.deepEqual(span.at, LINE.at(-1));
  assert.ok(near(span.metres, 2 * KM), `${span.metres}`);
  assert.deepEqual(span.rest, [], 'nothing after the end to pale');
});

test('nothing picked, or a pick the line misses: no ride on this line', () => {
  assert.equal(rideSpan(there, HOTSPOTS, null, null), null);
  const off = box('off', 0.025, 'Elsewhere', 0.01);
  assert.equal(rideSpan(there, [...HOTSPOTS, off], 'a', 'off'), null);
  assert.equal(rideSpan(there, [...HOTSPOTS, off], 'off', 'a'), null);
});

test('an end before the start: the ride runs back along the line from the start’s dot to the end’s, the S and E where they were picked', () => {
  const span = rideSpan(there, HOTSPOTS, 'c', 'a');
  assert.ok(span, 'ridden back on this line (the owner, 2026-10-16)');
  assert.equal(span.isBackwards, true);
  assert.ok(near(span.metres, 2 * KM), `${span.metres}`);
  assert.ok(near(lineLength(span.ridden), span.metres, 1));
  const forward = rideSpan(there, HOTSPOTS, 'a', 'c');
  assert.deepEqual(span.from, forward.at, 'from Camarin’s dot');
  assert.deepEqual(span.at, forward.from, 'to Amparo’s');
  assert.deepEqual(span.ridden[0], span.from);
  assert.deepEqual(span.ridden.at(-1), span.at);
  assert.deepEqual(span.ridden, [...forward.ridden].reverse(), 'the same stretch, turned round');
  assert.deepEqual(span.before, forward.before, 'the pale up to the ride: before Amparo');
  assert.deepEqual(span.rest, forward.rest, 'and on from it: after Camarin');
});

test('an end row picked with the start kept: on to where the trip goes, or back to where it leaves', () => {
  // The owner, 2026-10-16: "keep the start".
  const on = rideToEnd(there, HOTSPOTS, 'b', 'to');
  assert.equal(on.isBackwards, false);
  assert.deepEqual(on.at, LINE.at(-1));
  assert.deepEqual(on.rest, [], 'nothing after the destination to pale');
  assert.deepEqual(on, rideSpan(there, HOTSPOTS, 'b', null), 'as a start with no end ran');
  const back = rideToEnd(there, HOTSPOTS, 'b', 'from');
  assert.equal(back.isBackwards, true);
  assert.deepEqual(back.at, LINE[0]);
  assert.deepEqual(back.ridden.at(-1), LINE[0], 'ridden back to the origin');
  assert.deepEqual(back.before, [], 'nothing before the origin to pale');
  assert.ok(near(back.metres, 2 * KM), `${back.metres}`);
  const off = box('off', 0.025, 'Elsewhere', 0.01);
  assert.equal(rideToEnd(there, [...HOTSPOTS, off], 'off', 'to'), null, 'a start the line misses');
});

test('the rows outside the ride: before the start and after the end, whichever way round they were picked', () => {
  const rows = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  const outside = (start, end) => [...rowsOutsideRide(rows, start, end)].sort();
  assert.deepEqual(outside(null, null), []);
  assert.deepEqual(outside(null, 'b'), ['c', 'd']);
  assert.deepEqual(outside('b', null), [], 'a start alone is no ride yet (the owner, 2026-10-16)');
  assert.deepEqual(outside('b', 'c'), ['a', 'd']);
  assert.deepEqual(outside('c', 'a'), ['d'], 'either way round, the stretch between the two');
  assert.deepEqual(outside('gone', 'c'), [], 'a pick no row of these holds');
  // An end row picked with the start kept: the destination, the row count; the origin, -1.
  assert.deepEqual([...rowsOutsideRide(rows, 'b', null, 'to')].sort(), ['a']);
  assert.deepEqual([...rowsOutsideRide(rows, 'b', null, 'from')].sort(), ['c', 'd']);
  assert.deepEqual(rideRows(rows, 'b', null, 'to'), { first: 1, last: 4 });
  assert.deepEqual(rideRows(rows, 'b', null, 'from'), { first: -1, last: 1 });
  assert.equal(rideRows(rows, null, null, 'to'), null, 'no start: the whole ride');
});

/** The committed map, every line in full: the index and its lines/ (check-map-data.mjs). */
const published = () =>
  readPublished(fileURLToPath(new URL('../../public/data/index.v6.json', import.meta.url))).file;

test('a start alone: every row but the start’s is outside, the whole trip on the pale', () => {
  const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  assert.deepEqual([...rowsOutsideStartAlone(rows, 'b')].sort(), ['a', 'c', 'd']);
  assert.deepEqual([...rowsOutsideStartAlone(rows, 'a')].sort(), ['b', 'c', 'd']);
  assert.equal(
    rowsOutsideRide(rows, 'b', null).size,
    0,
    'the card folds nothing until an end is picked',
  );
});

test('the owner’s example on the committed map: MRT-3 Southbound, Shaw Boulevard to Ayala; Quezon Avenue comes before Shaw Boulevard', () => {
  const m = published();
  const mrt = m.directions.filter((v) => v.route?.routeCode === 'MRT-3');
  const south = mrt.find((v) => !v.reversed);
  assert.ok(south, 'MRT-3 runs Southbound');
  const along = (v) =>
    m.links
      .filter((l) => l.directionId === v.id)
      .sort((a, b) => a.sequence - b.sequence)
      .map((l) => m.hotspots.find((s) => s.id === l.hotspotId))
      .filter(Boolean);
  const rows = routeTimeline(south, m.hotspots, along(south)).between;
  const row = (label) => rows.find((r) => r.label === label);
  const [quezon, shaw, ayala] = [row('Quezon Avenue'), row('Shaw Boulevard'), row('Ayala')];
  assert.ok(quezon && shaw && ayala, rows.map((r) => r.label).join(', '));

  // Variant4: start at Shaw Boulevard, Ayala tapped.
  const span = rideSpan(south, m.hotspots, shaw.id, ayala.id);
  assert.ok(span, 'Shaw Boulevard → Ayala rides Southbound');
  assert.ok(span.metres > 3000 && span.metres < 8000, `${Math.round(span.metres)} m`);
  assert.deepEqual(
    railFares('MRT-3', shaw.label, ayala.label),
    railFares('MRT-3', 'Shaw Boulevard', 'Ayala'),
  );

  // Variant5: start at Shaw Boulevard, Quezon Avenue tapped above it: the
  // end, the ride Shaw Boulevard → Quezon Avenue run back along this line
  // (the owner, 2026-10-16: "reverse the arrow, dont' switch please").
  const back = rideSpan(south, m.hotspots, shaw.id, quezon.id);
  assert.ok(back, 'Shaw Boulevard → Quezon Avenue on the Southbound line');
  assert.equal(back.isBackwards, true);
  assert.ok(back.metres > 3000 && back.metres < 12000, `${Math.round(back.metres)} m`);
  assert.ok(railFares('MRT-3', 'Shaw Boulevard', 'Quezon Avenue'), 'priced by the station pair');
});

// A line that starts before its head's box and runs on past its tail's:
// the Start at Head's box, 0.01, and the End at Tail's, 0.04; Pasong before it, Quarry after.
const BOXED = [
  { ...box('h2', 0.01, 'Head'), kind: 'terminal' },
  box('t2', 0.04, 'Tail'),
  box('b', 0.02, 'Bestlink'),
  box('c', 0.03, 'Camarin'),
  box('p', 0.005, 'Pasong'),
  box('q', 0.045, 'Quarry'),
];
const boxed = {
  ...there,
  id: 'boxed',
  route: { ...there.route, mode: 'jeepney', headHotspotId: 'h2', tailHotspotId: 't2' },
};

test('no start picked: the ride leaves from the Start’s box, not where the line starts', () => {
  const span = rideSpan(boxed, BOXED, null, 'c');
  assert.ok(near(span.metres, 2 * KM), `${span.metres}`);
  assert.ok(near(lineLength(span.before), KM), 'the line before the Start on the pale');
});

test('no end picked, or the End row: the ride stops at the End’s box, not where the line ends', () => {
  const span = rideSpan(boxed, BOXED, 'b', null);
  assert.ok(near(span.metres, 2 * KM), `${span.metres}`);
  assert.ok(near(lineLength(span.rest), KM), 'the line after the End on the pale');
  assert.deepEqual(rideToEnd(boxed, BOXED, 'b', 'to'), span);
  const back = rideToEnd(boxed, BOXED, 'b', 'from');
  assert.equal(back.isBackwards, true);
  assert.ok(near(back.metres, KM), `back to the Start’s box: ${back.metres}`);
});

test('a stop past the End, or before the Start: the ride runs on to it, or from it', () => {
  assert.ok(near(rideSpan(boxed, BOXED, null, 'q').metres, 3.5 * KM), 'from the Start to Quarry');
  assert.ok(near(rideSpan(boxed, BOXED, 'p', 'c').metres, 2.5 * KM), 'from Pasong to Camarin');
  assert.ok(near(rideToEnd(boxed, BOXED, 'p', 'to').metres, 3.5 * KM), 'from Pasong to the End');
  // Pasong tapped first, with no start: the end, ridden back from the Start's box, as any end above it.
  const back = rideSpan(boxed, BOXED, null, 'p');
  assert.equal(back.isBackwards, true);
  assert.ok(near(back.metres, 0.5 * KM), `${back.metres}`);
});

test('the whole ride, nothing picked: from the Start’s box to the End’s', () => {
  const timeline = tripTimeline(boxed, BOXED, []);
  assert.ok(near(timeline.span.fromM, KM) && near(timeline.span.toM, 4 * KM));
  assert.ok(near(wholeRideMetres(boxed, timeline.span), 3 * KM));
  // The index's own figure, measured on the full line, is cut by what the trip's line runs past.
  assert.ok(near(wholeRideMetres({ ...boxed, metres: 5 * KM + 10 }, timeline.span), 3 * KM + 10));
});

test('the committed map: the whole rides and fares that run between their own boxes', () => {
  const m = published();
  const whole = (name) => {
    const v = m.directions.find((d) => d.name === name);
    const along = orderLinked(
      m.links
        .filter((l) => l.directionId === v.id)
        .map((l) => ({
          hotspot: m.hotspots.find((s) => s.id === l.hotspotId),
          sequence: l.sequence,
        }))
        .filter((l) => l.hotspot),
      v.shape.coordinates,
    );
    const metres = wholeRideMetres(v, tripTimeline(v, m.hotspots, along).span);
    return [Math.round(metres / 100) / 10, rideFare(v.route.mode, metres, '2026-11-30')];
  };
  // Each ran its whole line before (docs/adr/0012).
  assert.deepEqual(whole('Novaliches → Philcoa'), [13, '₱30–32'], 'was 15.0 km, ₱36–38');
  assert.deepEqual(whole('Bagong Silang Kanan 5 → Novaliches'), [8.3, '₱22–24'], 'was ₱24–26');
  // A line that never passes its own box, but passes another box of its place: cut there too.
  assert.deepEqual(whole('Bagong Silang Kanan 5 → Philcoa'), [21.4, '₱48–50'], 'was ₱54–56');
  assert.deepEqual(whole('Philcoa → Bagong Silang Kanan 5'), [20.8, '₱46–48'], 'was ₱50–52');
  assert.deepEqual(whole('Novaliches → Bagong Silang Kanan 5'), [9, '₱22–24'], 'was ₱24–26');
});

test('an End that would come before the Start: both at the line’s own ends, and so is the ride', () => {
  // Out east past the tail's box and back west past the head's: the line starts nearer the head's.
  const out = [
    [0, 0],
    [0.01, 0],
    [0.02, 0],
    [0.03, 0],
  ];
  const back = [
    [0.03, 0.001],
    [0.02, 0.001],
    [0.01, 0.001],
    [0.005, 0.001],
  ];
  const head = { ...box('hb', 0.005, 'Head', 0.001), kind: 'terminal' };
  const tail = box('tb', 0.02, 'Tail');
  const mid = box('m', 0.01, 'Middle');
  const v = {
    ...there,
    id: 'crossed',
    shape: { type: 'LineString', coordinates: [...out, ...back] },
    route: { ...there.route, mode: 'jeepney', headHotspotId: 'hb', tailHotspotId: 'tb' },
  };
  const spots = [head, tail, mid];
  const timeline = tripTimeline(v, spots, [mid]);
  assert.equal(timeline.span.fromM, 0, 'the Start at the line’s first point');
  assert.equal(timeline.span.toM, timeline.span.lineM, 'the End at its last');
  const span = rideSpan(v, spots, null, 'm');
  assert.deepEqual(span.before, [], 'a ride with no start leaves where the line does');
  assert.deepEqual(span.from, out[0]);
  assert.ok(rideToEnd(v, spots, 'm', 'to').rest.length === 0, 'and the End row is the line’s end');
});
