// MRT-7's stations as hintuans (scripts/import/mrt7-stations.mjs): each box is the rail import's
// shape, a rectangle over the station laid along its track and at least 20 m wide, cut to reach
// at most MAX_CENTRED_M (less a metre) as the studio measures it, so a Snap tap centres on it; and
// each row is named as the rail import named LRT-1's, LRT-2's and MRT-3's stations, with no line.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/mrt7-stations-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mrt7Sql } from '../../scripts/import/mrt7-stations-sql.mjs';
import { STATIONS, stationId, stationRow } from '../../scripts/import/mrt7-stations.mjs';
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

test('no box without an outline or a track', () => {
  assert.equal(stationBox([], EAST_TRACK), null);
  assert.equal(stationBox(outline(40, 30), []), null);
});

test('a row is named as the rail import named a station, with no line', () => {
  const ring = stationBox(outline(150, 110), EAST_TRACK).ring;
  const quirino = STATIONS.find((s) => s.sign === 'Quirino');
  const row = stationRow(quirino, ring, '2026-12-01');
  assert.equal(row.name, 'MRT-7 Quirino Station');
  assert.equal(row.informal, 'Quirino Highway');
  assert.deepEqual(row.aliases, ['Quirino']);
  assert.equal(row.line, null);
  assert.equal(row.kind, 'hintuan');
  assert.equal(row.note, 'OpenStreetMap way/1376146823, 2026-12-01');
  const sacredHeart = stationRow(STATIONS[0], ring, '2026-12-01');
  assert.equal(sacredHeart.informal, 'Sacred Heart');
  assert.deepEqual(sacredHeart.aliases, []);
});

test('the checklist names: Quirino Highway, Regalado, and Quezon City Hall for the circle', () => {
  const informal = (sign) => STATIONS.find((s) => s.sign === sign).informal;
  assert.equal(informal('Quirino'), 'Quirino Highway');
  assert.equal(informal('Regalado Avenue'), 'Regalado');
  assert.equal(informal('Quezon Memorial Circle'), 'Quezon City Hall');
});

test('a station keeps its id from one run to the next, and no two share one', () => {
  assert.equal(stationId('way/1'), stationId('way/1'));
  assert.match(
    stationId('way/1'),
    /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
  assert.equal(new Set(STATIONS.map((s) => stationId(s.osm))).size, STATIONS.length);
});

test('the apply refuses before it writes, and states each box and link once', () => {
  const ring = stationBox(outline(150, 110), EAST_TRACK).ring;
  const boxes = [stationRow(STATIONS[0], ring, '2026-12-01')];
  const links = [
    {
      variantId: 'v1',
      routeId: 'r1',
      stopId: boxes[0].id,
      sequence: 7,
      label: 'jeepney A → B',
      savedAt: '2026-11-30T00:00:00+00:00',
    },
  ];
  const { check, apply, revert } = mrt7Sql({ boxes, links, date: '2026-12-01' });
  assert.ok(apply.indexOf('raise exception') < apply.indexOf('insert into public.stop'));
  assert.equal(apply.split("'MRT-7 Sacred Heart Station'").length - 1, 2); // its temporary row and its insert
  assert.match(apply, /if n_boxes <> 1 or n_links <> 1 then/);
  assert.match(check, /already linked \(0 before the apply; 1 after\)/);
  assert.doesNotMatch(check, /insert|delete|update /i);
  assert.match(revert, /delete from public\.route_stop where stop_id in/);
  for (const sql of [check, apply, revert]) assert.match(sql, /© OpenStreetMap contributors, ODbL/);
});
