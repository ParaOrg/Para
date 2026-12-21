// A direction's timeline (src/features/routes/model/timeline.ts, timelineFor): a row is a
// hintuan, named by its stop name. The boxes of one place passed one after
// another are its mini stops and make one row — the owner's model of
// 2026-09-28.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/timeline-test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { SAME_HINTUAN_M, labelGroups, placeBoxes } from '../../src/features/routes/model/places.ts';
import { placeSummary } from '../../src/features/studio/panels/place-summary.ts';
import {
  drawnFromTheEnd,
  timelineFor,
  orderLinked,
} from '../../src/features/routes/model/timeline.ts';
import { hintuansAlong } from '../../src/features/routes/model/stops-along.ts';
import { travelEndsOf } from '../../src/features/routes/model/beside-source.ts';
import { directionLine } from '../../src/features/routes/model/routes.ts';
import { rideCut, routeTimeline } from '../../src/features/routes/model/ride.ts';
import { rowBeyond, rowStops } from '../../src/features/routes/model/row-stops.ts';
import { sharingAnEnd } from '../../src/features/routes/model/departures.ts';
import { otherRoutesFrom } from '../../src/features/routes/model/other-routes.ts';
import { haversine, lineLength } from '../../src/shared/utils/geo.ts';
import { fileURLToPath } from 'node:url';
import { readPublished } from '../../scripts/checks/check-map-data.mjs';

/**
 * The committed map, every line in full: the index and its lines/ (check-map-data.mjs). Each line
 * keeps what its file brought with it, as the app's reader does (fetch-line.ts): the beside stops a
 * ride is cut at.
 */
const published = () => {
  const { file } = readPublished(
    fileURLToPath(new URL('../../public/data/index.v4.json', import.meta.url)),
  );
  for (const v of file.directions) if (v.shape) keepLinePass(v.shape, v);
  return file;
};

let n = 0;
const box = (name, informal = null, kind = 'hintuan') => ({
  id: `s${n++}`,
  kind,
  name,
  informal,
  aliases: [],
  point: { type: 'Point', coordinates: [0, 0] },
});
const labels = (along, head = null, tail = null) =>
  timelineFor(head, tail, false, along).between.map((r) => r.label);

test('both sides of the road, one after another: one row, the first box', () => {
  const a = box('Bestlink'),
    b = box('Bestlink'),
    c = box('Greenfields');
  const t = timelineFor(null, null, false, [a, b, c]);
  assert.deepEqual(
    t.between.map((r) => r.label),
    ['Bestlink', 'Greenfields'],
  );
  assert.equal(t.between[0].id, a.id);
});

test("a place's mini stops with names of their own are one row, by the stop name", () => {
  const along = [box('Metroplaza', 'Malaria'), box('Malaria'), box('Barracks')];
  assert.deepEqual(labels(along), ['Malaria', 'Barracks']);
});

test('the same place with something between stays twice: the jeep passes it twice', () => {
  assert.deepEqual(labels([box('Lagro'), box('Fatima'), box('Lagro')]), [
    'Lagro',
    'Fatima',
    'Lagro',
  ]);
});

test("the ends' places are not in the middle", () => {
  const end = box('SM City Fairview Jeepney Terminal', 'SM Fairview', 'terminal');
  const along = [
    box('Lagro'),
    box('Fairview Teraccess', 'SM Fairview'),
    box('SM Fairview Main', 'SM Fairview'),
  ];
  assert.deepEqual(labels(along, box('Tala'), end), ['Lagro']);
});

test('case does not make two names', () => {
  assert.deepEqual(labels([box('Amparo'), box('amparo')]), ['Amparo']);
});

test('what a place is made of: one hintuan, its boxes mini stops', () => {
  assert.equal(placeSummary([box('Bestlink'), box('Bestlink')]), 'hintuan · 2 mini stops');
  assert.equal(
    placeSummary([box('T', 'SM', 'terminal'), box('A', 'SM'), box('B', 'SM')]),
    'terminal + hintuan · 2 mini stops',
  );
  assert.equal(placeSummary([box('T', 'SM', 'terminal'), box('A', 'SM')]), 'terminal + hintuan');
});

test('the committed map: no direction lists the same hintuan twice in a row', () => {
  const m = published();
  for (const v of m.directions) {
    const rows = labels(
      hintuansAlong(directionLine(v), m.hotspots, v.route, travelEndsOf(v, m.hotspots)).map(
        (a) => a.hotspot,
      ),
    );
    rows.forEach((r, i) => assert.notEqual(r, rows[i - 1], `${v.name}: ${r} twice`));
  }
});

