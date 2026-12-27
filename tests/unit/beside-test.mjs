// A road route also stops at a hintuan beside its line (ADR 0013): a box within
// 20 m of the line, on the right of travel, the line alongside for 15 m at least
// and turning no more than 45° where it comes nearest, at a place none of whose
// boxes the line passes, and not of the route's own ends' places. Its named cases
// are read on a kept map (tests/e2e/fixtures/frozen-map.mjs), which no publish
// changes; what must hold for every route is asked of today's published map
// (src/features/routes/geo/beside.ts, src/features/routes/model/stops-along.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/beside-test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { frozenMap, publishedMap } from '../e2e/fixtures/frozen-map.mjs';
import { besideAt } from '../../src/features/routes/geo/beside.ts';
import { passIndex } from '../../src/features/routes/geo/pass.ts';
import { passStretches } from '../../src/features/routes/geo/pass-runs.ts';
import { passesAlong } from '../../src/features/routes/geo/passes-along.ts';
import { setBeside } from '../../src/features/routes/model/beside-slot.ts';
import {
  besideReader,
  publishedBeside,
  besideStretchesBy,
  travelEndsOf,
} from '../../src/features/routes/model/beside-source.ts';
import { besideForFile } from '../../src/features/routes/model/beside-file.ts';
import { directionEndBoxes } from '../../src/features/routes/model/end-boxes.ts';
import { hotspotRing } from '../../src/features/routes/model/hotspots.ts';
import { linePass, passBoxes } from '../../src/features/routes/model/line-pass.ts';
import {
  keepLinePass,
  publishedStretches,
} from '../../src/features/routes/model/published-pass.ts';
import { rideCut, rideSpan, travelLine } from '../../src/features/routes/model/ride.ts';
import { directionLine, isLineMode } from '../../src/features/routes/model/routes.ts';
import {
  besideIndex,
  besideStops,
  hintuansAlong,
} from '../../src/features/routes/model/stops-along.ts';
import { tripTimeline } from '../../src/features/routes/model/trip-timeline.ts';
import { drawnTimeline } from '../../src/features/studio/panels/drawn-timeline.ts';
import { readLineFile } from '../../src/features/routes/published/fetch-line.ts';
import { readIndexFile } from '../../src/features/routes/published/parse-index.ts';
import { stretchesOf } from '../../src/features/routes/map/pass-stretches.ts';
import { besideOnly, linksThrough } from '../../src/features/studio/data/hotspots-geometry.ts';
import { haversine } from '../../src/shared/utils/geo.ts';
import { roundLngLat, simplifyLine } from '../../src/shared/utils/line-precision.ts';
import { lineFileText } from '../../scripts/publish/line-file.mjs';
import { SIMPLIFY_M } from '../../scripts/publish/assemble.mjs';
import { writeLines } from '../../scripts/publish/write-files.mjs';

/** A direction's beside stretches by the rule, on its own line. */
const besideStretches = (v, hotspots) => besideStretchesBy(besideStops, v, hotspots);

// The studio registers the rule at its start; the public page never does. These checks work as the
// studio's page does, but for those that say otherwise and take it back themselves.
before(() => setBeside(besideReader(besideStops)));
after(() => setBeside(null));

/** A map as the app reads it, each drawn direction with its full line. */
const asRead = ({ index: file, lines }) => {
  const index = readIndexFile(file, 'index.v6.json');
  const lineFiles = new Map(lines.map((line) => [line.id, line]));
  const directions = index.directions
    .filter((v) => v.shape)
    .map((v) => ({ ...v, shape: readLineFile(lineFiles.get(v.id), v.id) }))
    .filter((v) => v.shape);
  return { ...index, directions };
};
/** The kept map, for the cases that name a route or a place. */
const map = asRead(frozenMap());
/** Today's published map, for what must hold for every route. */
const published = asRead(publishedMap());

const direction = (route, name) => {
  const v = map.directions.find((x) => x.route?.name === route && x.name === name);
  assert.ok(v, `${route} · ${name} is on the kept map`);
  return v;
};
/** A direction by its id, which a renamed place leaves as it is; `name` says which, for the message. */
const directionById = (id, name) => {
  const v = map.directions.find((x) => x.id === id);
  assert.ok(v, `${name} (${id}) is on the kept map`);
  return v;
};
const boxesNamed = (name) => map.hotspots.filter((s) => s.name === name);
/** The names of the hintuans a direction stops at, as its save links them. */
const stopsOf = (v) =>
  hintuansAlong(directionLine(v), map.hotspots, v.route, travelEndsOf(v, map.hotspots)).map(
    (a) => a.hotspot.name,
  );
/** Whether the 5 m rule alone lists this box. */
const passes = (v, s) => passIndex(directionLine(v), hotspotRing(s)) >= 0;

test('Quirino Highway: Fairview Center Mall, Pearl Drive and North Fairview Petron, on the right a lane out, are stops', () => {
  for (const [route, name] of [
    ['Cubao – SM Fairview', 'Cubao → SM Fairview'],
    ['Novaliches – Philcoa', 'Philcoa → Novaliches'],
    ['Bagong Silang Kanan 5 – Philcoa', 'Philcoa → Bagong Silang Kanan 5'],
  ]) {
    const v = direction(route, name);
    const stops = stopsOf(v);
    for (const place of ['Fairview Center Mall', 'Pearl Drive', 'North Fairview Petron']) {
      assert.ok(stops.includes(place), `${name} stops at ${place}`);
      assert.ok(
        !boxesNamed(place).some((s) => passes(v, s)),
        `the 5 m rule alone leaves ${place} out`,
      );
    }
  }
});

