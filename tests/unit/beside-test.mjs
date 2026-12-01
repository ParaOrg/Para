// A road route also stops at a hintuan beside its line (ADR 0013): a box within
// 20 m of the line, on the right of travel, the line alongside for 15 m at least
// and turning no more than 45° where it comes nearest, at a place none of whose
// boxes the line passes, and not of the route's own ends' places. Measured on the
// published map of 2026-11-30, whose cases are held here
// (src/features/routes/geo/beside.ts, src/features/routes/model/stops-along.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/beside-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { besideAt } from '../../src/features/routes/geo/beside.ts';
import { passIndex } from '../../src/features/routes/geo/pass.ts';
import { travelEndsOf } from '../../src/features/routes/model/beside-source.ts';
import { besideStretches } from '../../src/features/routes/model/beside-stretches.ts';
import { directionEndBoxes } from '../../src/features/routes/model/end-boxes.ts';
import { hotspotRing } from '../../src/features/routes/model/hotspots.ts';
import { linePass, passBoxes } from '../../src/features/routes/model/line-pass.ts';
import { rideCut, travelLine } from '../../src/features/routes/model/ride.ts';
import { directionLine, isLineMode } from '../../src/features/routes/model/routes.ts';
import { besideIndex, hintuansAlong } from '../../src/features/routes/model/stops-along.ts';
import { readLineFile } from '../../src/features/routes/published/fetch-line.ts';
import { readIndexFile } from '../../src/features/routes/published/parse-index.ts';
import {
  keepLinePass,
  publishedBesideStretch,
  publishedStretches,
} from '../../src/features/routes/model/published-pass.ts';
import { haversine } from '../../src/shared/utils/geo.ts';
import { registerBesideRule } from '../../src/features/routes/model/beside-source.ts';
import { besideStops } from '../../src/features/routes/model/stops-along.ts';
import { tripTimeline } from '../../src/features/routes/model/trip-timeline.ts';
import { linksThrough } from '../../src/features/studio/data/hotspots-geometry.ts';

/** A committed file under public/data/, as JSON. */
const publicData = (path) =>
  JSON.parse(readFileSync(new URL(`../../public/data/${path}`, import.meta.url), 'utf8'));

/** The committed map as the app reads it, each drawn direction with its full line. */
const map = (() => {
  const index = readIndexFile(publicData('index.v6.json'), 'index.v6.json');
  const directions = index.directions
    .filter((v) => v.shape)
    .map((v) => ({ ...v, shape: readLineFile(publicData(`lines/${v.id}.json`), v.id) }))
    .filter((v) => v.shape);
  return { ...index, directions };
})();

const direction = (route, name) => {
  const v = map.directions.find((x) => x.route?.name === route && x.name === name);
  assert.ok(v, `${route} · ${name} is on the published map`);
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
    ['Dahlia – Pier', 'Dahlia → Pier', 'Philcoa underpass to Memorial Circle'],
    [
      'Ortigas Ave. – Quezon Memorial Circle',
      'Ortigas Ave. → Quezon Memorial Circle',
      'Philcoa underpass to Memorial Circle',
    ],
    ['Tala – Novaliches', 'Novaliches → Tala', 'Malaria'],
  ];
  for (const [route, name, box] of cases) {
    const v = direction(route, name);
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
  for (const x of map.directions.filter((d) => d.route && !d.route.isLoop)) {
    const ends = directionEndBoxes(x, map.hotspots, travelLine(x, map.hotspots));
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
  for (const v of map.directions.filter((x) => x.route)) {
    const line = directionLine(v);
    const along = hintuansAlong(line, map.hotspots, v.route, travelEndsOf(v, map.hotspots));
    for (const s of map.hotspots.filter((h) => h.kind === 'hintuan' && h.area)) {
      const fromBox = linksThrough(hotspotRing(s), [v], s.line ?? null, {
        box: s,
        hotspots: map.hotspots,
      });
      const fromLine = along.find((a) => a.hotspot.id === s.id);
      assert.equal(fromBox.length === 1, !!fromLine, `${v.id} · ${s.name}`);
      if (fromLine)
        assert.equal(fromBox[0].sequence, fromLine.index, `${v.id} · ${s.name}: the same sequence`);
      if (fromLine && !passes(v, s)) beside++;
    }
  }
  assert.equal(beside, 16, 'the 16 beside stops of the published map of 2026-11-30');
});

test('a train, the ferry and the Carousel stop only where they pass', () => {
  for (const v of map.directions.filter((x) => x.route && isLineMode(x.route.mode))) {
    const line = directionLine(v);
    for (const a of hintuansAlong(line, map.hotspots, v.route, travelEndsOf(v, map.hotspots)))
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
  assert.deepEqual(file.beside, ['beside']);
  const kept = (over) => {
    const v = direction();
    keepLinePass(v.shape, { ...file, ...over });
    return v;
  };
  const good = kept({});
  assert.ok(publishedStretches(good, boxes));
  assert.ok(publishedBesideStretch(good, 'beside').length >= 2);
  for (const [what, over] of [
    ['not a list', { beside: 'beside' }],
    ['not ids', { beside: [7] }],
    ['more ids than stretches', { beside: Array(file.pass.length + 1).fill('beside') }],
  ]) {
    const v = kept(over);
    assert.equal(publishedStretches(v, boxes), null, what);
    assert.equal(publishedBesideStretch(v, 'beside'), null, what);
  }
  // The index has no box of that id: the file is another map's.
  assert.equal(publishedStretches(good, passBoxes([from, to])), null);
});

test('a beside stop past the End is listed past the End, where the line is level with its box', () => {
  // The studio's page works beside stops out by the rule it registers; so does this check.
  registerBesideRule(besideStops);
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