// The map's labels (labelGroups): one per hintuan, not one per box.
const at = (name, lng, lat, kind = 'hintuan') => ({
  ...box(name),
  kind,
  point: { type: 'Point', coordinates: [lng, lat] },
});

test('two boxes of one name across the road: one label, halfway between', () => {
  const g = labelGroups([at('Bestlink', 121.0, 14.7), at('Bestlink', 121.0001, 14.7)]);
  assert.equal(g.length, 1);
  assert.equal(g[0].ids.length, 2);
  assert.ok(Math.abs(g[0].point[0] - 121.00005) < 1e-9);
});

test('the same name far apart, or another kind: labels of their own', () => {
  assert.equal(labelGroups([at('Lagro', 121.0, 14.7), at('Lagro', 121.01, 14.7)]).length, 2);
  assert.equal(
    labelGroups([at('Tala', 121.0, 14.7), at('Tala', 121.0, 14.7, 'terminal')]).length,
    2,
  );
});

test('the committed map: every box named by exactly one label, same-name boxes a road apart sharing it', () => {
  // By the rule, not by a named stop: the owner edits the live map between
  // publishes, and a test naming Bestlink broke the day he deleted it.
  const m = published();
  const groups = labelGroups(m.hotspots);
  const labelled = groups.flatMap((g) => g.ids);
  assert.equal(labelled.length, m.hotspots.length);
  assert.equal(new Set(labelled).size, labelled.length);
  const groupOf = (id) => groups.findIndex((g) => g.ids.includes(id));
  for (const a of m.hotspots)
    for (const b of m.hotspots) {
      if (a.id >= b.id || a.kind !== 'hintuan' || b.kind !== 'hintuan') continue;
      if (a.name.trim().toLowerCase() !== b.name.trim().toLowerCase()) continue;
      if (haversine(a.point.coordinates, b.point.coordinates) <= SAME_HINTUAN_M)
        assert.equal(groupOf(a.id), groupOf(b.id), `${a.name}: one hintuan, two labels`);
    }
});

// The ride-to preview's cut (src/features/routes/model/ride.ts, rideCut).
const pt = (lng, lat = 0) => ({ type: 'Point', coordinates: [lng, lat] });
const ringAt = (lng, r = 0.0002) => ({
  type: 'Polygon',
  coordinates: [
    [
      [lng - r, -r],
      [lng + r, -r],
      [lng + r, r],
      [lng - r, r],
      [lng - r, -r],
    ],
  ],
});
const mini = (id, lng, name = 'Amparo') => ({
  id,
  kind: 'hintuan',
  name,
  informal: null,
  aliases: [],
  point: pt(lng),
  area: ringAt(lng),
});
const RIDE_HOTSPOTS = [
  { id: 'h', kind: 'terminal', name: 'Head', informal: null, aliases: [], point: pt(0) },
  { id: 't', kind: 'terminal', name: 'Tail', informal: null, aliases: [], point: pt(0.03) },
  mini('near', 0.015),
  mini('far', 0.02),
];
const LINE = [
  [0, 0],
  [0.01, 0],
  [0.02, 0],
  [0.03, 0],
];
const vr = (coordinates, reversed = false) => ({
  id: 'v1',
  reversed,
  route: { headHotspotId: 'h', tailHotspotId: 't' },
  shape: { type: 'LineString', coordinates },
});
const KM = 3339.6 / 3; // one 0.01° step at the equator, in metres

test('the ride ends at the last mini stop of the place along the line', () => {
  const r = rideCut(vr(LINE), RIDE_HOTSPOTS, 'near');
  assert.equal(r.endHotspotId, 'far');
  assert.ok(Math.abs(r.metres - 2 * KM) < 30, `${r.metres}`);
  assert.ok(Math.abs(r.at[0] - 0.02) < 0.0003);
  // The order the boxes are listed in does not decide which is last.
  const reversed = rideCut(vr(LINE), [...RIDE_HOTSPOTS].reverse(), 'near');
  assert.equal(reversed.endHotspotId, 'far');
  assert.equal(reversed.metres, r.metres);
});

