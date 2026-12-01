// MRT-7's stations as hintuans (scripts/import/mrt7-stations.mjs): each box is the rail import's
// shape, a rectangle over the station laid along its track and at least 20 m wide, cut to reach
// at most MAX_CENTRED_M (less a metre) as the studio measures it, so a Snap tap centres on it; and
// each row is named as the rail import named LRT-1's, LRT-2's and MRT-3's stations, with no line.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/mrt7-stations-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mrt7Sql } from '../../scripts/import/mrt7-stations-sql.mjs';
import {
  STATIONS,
  boxFor,
  clashesOf,
  stationId,
  stationRow,
  withPlace,
} from '../../scripts/import/mrt7-stations.mjs';
import {
  MAX_ACROSS_M,
  MIN_WIDTH_M,
  boxSides,
  reachM,
  stationBox,
} from '../../scripts/import/station-box.mjs';
import { MAX_CENTRED_M } from '../../src/features/studio/drawing/tap-point.ts';
import { M_PER_DEG } from '../../src/shared/utils/geo.ts';

// Near Manila, a metre east and a metre north in degrees.
const LAT = 14.7;
const EAST = 1 / (Math.cos((LAT * Math.PI) / 180) * M_PER_DEG);
const NORTH = 1 / M_PER_DEG;
/** A point `x` metres east and `y` north of (121, LAT). */
const at = (x, y) => [121 + x * EAST, LAT + y * NORTH];
/** A station's outline: a rectangle `w` by `h` metres, centred `cx`, `cy` metres off. */
const outline = (w, h, cx = 0, cy = 0) => [
  at(cx - w / 2, cy - h / 2),
  at(cx + w / 2, cy - h / 2),
  at(cx + w / 2, cy + h / 2),
  at(cx - w / 2, cy + h / 2),
];
const EAST_TRACK = [[at(-500, 0), at(500, 0)]];
const DIAGONAL_TRACK = [[at(-500, -500), at(500, 500)]];

/** A box's sides in metres, from its corners. */
const sidesOf = (ring) => {
  const metres = ([a, b], [c, d]) => Math.hypot((c - a) / EAST, (d - b) / NORTH);
  return [metres(ring[0], ring[1]), metres(ring[1], ring[2])];
};

test('a box reaches no more than the studio centres a tap in', () => {
  assert.equal(MAX_ACROSS_M, MAX_CENTRED_M - 1);
  for (const track of [EAST_TRACK, DIAGONAL_TRACK]) {
    const box = stationBox(outline(150, 110), track);
    assert.ok(reachM(box.ring) <= MAX_CENTRED_M, `reaches ${reachM(box.ring)} m`);
  }
});

test('a station longer than the limit is cut along its track first, keeping its width', () => {
  const box = stationBox(outline(150, 34), EAST_TRACK);
  const [along, across] = sidesOf(box.ring);
  assert.ok(Math.abs(across - 34) < 0.2, `across ${across}`);
  assert.ok(Math.abs(along - MAX_ACROSS_M) < 0.2, `along ${along}`);
});

test('a station wider than the limit becomes the largest square that fits', () => {
  // A concourse spanning the road, on a track at 45°: a square of 59 / √2 m reaches 59 m.
  const { along, across } = boxSides(150, 110, Math.PI / 4);
  assert.ok(Math.abs(along - across) < 1e-9);
  assert.ok(Math.abs(along - MAX_ACROSS_M / Math.SQRT2) < 1e-9);
});

test('a platform narrower than 20 m is widened to 20, as the rail import did', () => {
  const box = stationBox(outline(40, 8), EAST_TRACK);
  const [along, across] = sidesOf(box.ring);
  assert.ok(Math.abs(across - MIN_WIDTH_M) < 0.2, `across ${across}`);
  assert.ok(Math.abs(along - 40) < 0.2, `along ${along}`);
});

test('the box is laid along the track, not along the outline', () => {
  // The same square station on a track running north-east: the box's sides follow the track.
  const box = stationBox(outline(30, 30), DIAGONAL_TRACK);
  const [[x0, y0], [x1, y1]] = box.ring;
  const bearing = (Math.atan2((y1 - y0) / NORTH, (x1 - x0) / EAST) * 180) / Math.PI;
  assert.ok(Math.abs(Math.abs(bearing) - 45) < 1 || Math.abs(Math.abs(bearing) - 135) < 1);
});

