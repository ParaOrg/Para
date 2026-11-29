// Where a direction's Start and End labels sit on the map
// (src/features/routes/model/end-labels.ts): on the route's own head and tail
// boxes, the first and last time its line passes them, not where the line
// starts and stops (the owner, 2026-11-30: a jeep is still "Philcoa" though
// it turns round by City Hall). A line that never passes its box keeps the
// label at its first or last point; a line that starts or stops in its box
// too. A picked ride's own ends follow the ride (endDrawnAt).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/end-labels-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { endDrawnAt, endLabelsAt, labelAtBox } from '../../src/features/routes/model/end-labels.ts';
import { readLineFile } from '../../src/features/routes/published/fetch-line.ts';
import { readIndexFile } from '../../src/features/routes/published/parse-index.ts';
import { hotspotRing } from '../../src/features/routes/model/hotspots.ts';
import { distanceToRingM } from '../../src/features/routes/geo/ring.ts';
import { travelLine } from '../../src/features/routes/model/ride.ts';
import { haversine, lineLength, metresAlong } from '../../src/shared/utils/geo.ts';

/** A square box about 22 m a side, its west edge at `lng`, on the 14.65° line the test road runs along. */
const boxAt = (id, lng) => ({
  id,
  area: {
    type: 'Polygon',
    coordinates: [
      [
        [lng, 14.6499],
        [lng + 0.0002, 14.6499],
        [lng + 0.0002, 14.6501],
        [lng, 14.6501],
        [lng, 14.6499],
      ],
    ],
  },
});
/** A road running east along 14.65°, a vertex every 0.001° (about 108 m). */
const road = (fromLng, toLng) => {
  const out = [];
  for (let lng = fromLng; lng <= toLng + 1e-9; lng += 0.001)
    out.push([Number(lng.toFixed(6)), 14.65]);
  return out;
};
const near = (a, b, m = 1) =>
  assert.ok(haversine(a, b) < m, `${a} is ${haversine(a, b)} m from ${b}`);

test('a line that passes its tail box and runs on: the End sits at the middle of the pass', () => {
  const line = road(121.0, 121.01);
  near(labelAtBox(line, boxAt('tail', 121.005), 'to'), [121.0051, 14.65]);
});

test('a line that starts before its head box: the Start sits at the middle of its first pass', () => {
  const line = road(121.0, 121.01);
  near(labelAtBox(line, boxAt('head', 121.003), 'from'), [121.0031, 14.65]);
});

test('a box the line passes twice: the End on the last pass, the Start on the first', () => {
  // East along 14.65°, up a side street, and back west along 14.651°: a tall box spans both.
  const back = road(121.0, 121.008)
    .reverse()
    .map(([lng]) => [lng, 14.651]);
  const line = [...road(121.0, 121.008), ...back];
  const tall = {
    id: 'twice',
    area: {
      type: 'Polygon',
      coordinates: [
        [
          [121.004, 14.6495],
          [121.0042, 14.6495],
          [121.0042, 14.6515],
          [121.004, 14.6515],
          [121.004, 14.6495],
        ],
      ],
    },
  };
  near(labelAtBox(line, tall, 'from'), [121.0041, 14.65]);
  near(labelAtBox(line, tall, 'to'), [121.0041, 14.651]);
});

test('a line whose tail box is its last box, and that stops in it: the End stays at the line’s last point', () => {
  const line = road(121.0, 121.0051);
  const last = line[line.length - 1];
  assert.deepEqual(
    labelAtBox([...line, [121.0051, 14.65]], boxAt('tail', 121.005), 'to'),
    [121.0051, 14.65],
  );
  assert.deepEqual(labelAtBox(line, boxAt('tail', 121.005), 'to'), last);
});

test('a line that starts in its head box: the Start stays at the line’s first point', () => {
  const line = [[121.0051, 14.65], ...road(121.006, 121.01)];
  assert.deepEqual(labelAtBox(line, boxAt('head', 121.005), 'from'), line[0]);
});

test('a line that never passes its box, or has none to pass: the label stays at the line’s end', () => {
  const line = road(121.0, 121.01);
  const missed = boxAt('elsewhere', 121.02);
  assert.deepEqual(labelAtBox(line, missed, 'to'), line[line.length - 1]);
  assert.deepEqual(labelAtBox(line, missed, 'from'), line[0]);
  assert.deepEqual(labelAtBox(line, undefined, 'to'), line[line.length - 1]);
  assert.deepEqual(labelAtBox(line, { ...missed, area: null }, 'from'), line[0]);
});

/** A ride's pale as useRideTo cuts it: the way before the ride and the rest after it, in travel order. */
const cut = (line, fromIndex, toIndex) =>
  [line.slice(0, fromIndex + 1), line.slice(toIndex)].filter((l) => l.length > 1);