test('each mini stop the line passes is a get-off dot, at the middle of its own stretch', () => {
  // With the far box gone, the near one is the last: the dot of every box counts.
  const alone = RIDE_HOTSPOTS.filter((s) => s.id !== 'far');
  const r = rideCut(vr(LINE), alone, 'near');
  assert.equal(r.endHotspotId, 'near');
  assert.ok(Math.abs(r.metres - 1.5 * KM) < 30, `${r.metres}`);
  assert.ok(Math.abs(r.at[0] - 0.015) < 0.0003, `${r.at[0]}`);
  // Asked for through its own row, the far box gives the same place's cut.
  assert.equal(rideCut(vr(LINE), RIDE_HOTSPOTS, 'far').endHotspotId, 'far');
});

test('another place between two boxes of one place: each of its rows rides to its own box', () => {
  // As Novaliches → Tala passes SM Fairview's terminal, Mindanao Avenue Station, then SM Fairview's
  // babaan: the card lists SM Fairview twice, and its first row must not ride past the station.
  const split = [...RIDE_HOTSPOTS, mini('station', 0.0175, 'Station')];
  const first = rideCut(vr(LINE), split, 'near');
  assert.equal(first.endHotspotId, 'near');
  assert.ok(Math.abs(first.metres - 1.5 * KM) < 30, `${first.metres}`);
  assert.equal(rideCut(vr(LINE), split, 'far').endHotspotId, 'far');
  assert.ok(rideCut(vr(LINE), split, 'station').metres < rideCut(vr(LINE), split, 'far').metres);
});

test('a line drawn from the far end is cut on the leaving side', () => {
  const r = rideCut(vr([...LINE].reverse()), RIDE_HOTSPOTS, 'near');
  assert.equal(r.endHotspotId, 'far');
  assert.ok(Math.abs(r.metres - 2 * KM) < 30, `${r.metres}`);
  assert.ok(Math.abs(r.at[0] - 0.02) < 0.0003);
});

test('a place the line never passes: null', () => {
  assert.equal(
    rideCut(vr(LINE), [...RIDE_HOTSPOTS.slice(0, 2), mini('off', 0.015, 'Elsewhere')], 'near'),
    null,
  );
});

// The public map's trip card picks a hintuan by its row (the owner's
// Timeline State=Selected, 2026-09-29). Its rows come from the published
// links, the cut from the line's geometry: every row must cut, each further
// along than the one before it, and short of the whole ride — so a pill
// never prices more than the Expected fare tile.
test('the committed map: every trip-card row cuts, forward, short of the whole', () => {
  const m = published();
  let rows = 0;
  for (const v of m.directions.filter((x) => x.shape?.coordinates?.length > 1)) {
    const along = m.links
      .filter((l) => l.directionId === v.id)
      .sort((a, b) => a.sequence - b.sequence)
      .map((l) => m.hotspots.find((s) => s.id === l.hotspotId))
      .filter(Boolean);
    const whole = lineLength(directionLine(v));
    let last = 0;
    for (const row of routeTimeline(v, m.hotspots, along).between) {
      const cut = rideCut(v, m.hotspots, row.id);
      assert.ok(cut, `${v.name}: ${row.label} does not cut`);
      assert.ok(
        cut.metres > last,
        `${v.name}: ${row.label} at ${Math.round(cut.metres)} m, not past ${Math.round(last)} m`,
      );
      assert.ok(cut.metres < whole, `${v.name}: ${row.label} past the whole ride`);
      last = cut.metres;
      rows++;
    }
  }
  assert.ok(rows > 0, 'no rows on the committed map');
});

// Where each row's dot sits on the map (src/features/routes/model/row-stops.ts, rowStops): the
// dots along every lit route, a jeepney's as a train's (the owner's ask of
// 2026-10-12), each where its pick would pop, so the pick replaces it in place.
test('a dot per row, where its pick would pop; a row whose box the line misses at its own point', () => {
  const aside = {
    ...mini('aside', 0.015, 'Aside'),
    point: { type: 'Point', coordinates: [0.015, 0.01] },
    area: {
      type: 'Polygon',
      coordinates: [
        [
          [0.0149, 0.0099],
          [0.0151, 0.0099],
          [0.0151, 0.0101],
          [0.0149, 0.0101],
          [0.0149, 0.0099],
        ],
      ],
    },
  };
  const hotspots = [...RIDE_HOTSPOTS, aside];
  const rows = [
    { id: 'near', label: 'Amparo', kind: 'hintuan' },
    { id: 'aside', label: 'Aside', kind: 'hintuan' },
  ];
  const stops = rowStops(vr(LINE), hotspots, rows);
  assert.deepEqual(
    stops.map((s) => [s.id, s.label]),
    [
      ['near', 'Amparo'],
      ['aside', 'Aside'],
    ],
  );
  assert.deepEqual(stops[0].at, rideCut(vr(LINE), hotspots, 'near').at);
  assert.deepEqual(stops[1].at, [0.015, 0.01]);
  // A row of no hotspot at all is left out, not thrown on.
  assert.deepEqual(
    rowStops(vr(LINE), hotspots, [{ id: 'gone', label: 'Gone', kind: 'hintuan' }]),
    [],
  );
});