test('the box across the road is not a stop: the right of travel only', () => {
  // Pearl Drive and Fairview Center Mall have a box on each side; the one on the left, 17–19 m off, is not taken.
  const v = direction('Cubao – SM Fairview', 'Cubao → SM Fairview');
  const ends = travelEndsOf(v, map.hotspots);
  const line = directionLine(v);
  for (const name of ['Pearl Drive', 'Fairview Center Mall']) {
    const indexes = boxesNamed(name).map((s) =>
      besideIndex(
        line,
        hotspotRing(s),
        { ...s, name: `${s.name} alone` },
        map.hotspots,
        v.route,
        ends,
      ),
    );
    assert.equal(indexes.filter((i) => i >= 0).length, 1, `${name}: one box beside, the right one`);
  }
  // Quiapo Church is across the road from these, 14 m off on the left: no stop.
  for (const [route, name] of [
    ['Baclaran – Quiapo', 'Baclaran → Quiapo'],
    ['Baclaran – Divisoria via Mabini', 'Baclaran → Divisoria'],
  ])
    assert.ok(!stopsOf(direction(route, name)).includes('Quiapo Church'), `${name}`);
});

test('the Arrow waiting sheds: each way stops at the shed on its own right', () => {
  const out = stopsOf(direction('UPLB – UP Diliman', 'UP Diliman → UPLB'));
  const back = stopsOf(direction('UPLB – UP Diliman', 'UPLB → UP Diliman'));
  assert.ok(out.includes('Arrow Waiting Shed') && back.includes('Arrow Waiting Shed'));
  const shedOf = (v) =>
    hintuansAlong(directionLine(v), map.hotspots, v.route, travelEndsOf(v, map.hotspots)).find(
      (a) => a.hotspot.name === 'Arrow Waiting Shed',
    ).hotspot.id;
  assert.notEqual(
    shedOf(direction('UPLB – UP Diliman', 'UP Diliman → UPLB')),
    shedOf(direction('UPLB – UP Diliman', 'UPLB → UP Diliman')),
    'two sheds, one each way',
  );
});

test('where the line turns away at its nearest point (UPTC on the Ikot, 72°) the box is no stop', () => {
  const v = map.directions.find(
    (x) => x.route?.name === 'UP - Ikot' || x.route?.signboard === 'UP - Ikot',
  );
  assert.ok(v, 'the Ikot is on the published map');
  const stops = stopsOf(v);
  assert.ok(!stops.includes('UPTC'), 'UPTC is not a stop');
  assert.ok(stops.includes('UP CSSP, Sampaguita & Kamia Residence Hall Waiting Shed'));
});

test('a place the line already passes a box of gains nothing beside', () => {
  const cases = [
    [
      'aefcce52-56a0-4d22-9e45-9d741bb96dc9',
      'Dahlia → Pier',
      'Philcoa underpass to Memorial Circle',
    ],
    [
      'd3318898-b4e0-4964-8eba-2c69c89bd839',
      'Ortigas Ave. → Quezon City Hall',
      'Philcoa underpass to Memorial Circle',
    ],
    ['e1b4eef9-7ee0-40cd-93a9-9e148f21c7bc', 'Novaliches → Tala', 'Malaria'],
  ];
  for (const [id, name, box] of cases) {
    const v = directionById(id, name);
    const line = directionLine(v);
    // A box of the place the line runs beside, by the geometry alone…
    const beside = (b) => besideAt(line, hotspotRing(b), 1) ?? besideAt(line, hotspotRing(b), -1);
    const s = boxesNamed(box).find((b) => !passes(v, b) && beside(b));
    assert.ok(s, `${name} runs beside a box of ${box} it does not pass`);
    // …and another box of its place that the line passes.
    const place = (b) => (b.informal ?? b.name).toLowerCase();
    assert.ok(
      map.hotspots.some((b) => b.id !== s.id && place(b) === place(s) && passes(v, b)),
      `${name} passes another box of ${box}'s place`,
    );
    // …but its place is passed already, so the box is not added.
    const ends = travelEndsOf(v, map.hotspots);
    assert.equal(
      besideIndex(line, hotspotRing(s), s, map.hotspots, v.route, ends),
      -1,
      `${name}: ${box}`,
    );
    const ids = hintuansAlong(line, map.hotspots, v.route, ends).map((a) => a.hotspot.id);
    assert.ok(!ids.includes(s.id), `${name}: ${box} is not linked`);
  }
});

test('the route’s own ends are the 5 m rule’s alone: no beside box of their places, and the Start and End stay', () => {
  const v = direction('Malaria – SM Fairview', 'Malaria → SM Fairview');
  const ids = stopsOf(v);
  assert.ok(!ids.includes('SM Fairview Main'), 'SM Fairview Main, 12 m off, is the End’s place');
  // The Start and the End sit only on boxes the 5 m rule passes (end-boxes.ts): a beside box never moves them.
  for (const x of published.directions.filter((d) => d.route && !d.route.isLoop)) {
    const ends = directionEndBoxes(x, published.hotspots, travelLine(x, published.hotspots));
    for (const p of [ends.headPass, ends.tailPass].filter(Boolean))
      assert.ok(passes(x, p.hotspot), `${x.id}: ${p.hotspot.name} is passed`);
  }
});