test('the box sits over the station, whichever side of the track it stands', () => {
  const box = stationBox(outline(40, 30, 0, 25), EAST_TRACK);
  const middle = [
    box.ring.reduce((s, p) => s + p[0], 0) / 4,
    box.ring.reduce((s, p) => s + p[1], 0) / 4,
  ];
  assert.ok(Math.abs((middle[1] - LAT) / NORTH - 25) < 0.2);
  assert.ok(Math.abs((middle[0] - 121) / EAST) < 0.2);
});

test('a platform in a wide road reaches to the road on each side, past the limit if it must', () => {
  // University Avenue: a 23 m platform, the roads 30 m north and 45 m south of the track.
  const roads = [
    [at(-300, 30), at(300, 30)],
    [at(300, -45), at(-300, -45)],
    [at(-300, -90), at(300, -90)], // a street beyond: not the nearest on its side
  ];
  const box = stationBox(outline(220, 23), EAST_TRACK, roads);
  assert.equal(box.toRoads, true);
  const [along, across] = sidesOf(box.ring);
  assert.ok(Math.abs(along - MIN_WIDTH_M) < 0.2, `along ${along}`);
  assert.ok(Math.abs(across - 75) < 0.2, `across ${across}`);
  assert.ok(reachM(box.ring) > MAX_CENTRED_M);
  const lats = box.ring.map((p) => (p[1] - LAT) / NORTH);
  assert.ok(Math.abs(Math.max(...lats) - 30) < 0.2 && Math.abs(Math.min(...lats) + 45) < 0.2);
});

test('with a road on one side only, the box is made as without roads', () => {
  const box = stationBox(outline(220, 23), EAST_TRACK, [[at(-300, 30), at(300, 30)]]);
  assert.equal(box.toRoads, false);
  assert.ok(reachM(box.ring) <= MAX_CENTRED_M);
});

test('a road hard by the track, a cross street, makes no sliver: the box is made as without roads', () => {
  const roads = [
    [at(-300, 30), at(300, 30)],
    [at(5, -300), at(5, 300)], // across the track, 5 m from the middle
  ];
  const box = stationBox(outline(220, 23), EAST_TRACK, roads);
  assert.equal(box.toRoads, false);
});

test('a station that must reach the roads and cannot is refused', () => {
  const station = { sign: 'University Avenue', osm: 'way/1', toRoads: true };
  assert.throws(
    () => boxFor(station, outline(220, 23), EAST_TRACK, [[at(-300, 30), at(300, 30)]]),
    /no road on each side/,
  );
  assert.throws(() => boxFor({ ...station, toRoads: false }, [], EAST_TRACK, []), /no outline/);
  const roads = [
    [at(-300, 30), at(300, 30)],
    [at(300, -45), at(-300, -45)],
  ];
  assert.equal(boxFor(station, outline(220, 23), EAST_TRACK, roads).toRoads, true);
});

test('no box without an outline or a track', () => {
  assert.equal(stationBox([], EAST_TRACK), null);
  assert.equal(stationBox(outline(40, 30), []), null);
});

test("a row is named as a running line's station reads on the map, with no line", () => {
  const ring = stationBox(outline(150, 110), EAST_TRACK).ring;
  const quirino = STATIONS.find((s) => s.sign === 'Quirino');
  const row = stationRow(quirino, ring, '2026-12-01');
  assert.equal(row.name, 'Quirino Highway Station');
  assert.equal(row.informal, 'Quirino Highway');
  assert.deepEqual(row.aliases, ['Quirino']);
  assert.equal(row.line, null);
  assert.equal(row.kind, 'hintuan');
  assert.equal(row.note, 'OpenStreetMap way/1376146823, 2026-12-01');
  const sacredHeart = stationRow(STATIONS[0], ring, '2026-12-01');
  assert.equal(sacredHeart.name, 'Sacred Heart Station');
  assert.equal(sacredHeart.informal, 'Sacred Heart');
  assert.deepEqual(sacredHeart.aliases, []);
});

const TERMINAL = 'a1f52a81-6b3c-4219-a832-210cfbe54a9f';
const hotspot = (id, name, informal, kind = 'hintuan', lng = 121, lat = LAT) => ({
  id,
  name,
  informal,
  kind,
  aliases: [],
  point: { type: 'Point', coordinates: [lng, lat] },
  area: {
    type: 'Polygon',
    coordinates: [[at(-5, -5), at(5, -5), at(5, 5), at(-5, 5), at(-5, -5)]].map((r) =>
      r.map(([x, y]) => [x + lng - 121, y + lat - LAT]),
    ),
  },
  line: null,
});