test('a stop named past an end is the card’s row of its place, or none: a terminal there is no row', () => {
  const hall = { ...box('Quezon City Hall'), id: 'hall' };
  const hallFar = { ...box('Quezon City Hall'), id: 'hall-far' };
  const nha = { ...box('NHA Interchange', null, 'terminal'), id: 'nha' };
  const hotspots = [hall, hallFar, nha];
  const rows = { before: [], after: [{ id: 'hall', label: 'Quezon City Hall', kind: 'hintuan' }] };
  const stop = (boxIds) => ({ id: boxIds[0], boxIds, label: '', at: [0, 0], paled: false });
  assert.equal(rowBeyond(stop(['hall-far', 'hall']), rows, hotspots), 'hall', 'by its place');
  assert.equal(rowBeyond(stop(['nha']), rows, hotspots), null);
});

test('the committed map: every trip-card row has its dot, in order, where its pick pops', () => {
  const m = published();
  let rows = 0;
  for (const v of m.directions.filter((x) => x.shape?.coordinates?.length > 1)) {
    const along = m.links
      .filter((l) => l.directionId === v.id)
      .sort((a, b) => a.sequence - b.sequence)
      .map((l) => m.hotspots.find((s) => s.id === l.hotspotId))
      .filter(Boolean);
    const { between } = routeTimeline(v, m.hotspots, along);
    const stops = rowStops(v, m.hotspots, between);
    assert.deepEqual(
      stops.map((s) => s.id),
      between.map((r) => r.id),
      `${v.name}: a dot per row, in order`,
    );
    for (const s of stops) {
      assert.deepEqual(s.at, rideCut(v, m.hotspots, s.id)?.at, `${v.name}: ${s.label}, cut there`);
    }
    rows += stops.length;
  }
  assert.ok(rows > 0, 'no rows on the committed map');
});

// The routes a trip's ‹ lists when it was opened on its own (src/features/routes/model/departures.ts, sharingAnEnd).
/** A route's two directions, head to tail and back: sample data, shaped like the published map. */
const both = (id, head, tail) =>
  [false, true].map((reversed) => ({
    id: id + (reversed ? '-back' : ''),
    routeId: id,
    reversed,
    route: { headHotspotId: head, tailHotspotId: tail },
  }));
const idsOf = (vs) => vs.map((v) => v.id).sort();
const FAN = [
  ...both('talaNova', 'tala', 'nova'),
  ...both('talaSm', 'tala', 'sm'), // the same head
  ...both('bsNova', 'bs', 'nova'), // the same tail
  ...both('novaBs', 'nova', 'bs'), // starts where Tala – Novaliches ends: a change of jeep
  ...both('far', 'x', 'y'),
];

test('the fan: every route sharing its head or its tail, both ways round, its own included', () => {
  const want = idsOf([
    ...both('talaNova', 'tala', 'nova'),
    ...both('talaSm', 'tala', 'sm'),
    ...both('bsNova', 'bs', 'nova'),
  ]);
  assert.deepEqual(idsOf(sharingAnEnd(FAN, FAN[0])), want);
  assert.deepEqual(idsOf(sharingAnEnd(FAN, FAN[1])), want, 'the way back has the same fan');
});

test("the fan leads with the trip's own route: the card its ‹ lists it on wears the trip's colour", () => {
  // liveries.ts keys a card by its first row's route (the owner's ask, 2026-10-12).
  const bsNova = FAN.find((v) => v.routeId === 'bsNova');
  assert.deepEqual(
    sharingAnEnd(FAN, bsNova)
      .slice(0, 2)
      .map((v) => v.routeId),
    ['bsNova', 'bsNova'],
  );
});