test('a beside stop has a ride cut on the line, a dot and a fare to it', () => {
  const v = direction('Cubao – SM Fairview', 'Cubao → SM Fairview');
  const row = hintuansAlong(
    directionLine(v),
    map.hotspots,
    v.route,
    travelEndsOf(v, map.hotspots),
  ).find((a) => a.hotspot.name === 'Pearl Drive').hotspot;
  const cut = rideCut(v, map.hotspots, row.id);
  assert.ok(cut, 'Pearl Drive is cut');
  assert.equal(cut.endHotspotId, row.id);
  const line = travelLine(v, map.hotspots);
  assert.ok(cut.metres > 0 && cut.metres < directionEndBoxes(v, map.hotspots, line).lineM);
});

test('the green stretch runs beside the box, and the line file lists it; a line with none keeps the key it had', () => {
  const boxes = passBoxes(map.hotspots);
  const v = direction('Cubao – SM Fairview', 'Cubao → SM Fairview');
  const withBeside = linePass(v, boxes, besideStretches(v, map.hotspots));
  const without = linePass(v, boxes);
  assert.equal(
    withBeside.beside.length,
    3,
    'Fairview Center Mall, Pearl Drive, North Fairview Petron',
  );
  assert.equal(withBeside.pass.length, without.pass.length + 3);
  assert.notEqual(withBeside.passKey, without.passKey);
  // A direction beside no box: the key an app from before the beside rule works out.
  const plain = map.directions.find(
    (x) => linePass(x, boxes, besideStretches(x, map.hotspots)).beside.length === 0,
  );
  assert.equal(
    linePass(plain, boxes, besideStretches(plain, map.hotspots)).passKey,
    linePass(plain, boxes).passKey,
  );
});

test('the hotspot side links what the route side links: every published direction, every hintuan', () => {
  let beside = 0;
  for (const v of published.directions.filter((x) => x.route)) {
    const line = directionLine(v);
    const along = hintuansAlong(
      line,
      published.hotspots,
      v.route,
      travelEndsOf(v, published.hotspots),
    );
    for (const s of published.hotspots.filter((h) => h.kind === 'hintuan' && h.area)) {
      // The box's own bound with it, as a save passes it (hotspot-save-input.ts).
      const boxes = { box: s, hotspots: published.hotspots };
      const fromBox = linksThrough(hotspotRing(s), [v], s.line ?? null, boxes, s.bound ?? null);
      const fromLine = along.find((a) => a.hotspot.id === s.id);
      assert.equal(fromBox.length === 1, !!fromLine, `${v.id} · ${s.name}`);
      if (fromLine)
        assert.equal(fromBox[0].sequence, fromLine.index, `${v.id} · ${s.name}: the same sequence`);
      if (fromLine && !passes(v, s)) beside++;
    }
  }
  // 16 on the published map of 2026-11-30; the count follows the map, the agreement above is the check.
  assert.ok(beside > 0, 'the published map has beside stops');
});

test('a train, the ferry and the Carousel stop only where they pass', () => {
  for (const v of published.directions.filter((x) => x.route && isLineMode(x.route.mode))) {
    const line = directionLine(v);
    for (const a of hintuansAlong(
      line,
      published.hotspots,
      v.route,
      travelEndsOf(v, published.hotspots),
    ))
      assert.ok(passes(v, a.hotspot), `${v.id}: ${a.hotspot.name}`);
  }
});

/** A road running east along 14.65°, a vertex every 0.0005° (about 54 m). */
const ROAD = Array.from({ length: 9 }, (_, i) => [121.0 + i * 0.0005, 14.65]);
/** A box `widthM` metres east to west, starting `offM` metres north (+) or south (-) of the road, 4 m deep. */
const boxAt = (lng, offM, widthM = 30) => {
  const dLat = (m) => m / 111_320;
  const dLng = (m) => m / (111_320 * Math.cos((14.65 * Math.PI) / 180));
  const [s, n] = offM > 0 ? [offM, offM + 4] : [offM - 4, offM];
  return [
    [lng, 14.65 + dLat(s)],
    [lng + dLng(widthM), 14.65 + dLat(s)],
    [lng + dLng(widthM), 14.65 + dLat(n)],
    [lng, 14.65 + dLat(n)],
  ];
};

test('beside: the right of travel, within 20 m, alongside for 15 m', () => {
  // Driving east, the right is the south.
  assert.ok(besideAt(ROAD, boxAt(121.001, -12), 1), '12 m south, on the right');
  assert.equal(besideAt(ROAD, boxAt(121.001, 12), 1), null, '12 m north, on the left');
  assert.ok(besideAt(ROAD, boxAt(121.001, 12), -1), 'the left, when asked for');
  assert.equal(besideAt(ROAD, boxAt(121.001, -21), 1), null, '21 m off is too far');
  assert.ok(besideAt(ROAD, boxAt(121.001, -19), 1), '19 m off is near enough');
  // A 2 m box 18 m off: the line is within 20 m of it for about 2·√(20²−18²)+2 ≈ 19 m; at 19.5 m off, 11 m.
  assert.ok(besideAt(ROAD, boxAt(121.001, -18, 2), 1), 'alongside for 19 m');
  assert.equal(besideAt(ROAD, boxAt(121.001, -19.5, 2), 1), null, 'alongside for 11 m only');
  // Drawn the other way, west, the north is the right.
  const west = [...ROAD].reverse();
  assert.ok(besideAt(west, boxAt(121.001, 12), 1));
  assert.equal(besideAt(west, boxAt(121.001, -12), 1), null);
});