test("the checklist names: Quirino Highway, Regalado, and the circle joins the terminal's place", () => {
  const informal = (sign) => STATIONS.find((s) => s.sign === sign).informal;
  assert.equal(informal('Quirino'), 'Quirino Highway');
  assert.equal(informal('Regalado Avenue'), 'Regalado');
  const circle = STATIONS.find((s) => s.sign === 'Quezon Memorial Circle');
  assert.equal(circle.placeOf, TERMINAL);
  // Whatever the terminal's informal name is when the script runs, the circle takes it.
  for (const said of ['Quezon City Hall', 'Quezon Memorial Circle']) {
    const terminal = hotspot(TERMINAL, 'Quezon City Hall NHA Interchange', said, 'terminal');
    const row = stationRow(withPlace(circle, [terminal]), outline(40, 40), '2026-12-01');
    assert.equal(row.informal, said);
    assert.deepEqual(
      row.aliases,
      said === 'Quezon Memorial Circle' ? [] : ['Quezon Memorial Circle'],
    );
  }
  assert.throws(() => withPlace(circle, []), /to join is gone/);
});

test('clashesOf finds the boxes near a new one, its name taken, and the place it joins', () => {
  const ring = stationBox(outline(40, 40), EAST_TRACK).ring;
  const circle = STATIONS.find((s) => s.sign === 'Quezon Memorial Circle');
  const terminal = hotspot(
    TERMINAL,
    'Quezon City Hall NHA Interchange',
    'Quezon City Hall',
    'terminal',
    121.01,
  );
  const row = stationRow(withPlace(circle, [terminal]), ring, '2026-12-01');
  const overlapping = hotspot('h1', 'Somewhere', null);
  const farSameName = hotspot('h2', 'quezon memorial circle station', null, 'hintuan', 121.02);
  const far = hotspot('h3', 'Elsewhere', null, 'hintuan', 121.03);
  const { near, sameName, place } = clashesOf(row, [terminal, overlapping, farSameName, far]);
  assert.deepEqual(
    near.map((s) => s.id),
    ['h1'],
  );
  assert.deepEqual(
    sameName.map((s) => s.id),
    ['h2'],
  );
  assert.deepEqual(
    place.map((s) => s.id),
    [TERMINAL],
  );
});

test('a station keeps its id from one run to the next, and no two share one', () => {
  assert.equal(stationId('way/1'), stationId('way/1'));
  assert.match(
    stationId('way/1'),
    /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
  assert.equal(new Set(STATIONS.map((s) => stationId(s.osm))).size, STATIONS.length);
});

const sqlFor = (savedAt = '2026-11-30T00:00:00+00:00') => {
  const ring = stationBox(outline(150, 110), EAST_TRACK).ring;
  const boxes = [stationRow(STATIONS[0], ring, '2026-12-01')];
  const links = [
    {
      variantId: 'v1',
      routeId: 'r1',
      stopId: boxes[0].id,
      sequence: 7,
      label: 'jeepney A → B',
      savedAt,
    },
  ];
  return mrt7Sql({ boxes, links, date: '2026-12-01' });
};

test('the apply makes every check before its first write, and states each box and link once', () => {
  const { check, apply, revert } = sqlFor();
  const firstWrite = apply.indexOf('insert into public.');
  const refusals = [...apply.matchAll(/raise exception '([^']|'')*'/g)];
  assert.ok(refusals.length >= 7);
  for (const r of refusals.filter((m) => !m[0].includes('counts came out wrong')))
    assert.ok(r.index < firstWrite, `${r[0]} comes after the first write`);
  assert.ok(apply.indexOf('for update') < firstWrite);
  assert.equal(apply.split("'Sacred Heart Station'").length - 1, 2); // its temporary row and its insert
  assert.match(apply, /if n_boxes <> 1 or n_links <> 1 then/);
  assert.match(check, /already linked \(0 before the apply; 1 after\)/);
  assert.doesNotMatch(check, /insert|delete|update /i);
  assert.match(revert, /delete from public\.route_stop where stop_id in/);
  assert.match(revert, /delete from public\.takedown where kind = 'hotspot'/);
  for (const sql of [check, apply, revert]) assert.match(sql, /© OpenStreetMap contributors, ODbL/);
});

test("every link carries when its line was saved, for the apply's guard", () => {
  assert.match(sqlFor().apply, /'2026-11-30T00:00:00\+00:00'::timestamptz/);
  assert.throws(() => sqlFor(null), /no savedAt for direction\(s\) v1/);
});
