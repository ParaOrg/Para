// A route opened from Routes near (src/features/routes/model/board-split.ts, walk-to-board.ts,
// nearby-from.ts): the walk starts where the list was measured from, the commuter or the middle in
// sight; it is told in whole minutes at WALK_M_PER_MIN; and the direction's line splits at the
// place it is boarded, the way ahead and the way behind, Vice Versa's the other way round.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/route-from-you-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { boardSplit } from '../../src/features/routes/model/board-split.ts';
import { nearbyPoint } from '../../src/features/routes/model/nearby-from.ts';
import {
  WALK_M_PER_MIN,
  walkLine,
  walkMinutes,
  walkTimeWords,
} from '../../src/features/routes/model/walk-to-board.ts';
import { haversine, lineLength } from '../../src/shared/utils/geo.ts';

const COMMUTER = [121.0, 14.6];
const MIDDLE = [121.01, 14.61];

test('the start is the commuter while the list is measured from them', () => {
  assert.deepEqual(nearbyPoint('commuter', COMMUTER, null), { from: 'commuter', at: COMMUTER });
  assert.deepEqual(nearbyPoint('commuter', COMMUTER, MIDDLE), { from: 'commuter', at: COMMUTER });
});

test('the start is the middle in sight once the map was moved and came to rest', () => {
  assert.deepEqual(nearbyPoint('middle', COMMUTER, MIDDLE), { from: 'middle', at: MIDDLE });
  assert.deepEqual(nearbyPoint('middle', null, MIDDLE), { from: 'middle', at: MIDDLE });
});

test('moved but not yet at rest: still the commuter, else nothing to start from', () => {
  assert.deepEqual(nearbyPoint('middle', COMMUTER, null), { from: 'commuter', at: COMMUTER });
  assert.deepEqual(nearbyPoint('middle', null, null), { from: 'middle', at: null });
  assert.deepEqual(nearbyPoint(null, null, null), { from: null, at: null });
});

test('the walk is a straight line from the start to where the route is boarded, for now', () => {
  const board = [121.0, 14.603];
  assert.deepEqual(walkLine(COMMUTER, board), [COMMUTER, board]);
});

test('the walk is told in whole minutes at 80 m a minute, never under one', () => {
  assert.equal(WALK_M_PER_MIN, 80);
  const north = (m) => [COMMUTER, [121.0, 14.6 + m / 111_195]];
  assert.equal(walkMinutes(north(320)), 4);
  assert.equal(walkMinutes(north(400)), 5);
  assert.equal(walkMinutes(north(100)), 1);
  assert.equal(walkMinutes(north(0)), 1);
  assert.equal(walkTimeWords(4), '4 min walk');
});

// A route from Head (0°) to Tail (0.05°) along the equator, with a hintuan box every 0.01°.
const pt = (lng) => ({ type: 'Point', coordinates: [lng, 0] });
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
const box = (id, lng, informal) => ({
  id,
  kind: 'hintuan',
  name: informal,
  informal,
  aliases: [],
  point: pt(lng),
  area: ringAt(lng),
  createdAt: '2026-12-18T00:00:00Z',
});
const HOTSPOTS = [
  { id: 'h', kind: 'terminal', name: 'Head', informal: null, aliases: [], point: pt(0) },
  { id: 't', kind: 'terminal', name: 'Tail', informal: null, aliases: [], point: pt(0.05) },
  box('a', 0.01, 'Amparo'),
  box('b', 0.02, 'Bestlink'),
  box('c', 0.03, 'Camarin'),
];
const LINE = [0, 0.01, 0.02, 0.03, 0.04, 0.05].map((lng) => [lng, 0]);
const direction = (id, coordinates, reversed = false) => ({
  id,
  routeId: 'r',
  reversed,
  route: { headHotspotId: 'h', tailHotspotId: 't', routeCode: null },
  shape: { type: 'LineString', coordinates },
});
const there = direction('there', LINE);
const back = direction('back', [...LINE].reverse(), true);
const near = (a, b, tolerance = 30) => Math.abs(a - b) < tolerance;

test('a direction splits where it is boarded: behind up to there, ahead from there on', () => {
  const split = boardSplit(there, HOTSPOTS, 'b');
  assert.ok(split);
  assert.ok(near(split.at[0], 0.02, 0.0005), `boarded at ${split.at}`);
  assert.deepEqual(split.behind[0], LINE[0], 'behind starts where the direction leaves');
  assert.deepEqual(split.behind.at(-1), split.at, 'and meets the place boarded');
  assert.deepEqual(split.ahead[0], split.at, 'ahead leaves from it');
  assert.deepEqual(split.ahead.at(-1), LINE.at(-1), 'to where the direction goes');
  const whole = lineLength(LINE);
  assert.ok(near(lineLength(split.behind) + lineLength(split.ahead), whole, 1));
});

test('Vice Versa: the other direction at the same place has its ahead where this one was behind', () => {
  const thisWay = boardSplit(there, HOTSPOTS, 'a');
  const otherWay = boardSplit(back, HOTSPOTS, 'a');
  assert.ok(thisWay && otherWay);
  assert.ok(haversine(thisWay.at, otherWay.at) < 50, 'boarded at the same place');
  assert.ok(near(lineLength(otherWay.ahead), lineLength(thisWay.behind), 50));
  assert.ok(near(lineLength(otherWay.behind), lineLength(thisWay.ahead), 50));
  assert.deepEqual(otherWay.ahead.at(-1), LINE[0], 'it goes back to the head');
});

test('boarded where the direction leaves: all of it ahead, nothing behind', () => {
  const split = boardSplit(there, HOTSPOTS, 'h');
  assert.ok(split);
  assert.ok(lineLength(split.behind) < 1, `${lineLength(split.behind)} m behind`);
  assert.ok(near(lineLength(split.ahead), lineLength(LINE), 1));
});

test('a place it does not pass splits it at the point of the line nearest the place', () => {
  const off = {
    ...box('off', 0.025, 'Elsewhere'),
    point: { type: 'Point', coordinates: [0.025, 0.001] },
  };
  const split = boardSplit(there, [...HOTSPOTS, off], 'off');
  assert.ok(split);
  assert.ok(near(split.at[0], 0.025, 0.0001) && near(split.at[1], 0, 0.0001), `${split.at}`);
});

test('no such place, or no line: no split', () => {
  assert.equal(boardSplit(there, HOTSPOTS, 'nowhere'), null);
  assert.equal(boardSplit(direction('none', []), HOTSPOTS, 'a'), null);
});