test('beside: not where the line turns away at its nearest point', () => {
  // East, then a right angle north at 121.002: a box on the outside of the corner, south-east of it.
  const corner = [...ROAD.slice(0, 5), [121.002, 14.651], [121.002, 14.652]];
  const box = boxAt(121.0021, -8, 6);
  assert.equal(besideAt(corner, box, 1) ?? besideAt(corner, box, -1), null);
});

test('beside: the stop is the part of the line level with the box, not the whole reach', () => {
  // A 30 m box 12 m south: the reach runs 16 m past each end of it, the stop only along it.
  const found = besideAt(ROAD, boxAt(121.001, -12), 1);
  const start = haversine(ROAD[0], [121.001, 14.65]);
  assert.ok(
    Math.abs(found.from - start) < 0.5,
    `from ${found.from} m, the box starts at ${start} m`,
  );
  assert.ok(Math.abs(found.to - found.from - 30) < 0.5, `${found.to - found.from} m, the box's 30`);
});

/** A hintuan (or a terminal) with this ring as its box. */
const hotspotOf = (id, ring, kind = 'hintuan') => ({
  id,
  name: id,
  informal: null,
  kind,
  point: { type: 'Point', coordinates: ring[0] },
  area: { type: 'Polygon', coordinates: [[...ring, ring[0]]] },
  line: null,
});

test('a beside stop is ordered where the line is level with its box, after a box passed just before it', () => {
  // A dense line, a vertex every 2 m. A, across the line; B, 10 m south, starting 2 m past A's end:
  // B's 20 m reach starts 17 m before B, before A's own pass does, but the line is level with B after A.
  const dLng = 1 / (111_320 * Math.cos((14.65 * Math.PI) / 180));
  const line = Array.from({ length: 151 }, (_, i) => [121.0 + i * 2 * dLng, 14.65]);
  const a = hotspotOf('A', [
    [121.001, 14.65 - 5 / 111_320],
    [121.001 + 6 * dLng, 14.65 - 5 / 111_320],
    [121.001 + 6 * dLng, 14.65 + 5 / 111_320],
    [121.001, 14.65 + 5 / 111_320],
  ]);
  const b = hotspotOf('B', boxAt(121.001 + 8 * dLng, -10));
  const from = hotspotOf('from', boxAt(121.0, 30, 4), 'terminal');
  const to = hotspotOf('to', boxAt(121.0029, 30, 4), 'terminal');
  const along = hintuansAlong(line, [b, a, from, to], { mode: 'jeepney' }, { from, to });
  assert.deepEqual(
    along.map((x) => x.hotspot.id),
    ['A', 'B'],
  );
  assert.ok(along[1].index > along[0].index, `B at ${along[1].index}, A at ${along[0].index}`);
});

/** A line at the equator, east for 55 m, then turning left by `degrees` for 55 m more. */
const bend = (degrees) => {
  const r = (degrees * Math.PI) / 180;
  return [
    [0, 0],
    [0.0005, 0],
    [0.0005 + 0.0005 * Math.cos(r), 0.0005 * Math.sin(r)],
  ];
};
/** A 2 m box 10 m off the bend's corner on its outside, the right of travel, where the line is nearest it. */
const outsideOf = (degrees) => {
  const r = (degrees * Math.PI) / 180;
  const [x, y] = [Math.sin(r), -1 - Math.cos(r)];
  const k = 10 / 111_320 / Math.hypot(x, y);
  const [cx, cy] = [0.0005 + x * k, y * k];
  const h = 1 / 111_320;
  return [
    [cx - h, cy - h],
    [cx + h, cy - h],
    [cx + h, cy + h],
    [cx - h, cy + h],
  ];
};

test('beside: a turn of 44° or 45° where the line comes nearest is beside, 46° is not', () => {
  assert.ok(besideAt(bend(44), outsideOf(44), 1), '44°');
  assert.ok(besideAt(bend(45), outsideOf(45), 1), '45°');
  assert.equal(besideAt(bend(46), outsideOf(46), 1), null, '46°');
});

test('beside: a line out and back past a box is judged leg by leg', () => {
  // Out east along the equator, turning back 5.5 m south just past the box, and west again. The box,
  // 15 m south of the way out (its right), is 9.5 m north of the way back (its left), and nearer it.
  const s = (m) => -m / 111_320;
  const line = [
    [0, 0],
    [0.00125, 0],
    [0.00125, s(5.5)],
    [0, s(5.5)],
  ];
  const box = [
    [0.0009, s(15)],
    [0.0012, s(15)],
    [0.0012, s(19)],
    [0.0009, s(19)],
  ];
  const found = besideAt(line, box, 1);
  assert.ok(found, 'the way out stops beside it');
  assert.ok(found.to <= haversine(line[0], line[1]) + 0.5, 'on the way out');
});