test('a route sharing no end, or with none in an old file, fans out to itself', () => {
  assert.deepEqual(idsOf(sharingAnEnd(FAN, FAN.at(-1))), idsOf(both('far', 'x', 'y')));
  const old = [...both('a', undefined, undefined), ...both('b', undefined, undefined)];
  assert.deepEqual(idsOf(sharingAnEnd(old, old[0])), idsOf(both('a')));
});

// The one travel-order rule (the review's 6.5): the ends decide, not the drawing.
test('a line is drawn from the far end when it starts nearer where the ride goes; a tie reads as drawn forward', () => {
  const from = at('Tala', 0, 0, 'terminal');
  const to = at('Novaliches', 0.03, 0, 'terminal');
  assert.equal(drawnFromTheEnd([0.001, 0], from, to), false);
  assert.equal(drawnFromTheEnd([0.029, 0], from, to), true);
  assert.equal(drawnFromTheEnd([0.015, 0], from, to), false);
});

test("a place's boxes on its HintuanCard: terminals first, then hintuans, in drawing order; shared names numbered", () => {
  const at = (name, informal, kind, createdAt) => ({
    ...box(name, informal, kind),
    id: `${name}@${createdAt}`,
    createdAt,
  });
  const t = at('SM City Fairview Jeepney Terminal', 'SM Fairview', 'terminal', '2026-09-03');
  const a = at('Fairview Teraccess', 'SM Fairview', 'hintuan', '2026-09-01');
  const b = at('SM Fairview Main', 'SM Fairview', 'hintuan', '2026-09-02');
  const c = at('Fairview Teraccess', 'SM Fairview', 'hintuan', '2026-09-04');
  const other = at('Bestlink', 'Bestlink', 'hintuan', '2026-09-01');
  assert.deepEqual(
    placeBoxes(b, [c, other, b, t, a]).map((r) => r.label),
    [
      'SM City Fairview Jeepney Terminal',
      'Fairview Teraccess 1',
      'SM Fairview Main',
      'Fairview Teraccess 2',
    ],
  );
  // A place of one box: its name alone.
  assert.deepEqual(
    placeBoxes(other, [other, a]).map((r) => r.label),
    ['Bestlink'],
  );
});

// "Other routes" under a trip (src/features/routes/model/other-routes.ts, otherRoutesFrom).
/** As `both`, drawn: a line of two points each way. */
const drawn = (id, head, tail) =>
  both(id, head, tail).map((v) => ({
    ...v,
    shape: {
      coordinates: [
        [0, 0],
        [1, 1],
      ],
    },
  }));
const OUT = [
  ...drawn('talaNova', 'tala', 'nova'),
  ...drawn('talaSm', 'tala', 'sm'), // out of Tala too
  ...drawn('talaNova2', 'tala', 'nova'), // the same trip, another route
  ...drawn('smTala', 'sm', 'tala'), // its way back starts at Tala
  ...both('talaX', 'tala', 'x'), // out of Tala, but not drawn
  ...drawn('novaBs', 'nova', 'bs'), // starts where the trip ends
];

test('other routes: one direction of each other drawn route leaving where the trip starts', () => {
  assert.deepEqual(idsOf(otherRoutesFrom(OUT, OUT[0], [])), ['smTala-back', 'talaNova2', 'talaSm']);
  assert.deepEqual(
    idsOf(otherRoutesFrom(OUT, OUT[1], [])),
    ['novaBs', 'talaNova2-back'],
    'the way back starts at Novaliches',
  );
});

test('other routes: none where none leave, or the file carries no ends', () => {
  const far = [...OUT, ...drawn('far', 'x', 'y')];
  assert.deepEqual(idsOf(otherRoutesFrom(far, far.at(-2), [])), []);
  const old = [...drawn('a', undefined, undefined), ...drawn('b', undefined, undefined)];
  assert.deepEqual(idsOf(otherRoutesFrom(old, old[0], [])), []);
});

// Novaliches is one place of several boxes, each written "Novaliches" on the ground (placeKey).
const NOVALICHES = [
  { id: 'jordan', name: 'Novaliches Jordan Plains', informal: 'Novaliches' },
  { id: 'bayan', name: 'Bayan 7/11', informal: 'Novaliches' },
  { id: 'palengke', name: 'Novaliches Palengke', informal: 'Novaliches' },
  { id: 'smNova', name: 'SM City Novaliches', informal: null }, // another place
];
/** As `drawn`, with its way back still a slot. */
const drawnOut = (id, head, tail) =>
  drawn(id, head, tail).map((v) => (v.reversed ? { ...v, shape: null } : v));