test('with no ride, or a start alone, each end is drawn at its label', () => {
  const line = road(121.0, 121.01);
  const labels = { from: line[2], to: line[7] };
  assert.equal(endDrawnAt(line, 'to', labels.to, undefined), labels.to);
  assert.equal(endDrawnAt(line, 'from', labels.from, undefined), labels.from);
  // A start picked alone draws the whole line pale: the ends on it, at their labels.
  assert.equal(endDrawnAt(line, 'to', labels.to, [line]), labels.to);
  assert.equal(endDrawnAt(line, 'from', labels.from, [line]), labels.from);
  // No label: the line's own ends.
  assert.equal(endDrawnAt(line, 'to', undefined, undefined), line[line.length - 1]);
});

test('a ride that stops before the tail box, or starts after the head box: the route’s end sits at its box, on the pale', () => {
  const line = road(121.0, 121.01);
  const pale = cut(line, 4, 5);
  assert.equal(endDrawnAt(line, 'to', line[8], pale), line[8]);
  assert.equal(endDrawnAt(line, 'from', line[1], pale), line[1]);
});

test('a ride whose picked end is past the tail box: its own End is the pick, and the route’s tail stays at the line’s last point, on the pale', () => {
  const line = road(121.0, 121.01);
  // Tail box at vertex 6, the ride picked from 2 to 8.
  const pale = cut(line, 2, 8);
  assert.equal(endDrawnAt(line, 'to', line[6], pale), line[line.length - 1]);
  // A start picked before the head box: the head stays at the line's first point.
  assert.equal(endDrawnAt(line, 'from', line[4], pale), line[0]);
});

test('a ride on to the trip’s own end: its End at the tail box, unless the box is behind its start', () => {
  const line = road(121.0, 121.01);
  // Started at 3 and ridden on to the trip's end: the tail box at 8 is on the ride.
  const onward = cut(line, 3, line.length - 1);
  assert.equal(endDrawnAt(line, 'to', line[8], onward), line[8]);
  // Started at 9, past the tail box at 8: the ride's own end is the line's.
  const pastIt = cut(line, 9, line.length - 1);
  assert.equal(endDrawnAt(line, 'to', line[8], pastIt), line[line.length - 1]);
  // An end picked with no start: the ride leaves from the head box, unless the end is before it.
  assert.equal(endDrawnAt(line, 'from', line[2], cut(line, 0, 6)), line[2]);
  assert.equal(endDrawnAt(line, 'from', line[2], cut(line, 0, 1)), line[0]);
});

/** A committed file under public/data/, as JSON. */
const publicData = (path) =>
  JSON.parse(readFileSync(new URL(`../../public/data/${path}`, import.meta.url), 'utf8'));

/** The committed map as the app reads it. */
const published = () => readIndexFile(publicData('index.v6.json'), 'index.v6.json');

/** The published direction of that name with its full line (lines/), its labels and its boxes. */
const onTheMap = (map, name) => {
  const indexed = map.directions.find((d) => d.name === name);
  assert.ok(indexed, `${name} is on the published map`);
  const v = { ...indexed, shape: readLineFile(publicData(`lines/${indexed.id}.json`), indexed.id) };
  const box = (id) => map.hotspots.find((s) => s.id === id);
  const ends = v.reversed
    ? { from: box(v.route.tailHotspotId), to: box(v.route.headHotspotId) }
    : { from: box(v.route.headHotspotId), to: box(v.route.tailHotspotId) };
  return { v, line: travelLine(v, map.hotspots), labels: endLabelsAt(v, map.hotspots), ends };
};

test('the published map: Novaliches → Philcoa ends at the Philcoa box on Commonwealth, not round the circle at Old Capitol', () => {
  const map = published();
  const { line, labels, ends } = onTheMap(map, 'Novaliches → Philcoa');
  assert.equal(ends.to.name, 'Philcoa');
  assert.ok(distanceToRingM(labels.to, hotspotRing(ends.to)) <= 5, 'on the Philcoa box');

  const beforeTheEnd = lineLength(line) - metresAlong(line, labels.to);
  assert.ok(beforeTheEnd > 1900 && beforeTheEnd < 2200, `${beforeTheEnd} m before the line ends`);
});

test('the published map: Phase 1 → Philcoa starts at its own Phase 1 box, about 3 km along its line', () => {
  const { line, labels, ends } = onTheMap(published(), 'Phase 1 → Philcoa');
  assert.ok(distanceToRingM(labels.from, hotspotRing(ends.from)) <= 5, 'on the Phase 1 box');
  const along = metresAlong(line, labels.from);
  assert.ok(along > 2900 && along < 3200, `${along} m along the line`);
});

test('the published map: Ortigas Ave. → Philcoa stops in its tail box, and Philcoa → Ortigas Ave. never reaches its own', () => {
  const map = published();
  const into = onTheMap(map, 'Ortigas Ave. → Philcoa');
  assert.deepEqual(into.labels.to, into.line[into.line.length - 1]);
  const away = onTheMap(map, 'Philcoa → Ortigas Ave.');
  assert.deepEqual(away.labels.to, away.line[away.line.length - 1]);
});