test('beside: a box at a loop’s seam is one stretch across it, not two short ones', () => {
  // A square loop that starts and ends halfway along its south side; a 2 m box 17 m south of that
  // point, where the line is within 20 m of it for about 10.5 m each side of the seam.
  const line = [
    [0.001, 0],
    [0.002, 0],
    [0.002, 0.002],
    [0, 0.002],
    [0, 0],
    [0.001, 0],
  ];
  const [s, h] = [-17 / 111_320, 1 / 111_320];
  const box = [
    [0.001 - h, s - 2 * h],
    [0.001 + h, s - 2 * h],
    [0.001 + h, s],
    [0.001 - h, s],
  ];
  assert.ok(besideAt(line, box, 1));
  // Cut open at the seam, each half is too short to be beside.
  assert.equal(besideAt(line.slice(0, 2), box, 1), null);
});

test('a line file’s beside list that is not ids with a stretch each keeps nothing; an id the index lacks is taken from no file', () => {
  const from = hotspotOf('from', boxAt(121.0, 30, 4), 'terminal');
  const to = hotspotOf('to', boxAt(121.0039, 30, 4), 'terminal');
  const beside = hotspotOf('beside', boxAt(121.001, -12));
  const hotspots = [from, to, beside];
  const direction = () => ({
    id: 'd',
    routeId: 'r',
    name: 'from → to',
    reversed: false,
    shape: { type: 'LineString', coordinates: ROAD },
    route: { id: 'r', mode: 'jeepney', headHotspotId: 'from', tailHotspotId: 'to' },
  });
  const boxes = passBoxes(hotspots);
  const file = linePass(direction(), boxes, besideStretches(direction(), hotspots));
  assert.deepEqual(
    file.beside.map((b) => b.id),
    ['beside'],
  );
  const kept = (over) => {
    const v = direction();
    keepLinePass(v.shape, { ...file, ...over });
    return v;
  };
  const good = kept({});
  assert.ok(publishedStretches(good, boxes));
  assert.ok(publishedBeside(good).find((b) => b.id === 'beside').stretch.length >= 2);
  for (const [what, over] of [
    ['not a list', { beside: 'beside' }],
    ['not boxes', { beside: [7] }],
    ['ids alone, as before the boxes carried where they lie', { beside: ['beside'] }],
    ['no metres', { beside: [{ id: 'beside' }] }],
    ['more boxes than stretches', { beside: Array(file.pass.length + 1).fill(file.beside[0]) }],
  ]) {
    const v = kept(over);
    assert.equal(publishedStretches(v, boxes), null, what);
    assert.deepEqual(publishedBeside(v), [], what);
  }
  // The index has no box of that id: the file is another map's.
  assert.equal(publishedStretches(good, passBoxes([from, to])), null);
});

test('a beside stop past the End is listed past the End, where the line is level with its box', () => {
  /** A 10 m box across the road at `lng`. */
  const across = (id, lng, kind = 'hintuan') =>
    hotspotOf(
      id,
      [
        [lng, 14.65 - 5 / 111_320],
        [lng + 0.0001, 14.65 - 5 / 111_320],
        [lng + 0.0001, 14.65 + 5 / 111_320],
        [lng, 14.65 + 5 / 111_320],
      ],
      kind,
    );
  // A jeep from Head to Tail that runs on past its Tail's box, and beside Far, 12 m south, after it.
  const head = across('Head', 121.0, 'terminal');
  const tail = across('Tail', 121.002);
  const far = hotspotOf('Far', boxAt(121.003, -12));
  const hotspots = [head, tail, far];
  const v = {
    id: 'd',
    routeId: 'r',
    name: 'Head → Tail',
    reversed: false,
    shape: { type: 'LineString', coordinates: ROAD },
    route: { id: 'r', mode: 'jeepney', headHotspotId: 'Head', tailHotspotId: 'Tail' },
  };
  const timeline = tripTimeline(v, hotspots, [far]);
  assert.deepEqual(
    timeline.after.map((r) => r.id),
    ['Far'],
  );
  assert.deepEqual(timeline.between, []);
});

/** Metres north (or east) as degrees at the equator. */
const deg = (m) => m / 111_320;
/** A box `w` by `h` metres whose south-west corner is at (lng, lat), at the equator. */
const rect = (lng, lat, w, h) => [
  [lng, lat],
  [lng + deg(w), lat],
  [lng + deg(w), lat + deg(h)],
  [lng, lat + deg(h)],
];
/** A jeep direction along `line` between terminals From and To at its ends. */
const jeepAlong = (line, extra = {}) => ({
  id: 'd',
  routeId: 'r',
  name: 'From → To',
  reversed: false,
  shape: { type: 'LineString', coordinates: line },
  route: { id: 'r', mode: 'jeepney', headHotspotId: 'From', tailHotspotId: 'To' },
  ...extra,
});
const endsOf = (line) => [
  hotspotOf('From', rect(line[0][0] - deg(2), line[0][1] + deg(30), 4, 4), 'terminal'),
  hotspotOf('To', rect(line.at(-1)[0] - deg(2), line.at(-1)[1] + deg(30), 4, 4), 'terminal'),
];

// East along the equator, 100 m up a spur and back down it, and on east. Spur is 10 m west of
// the spur, on the way down's right: the line is level with it on the way back down, and the
// public page cuts a ride there from the line file's own metres, as the studio does from the rule.
const SPUR_LINE = [
  [0, 0],
  [0.0015, 0],
  [0.0015, deg(100)],
  [0.0015, 0],
  [0.003, 0],
];
const SPUR = hotspotOf('Spur', rect(0.0015 - deg(14), deg(30), 4, 33));