const AT_NOVA = [
  ...drawn('novaPhilcoa', 'jordan', 'philcoa'), // the trip
  ...drawn('novaBlum', 'jordan', 'blum'), // out of the same box
  ...drawn('bskNova', 'bsk', 'bayan'), // drawn into another box of the place
  ...drawn('talaNova', 'tala', 'palengke'), // into a third
  ...drawnOut('xNova', 'x', 'palengke'), // its way out of Novaliches still a slot
  ...drawn('within', 'jordan', 'bayan'), // both ends in Novaliches
  ...drawn('cubaoFairview', 'cubao', 'fairview'), // passes Novaliches, ends elsewhere
  ...drawn('smNovaCubao', 'smNova', 'cubao'), // another place of a like name
];
const atNova = (id) => AT_NOVA.find((v) => v.id === id);

test('other routes: every other route with an end at any box of the place, leaving it, once', () => {
  assert.deepEqual(
    otherRoutesFrom(AT_NOVA, atNova('novaPhilcoa'), NOVALICHES).map((v) => v.id),
    ['novaBlum', 'bskNova-back', 'talaNova-back', 'within'],
  );
  assert.deepEqual(
    otherRoutesFrom(AT_NOVA, atNova('novaPhilcoa-back'), NOVALICHES).map((v) => v.id),
    [],
    'the way back leaves Philcoa: none there',
  );
  assert.deepEqual(
    idsOf(otherRoutesFrom(AT_NOVA, atNova('bskNova-back'), NOVALICHES)),
    ['novaBlum', 'novaPhilcoa', 'talaNova-back', 'within'],
    'from another box of the place, the same rows, its own route left out',
  );
});

test('other routes: Novaliches → Philcoa lists every route out of Novaliches', () => {
  const { file } = readPublished(
    fileURLToPath(new URL('../../public/data/index.v6.json', import.meta.url)),
  );
  const trip = file.directions.find((v) => v.name === 'Novaliches → Philcoa');
  assert.ok(trip, 'Novaliches → Philcoa is published');
  const names = otherRoutesFrom(file.directions, trip, file.hotspots).map((v) => v.name);
  for (const name of ['Novaliches → Blumentritt', 'Novaliches → Bagong Silang Kanan 5'])
    assert.ok(names.includes(name), `${name} in ${names.join(', ')}`);
});

// Review of 2026-10-03, finding 17: two hintuans met on one segment tied on
// its index and kept the order the hotspots were read in.
test('two hintuans on one segment are listed in the order the line reaches them', () => {
  const m = 1 / 111_000;
  const box = (id, x0) => ({
    id,
    kind: 'hintuan',
    name: id,
    informal: null,
    aliases: [],
    line: null,
    area: {
      type: 'Polygon',
      coordinates: [
        [
          [121 + x0 * m, 14.7 - 3 * m],
          [121 + (x0 + 4) * m, 14.7 - 3 * m],
          [121 + (x0 + 4) * m, 14.7 - 1 * m],
          [121 + x0 * m, 14.7 - 1 * m],
          [121 + x0 * m, 14.7 - 3 * m],
        ],
      ],
    },
    point: { type: 'Point', coordinates: [121 + (x0 + 2) * m, 14.7 - 2 * m] },
  });
  // One 30 m segment, eastward; the far box read first.
  const line = [
    [121, 14.7],
    [121 + 30 * m, 14.7],
  ];
  const along = hintuansAlong(
    line,
    [box('far', 20), box('near', 5)],
    { mode: 'jeepney', routeCode: null },
    undefined,
  );
  assert.deepEqual(
    along.map((a) => a.hotspot.id),
    ['near', 'far'],
  );
  assert.deepEqual(
    along.map((a) => a.index),
    [0, 0],
  );
});

