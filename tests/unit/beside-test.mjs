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
import { travelEndsOf } from '../../src/features/routes/model/beside-rule.ts';
import { directionEndBoxes } from '../../src/features/routes/model/end-boxes.ts';
import { hotspotRing } from '../../src/features/routes/model/hotspots.ts';
import { linePass, passBoxes } from '../../src/features/routes/model/line-pass.ts';
import { rideCut, travelLine } from '../../src/features/routes/model/ride.ts';
import { directionLine, isLineMode } from '../../src/features/routes/model/routes.ts';
import { besideIndex, hintuansAlong } from '../../src/features/routes/model/stops-along.ts';
import { readLineFile } from '../../src/features/routes/published/fetch-line.ts';
import { readIndexFile } from '../../src/features/routes/published/parse-index.ts';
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
  const withBeside = linePass(v, boxes, map.hotspots);
  const without = linePass(v, boxes);
  assert.equal(
    withBeside.beside.length,
    3,
    'Fairview Center Mall, Pearl Drive, North Fairview Petron',
  );
  assert.equal(withBeside.pass.length, without.pass.length + 3);
  assert.notEqual(withBeside.passKey, without.passKey);
  // A direction beside no box: the key an app from before the beside rule works out.
  const plain = map.directions.find((x) => linePass(x, boxes, map.hotspots).beside.length === 0);
  assert.equal(linePass(plain, boxes, map.hotspots).passKey, linePass(plain, boxes).passKey);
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
  // East, then a right angle north at 121.002: a box in the inside of the corner, south-east of it.
  const corner = [...ROAD.slice(0, 5), [121.002, 14.651], [121.002, 14.652]];
  const box = boxAt(121.0021, -8, 6);
  assert.equal(besideAt(corner, box, 1) ?? besideAt(corner, box, -1), null);
});