test('a ride to a stop beside a spur’s way back is cut there on the public page as in the studio', () => {
  const hotspots = [...endsOf(SPUR_LINE), SPUR];
  const studio = rideCut(jeepAlong(SPUR_LINE), hotspots, 'Spur');
  const file = JSON.parse(lineFileText(jeepAlong(SPUR_LINE), passBoxes(hotspots), hotspots));
  assert.deepEqual(
    file.beside.map((b) => b.id),
    ['Spur'],
  );
  const read = jeepAlong(SPUR_LINE);
  keepLinePass(read.shape, file);
  setBeside(besideReader(null));
  try {
    const published = rideCut(read, hotspots, 'Spur');
    assert.ok(studio.metres > 167 + 100, `${studio.metres} m: on the way back down`);
    assert.ok(Math.abs(published.metres - studio.metres) < 0.5, `${published.metres} m`);
  } finally {
    setBeside(besideReader(besideStops));
  }
});

test('the public page, with no rule of its own, paints a line its file did not bring with its 5 m stretches only', () => {
  // A box across the road at 200 m, besides Spur.
  const across = hotspotOf('Across', rect(0.0018, -deg(5), 10, 10));
  const hotspots = [...endsOf(SPUR_LINE), SPUR, across];
  const withRule = stretchesOf(jeepAlong(SPUR_LINE), passBoxes(hotspots), hotspots);
  setBeside(besideReader(null));
  try {
    const without = stretchesOf(jeepAlong(SPUR_LINE), passBoxes(hotspots), hotspots);
    assert.equal(without.length, 1, 'Across alone');
    assert.equal(withRule.length, 2, 'and Spur, in the studio');
  } finally {
    setBeside(besideReader(besideStops));
  }
});

test('the hotspot panel’s "beside" routes are those linked that do not pass the box', () => {
  const across = hotspotOf('Across', rect(0.0018, -deg(5), 10, 10));
  const hotspots = [...endsOf(SPUR_LINE), SPUR, across];
  const v = jeepAlong(SPUR_LINE);
  for (const [box, expected] of [
    [SPUR, ['d']],
    [across, []],
  ]) {
    const ring = hotspotRing(box);
    const links = linksThrough(ring, [v], null, { box, hotspots });
    assert.equal(links.length, 1, `${box.id} is linked`);
    assert.deepEqual([...besideOnly(ring, links, [v])], expected, box.id);
  }
});

test('the studio’s drawn timeline lists a beside stop past the End past it, as a saved trip does', () => {
  const across = (id, lng, kind = 'hintuan') =>
    hotspotOf(
      id,
      [
        [lng, 14.65 - 5 / 111_320],
        [lng + 0.0001, 14.65 - 5 / 111_320],
        [lng + 0.0001, 14.65 + 5 / 111_320],
        [lng, 14.65 + 5 / 111_320],
      ],
      kind,
    );
  const [head, tail] = [across('Head', 121.0, 'terminal'), across('Tail', 121.002)];
  const far = hotspotOf('Far', boxAt(121.003, -12));
  const timeline = drawnTimeline([head, tail], false, [far], ROAD, [head, tail, far], {
    mode: 'jeepney',
  });
  assert.deepEqual(
    timeline.after.map((r) => r.id),
    ['Far'],
  );
});

test('a loop’s trip with no tip leaves from its first stop, a beside one too, as its timeline lists it', () => {
  // A square loop round 222 m sides, anticlockwise from its south-west corner: Near, 10 m south of
  // its south side 55 m in; A across its east side halfway up, 333 m in.
  const side = 0.002;
  const line = [
    [0, 0],
    [side, 0],
    [side, side],
    [0, side],
    [0, 0],
  ];
  const near = hotspotOf('Near', rect(0.0004, -deg(14), 20, 4));
  const a = hotspotOf('A', rect(side - deg(5), side / 2, 10, 10));
  const v = {
    ...jeepAlong(line),
    route: { id: 'r', mode: 'jeepney', isLoop: true, headHotspotId: null, tailHotspotId: null },
  };
  const span = rideSpan(v, [near, a], null, 'A');
  assert.ok(span, 'a ride from the tip to A');
  assert.ok(
    span.metres > 250 && span.metres < 300,
    `${span.metres} m from Near to A, not round again`,
  );
});

test('beside: a line that turns back round a tight curve is two legs, as one that turns at a corner', () => {
  // East along the equator, round a half circle of 6.5 m radius to the south, and back west 13 m
  // south of the way out. The box, 17 m south of the way out (its right), is 4 m south of the way
  // back (its left), and nearer it.
  const r = deg(6.5);
  const curve = Array.from({ length: 19 }, (_, k) => {
    const a = Math.PI / 2 - (k * Math.PI) / 18;
    return [0.00125 + r * Math.cos(a), -r + r * Math.sin(a)];
  });
  const line = [[0, 0], ...curve, [0, -2 * r]];
  const box = rect(0.0009, -deg(21), 33, 4);
  const found = besideAt(line, box, 1);
  assert.ok(found, 'the way out stops beside it');
  assert.ok(found.to <= haversine(line[0], curve[0]) + 0.5, 'on the way out');
});