test("the card's timeline, read from the links, puts two on one segment in the order the line reaches them", () => {
  const m = 1 / 111_000;
  const at = (id, x) => ({
    id,
    point: { type: 'Point', coordinates: [121 + x * m, 14.7 - 2 * m] },
  });
  const line = [
    [121, 14.7],
    [121 + 30 * m, 14.7],
    [121 + 60 * m, 14.7],
  ];
  const [first, far, near, later] = [
    at('first', -1),
    at('far', 22),
    at('near', 7),
    at('later', 45),
  ];
  // Stored by sequence; the two on segment 0 in the order they were read.
  const linked = [
    { hotspot: later, sequence: 1 },
    { hotspot: far, sequence: 0 },
    { hotspot: near, sequence: 0 },
  ];
  assert.deepEqual(
    orderLinked(linked, line).map((s) => s.id),
    ['near', 'far', 'later'],
  );
  // Without a line, as the links were read, by sequence alone.
  assert.deepEqual(
    orderLinked(linked, []).map((s) => s.id),
    ['far', 'near', 'later'],
  );
  assert.deepEqual(
    orderLinked([{ hotspot: first, sequence: 0 }], line).map((s) => s.id),
    ['first'],
  );
});

// The cheap-phone plan, step 16 (b), 2026-10-04: travelLine's line turned
// round is made once per line array and kept (ride.ts, reversedOf).
import { travelLine } from '../../src/features/routes/model/ride.ts';
import { setBeside } from '../../src/features/routes/model/beside-slot.ts';
import { besideReader } from '../../src/features/routes/model/beside-source.ts';
import { keepLinePass } from '../../src/features/routes/model/published-pass.ts';

// The line files' reader of beside stops (ADR 0013), as the public page has it once a trip's
// timeline is fetched: a ride to a row the line stops at beside its box is cut where its file says.
before(() => setBeside(besideReader(null)));
after(() => setBeside(null));

test('step 16 (b): a line drawn from the far end, turned round once and kept; the same as before; a new line, turned anew', () => {
  const file = published();
  const turned = file.directions
    .filter((v) => v.shape)
    .flatMap((v) => [v, { ...v, reversed: !v.reversed }])
    .filter((v) => travelLine(v, file.hotspots) !== v.shape.coordinates);
  assert.ok(turned.length >= 10, `${turned.length} directions turned round`);
  for (const v of turned) {
    const line = travelLine(v, file.hotspots);
    // As before step 16: [...line].reverse(), the same points in the other order.
    assert.deepStrictEqual(line, [...v.shape.coordinates].reverse());
    assert.equal(travelLine(v, file.hotspots), line, 'asked again: the very same array');
    assert.equal(
      travelLine({ ...v }, file.hotspots),
      line,
      'another object with the same line: the same line turned',
    );
    // A new line (a full line read, a save) is a new array: turned anew, never the old copy.
    const fresh = {
      ...v,
      shape: { ...v.shape, coordinates: v.shape.coordinates.map(([x, y]) => [x + 0.001, y]) },
    };
    const freshLine = travelLine(fresh, file.hotspots);
    assert.notEqual(freshLine, line);
    assert.deepStrictEqual(freshLine, [...fresh.shape.coordinates].reverse());
  }
  // A line in travel order already is the direction's own array, as before.
  const forward = file.directions.find(
    (v) => v.shape && travelLine(v, file.hotspots) === v.shape.coordinates,
  );
  assert.ok(forward, 'a direction drawn forward');
});

// The public map works a trip card's timeline out once per trip and hotspots
// (PublicMapApp's useMemo on the trip, the hotspots and their hotspotsAlong; the
// cheap-phone plan, step 15, 2026-10-05), not at each render of the page:
// so it may read nothing but what it is given, and change none of it.
test("the committed map: a trip card's timeline is the same for the same trip and hotspots, and touches neither", () => {
  const m = published();
  let trips = 0;
  for (const v of m.directions.filter((x) => x.shape?.coordinates?.length > 1)) {
    // As useSavedHotspots' hotspotsAlong hands them: the links in order, two on one segment as the line reaches them.
    const along = orderLinked(
      m.links
        .filter((l) => l.directionId === v.id)
        .map((l) => ({
          hotspot: m.hotspots.find((s) => s.id === l.hotspotId),
          sequence: l.sequence,
        }))
        .filter((l) => !!l.hotspot),
      directionLine(v),
    );
    const was = structuredClone({ v, stops: m.hotspots, along });
    const first = routeTimeline(v, m.hotspots, along);
    assert.deepEqual(routeTimeline(v, m.hotspots, along), first);
    assert.deepEqual({ v, stops: m.hotspots, along }, was);
    trips++;
  }
  assert.ok(trips > 0, 'no trips on the committed map');
});