test('the publish judges beside stops on the full line and lays them on the thinned one; a box the rule does not find beside gets no stretch', () => {
  // A full line with a point every 2 m, which the publish thins to its two ends.
  const full = Array.from({ length: 151 }, (_, i) => [i * deg(2), 0]);
  const thinned = [full[0], full.at(-1)];
  const beside = hotspotOf('Beside', rect(deg(100), -deg(16), 30, 4));
  // 25 m off: beyond the reach, whatever links it.
  const far = hotspotOf('Far', rect(deg(200), -deg(29), 20, 4));
  const hotspots = [...endsOf(full), beside, far];
  const file = JSON.parse(lineFileText(jeepAlong(thinned), passBoxes(hotspots), hotspots, full));
  assert.deepEqual(
    file.beside.map((b) => b.id),
    ['Beside'],
  );
  const [b] = file.beside;
  assert.ok(Math.abs(b.from - 100) < 0.5 && Math.abs(b.to - 130) < 0.5, `${b.from}–${b.to} m`);
});

test('passes on a line back down a road it came up, with other points each way, are where they are driven', () => {
  // East 222.6 m up a dead end and back, one more point on the way back than on the way up (as a
  // thinning keeps); a 10 m box 2 m north of the road at 200 places along it.
  const line = [
    [0, 0],
    [0.002, 0],
    [0.00137, 0],
    [0, 0],
  ];
  const lineM = 2 * haversine(line[0], line[1]);
  let wrong = 0;
  for (let k = 0; k < 200; k++) {
    const start = 5 + k;
    const ring = rect(deg(start), deg(2), 10, 4);
    const passes = passesAlong(line, ring);
    const middles = passes.map((p) => (p.from + p.to) / 2);
    const expected = [start + 5, lineM - start - 5];
    const ok =
      passes.length === 2 &&
      passes.every((p) => p.to > p.from && p.to - p.from < 30) &&
      middles.every((m, i) => Math.abs(m - expected[i]) < 1);
    if (!ok) wrong++;
  }
  assert.equal(wrong, 0, `${wrong} of 200 places read wrong`);
});

test('a loop that passes its place’s terminal box has no beside stop at the same place’s hintuan, in the publish or the studio', () => {
  // A square loop anticlockwise; MCU's terminal across its east side, MCU's hintuan 12 m south of
  // its south side (its right). One place: the line passes it, so the hintuan is no beside stop.
  const side = 0.002;
  const line = [
    [0, 0],
    [side, 0],
    [side, side],
    [0, side],
    [0, 0],
  ];
  const named = (h) => ({ ...h, informal: 'MCU' });
  const terminal = named(hotspotOf('MCU T', rect(side - deg(5), side / 2, 10, 10), 'terminal'));
  const hintuan = named(hotspotOf('MCU H', rect(0.0008, -deg(16), 30, 4)));
  const loop = {
    ...jeepAlong(line),
    route: { id: 'r', mode: 'jeepney', isLoop: true, headHotspotId: null, tailHotspotId: null },
  };
  const hotspots = [terminal, hintuan];
  assert.ok(besideAt(line, hotspotRing(hintuan), 1), 'beside its line, by the geometry alone');
  assert.deepEqual(besideForFile(loop, hotspots, line), []);
  assert.deepEqual(
    hintuansAlong(line, hotspots, loop.route, undefined).map((a) => a.hotspot.id),
    ['MCU T'],
  );
  // Without the terminal, the hintuan is beside the loop.
  assert.deepEqual(
    besideForFile(loop, [hintuan], line).map((b) => b.hotspot.id),
    ['MCU H'],
  );
});

test('the publish lays a beside stop on the thinned line where it lies along it, not at the full line’s metres', () => {
  // East along the equator, a 0.1 m zig-zag every 0.2 m from 50 to 150 m (40 m longer than the
  // road it follows), which the thinning drops; the box 12 m south from 200 m to 230 m.
  const full = [];
  for (let x = 0; x <= 300; x += 0.2) {
    const k = Math.round(x / 0.2);
    full.push([deg(x), x > 50 && x < 150 ? deg(k % 2 ? 0.1 : -0.1) : 0]);
  }
  const thinned = simplifyLine(full, SIMPLIFY_M).map(roundLngLat);
  assert.ok(thinned.length < 10, `${thinned.length} points kept`);
  const box = hotspotOf('Box', rect(deg(200), -deg(16), 30, 4));
  const hotspots = [...endsOf(full), box];
  const file = JSON.parse(lineFileText(jeepAlong(thinned), passBoxes(hotspots), hotspots, full));
  const [b] = file.beside;
  assert.ok(Math.abs(b.from - 200) < 0.5 && Math.abs(b.to - 230) < 0.5, `${b.from}–${b.to} m`);
});

test('the publish judges a line’s beside stops on its full line as stored, not the thinned one', () => {
  // The full line bulges 0.25 m toward a box from 90 to 140 m: 19.8 m from it, beside; the
  // thinning drops the bulge, and the published line is 20.05 m from it, beyond the reach.
  const full = [];
  for (let x = 0; x <= 300; x += 2) full.push([deg(x), x >= 90 && x <= 140 ? -deg(0.25) : 0]);
  const thinned = simplifyLine(full, SIMPLIFY_M).map(roundLngLat);
  const stop = (id, ring, kind = 'hintuan') => ({
    id,
    name: id,
    informal: null,
    aliases: [],
    kind,
    point: { type: 'Point', coordinates: ring[0] },
    area: { type: 'Polygon', coordinates: [[...ring, ring[0]]] },
    note: null,
    created_at: '2026-12-01T00:00:00Z',
    line: null,
  });
  const stops = [
    stop('From', rect(-deg(2), deg(30), 4, 4), 'terminal'),
    stop('To', rect(deg(298), deg(30), 4, 4), 'terminal'),
    stop('Box', rect(deg(100), -deg(24.05), 30, 4)),
  ];
  const variants = [
    {
      id: 'd',
      route_id: 'r',
      direction_name: 'From → To',
      origin_terminal: null,
      destination_terminal: null,
      shape: { type: 'LineString', coordinates: thinned },
      reversed: false,
      confidence: 'confirmed',
      route: {
        id: 'r',
        signboard: null,
        long_name: null,
        mode: 'jeepney',
        fare_note: null,
        head_stop_id: 'From',
        tail_stop_id: 'To',
        via: null,
        name: 'From – To',
      },
    },
  ];
  const besideIn = (fullLines) => {
    const dir = mkdtempSync(join(tmpdir(), 'para-beside-'));
    try {
      writeLines({ lines: dir }, { variants, stops, links: [] }, fullLines);
      const file = JSON.parse(readFileSync(join(dir, 'd.json'), 'utf8'));
      return (file.beside ?? []).map((b) => b.id);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  assert.deepEqual(besideIn(new Map([['d', full]])), ['Box']);
  assert.deepEqual(besideIn(new Map()), []);
});

test('beside: a snapped line’s backtrack of 0.4 m is no turn, and the stop stays level with its box', () => {
  // East along 14.65°, a point every 2 m, stepping 0.4 m back at 118 m; a 30 m box 12 m south
  // from 105 m to 135 m.
  const dLng = 1 / (111_320 * Math.cos((14.65 * Math.PI) / 180));
  const xs = [];
  for (let x = 0; x <= 200; x += 2) xs.push(x === 118 ? [118, 117.6] : [x]);
  const line = xs.flat().map((x) => [121.0 + x * dLng, 14.65]);
  const found = besideAt(line, boxAt(121.0 + 105 * dLng, -12), 1);
  assert.ok(found, 'beside');
  assert.ok(found.to - found.from > 25, `${found.to - found.from} m, the box's 30`);
});

test('the publish gives a beside stretch to a box its full line passes but its thinned line misses, so the app cuts a ride there', () => {
  // East along the equator, a point every 2 m, bulging 0.25 m south from 90 to 140 m; the box
  // 5.2 m south of the road from 100 to 130 m, on the right. The full line comes 4.95 m from it,
  // a pass; the thinning drops the bulge, and the published line, which the app's 5 m pass reads,
  // stays 5.2 m off. The app cuts a ride only at a pass or a beside stretch, so the publish must
  // judge the pass where the app does, or the box has neither.
  const full = [];
  for (let x = 0; x <= 300; x += 2) full.push([deg(x), x >= 90 && x <= 140 ? -deg(0.25) : 0]);
  const thinned = simplifyLine(full, SIMPLIFY_M).map(roundLngLat);
  const box = hotspotOf('Box', rect(deg(100), -deg(9.2), 30, 4));
  const hotspots = [...endsOf(full), box];
  assert.ok(passIndex(full, hotspotRing(box)) >= 0, 'the full line passes it');
  assert.ok(passIndex(thinned, hotspotRing(box)) < 0, 'the thinned line misses it');
  const file = JSON.parse(lineFileText(jeepAlong(thinned), passBoxes(hotspots), hotspots, full));
  assert.deepEqual(
    (file.beside ?? []).map((b) => b.id),
    ['Box'],
  );
  const read = jeepAlong(thinned);
  keepLinePass(read.shape, file);
  setBeside(besideReader(null));
  try {
    const cut = rideCut(read, hotspots, 'Box');
    assert.ok(cut, 'the public page cuts a ride at the box');
    assert.ok(Math.abs(cut.metres - 115) < 2, `${cut.metres} m, level with the box`);
  } finally {
    setBeside(besideReader(besideStops));
  }
});

test('the publish passes a place by the app’s own 5 m stretches, not the exact distance: a box corner 4.99 m off', () => {
  // A diamond south of the road, on the right, its top corner 4.99 m from the line at 50.5 m. The
  // exact distance passes it; the app's stretches, the line walked a metre at a time, find it
  // just over 5 m from both 50 and 51 m and paint none, so a ride to it is cut from a beside
  // stretch or not at all.
  const line = [
    [0, 0],
    [deg(300), 0],
  ];
  const diamond = [
    [deg(50.5), -deg(4.99)],
    [deg(60.5), -deg(14.99)],
    [deg(50.5), -deg(24.99)],
    [deg(40.5), -deg(14.99)],
  ];
  const corner = hotspotOf('Corner', diamond);
  const hotspots = [...endsOf(line), corner];
  assert.ok(passIndex(line, hotspotRing(corner)) >= 0, 'the exact distance passes it');
  assert.deepEqual(passStretches(line, hotspotRing(corner)), [], 'the app paints no pass');
  const file = JSON.parse(lineFileText(jeepAlong(line), passBoxes(hotspots), hotspots, line));
  assert.deepEqual(
    (file.beside ?? []).map((b) => b.id),
    ['Corner'],
  );
  const read = jeepAlong(line);
  keepLinePass(read.shape, file);
  setBeside(besideReader(null));
  try {
    assert.ok(rideCut(read, hotspots, 'Corner'), 'the public page cuts a ride at the corner');
  } finally {
    setBeside(besideReader(besideStops));
  }
});
