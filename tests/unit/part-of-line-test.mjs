// Taking a part of a recording's ride: where its two ends may go, what of the
// ride is in it, and where a press beside the line falls along it.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/part-of-line-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  canTakePart,
  endLimits,
  isInPart,
  metresAfterKey,
  onStep,
  partMetres,
  withEnd,
} from '../../src/features/studio/strip/part-range.ts';
import { metresNear } from '../../src/features/studio/strip/metres-near.ts';
import {
  alongTheWay,
  canDrawHintuan,
} from '../../src/features/studio/contributors/along-the-way.ts';
import { lineOffer } from '../../src/features/studio/contributors/line-offer.ts';
import { gapsOf } from '../../src/features/studio/contributors/recording-gaps.ts';
import { stretchesOf } from '../../src/features/studio/contributors/recording-stretches.ts';
import { partOffer } from '../../src/features/studio/contributors/use-taken-part.ts';
import { metresOfWay, rideMarks } from '../../src/features/studio/contributors/way-metres.ts';

import { T0 } from './fixtures/contribution-ride.mjs';

const TOTAL = 10_230;
const whole = { fromM: 0, toM: TOTAL };

test('an end stops at its own end of the line, and never passes it', () => {
  assert.deepEqual(withEnd(whole, 'from', -400, TOTAL), whole);
  assert.deepEqual(withEnd(whole, 'to', 99_000, TOTAL), whole);
});

test('the two ends stay 200 m apart, whichever of them moves', () => {
  const part = { fromM: 2_000, toM: 5_000 };
  assert.deepEqual(withEnd(part, 'from', 4_900, TOTAL), { fromM: 4_800, toM: 5_000 });
  assert.deepEqual(withEnd(part, 'to', 1_000, TOTAL), { fromM: 2_000, toM: 2_200 });
  assert.deepEqual(endLimits(part, 'from', TOTAL), [0, 4_800]);
  assert.deepEqual(endLimits(part, 'to', TOTAL), [2_200, TOTAL]);
  assert.equal(partMetres(withEnd(part, 'to', 0, TOTAL)), 200);
});

test('a ride under 200 m has no part to take, and one of exactly 200 m its whole', () => {
  assert.equal(canTakePart(199.9), false);
  assert.equal(canTakePart(200), true);
  assert.deepEqual(withEnd({ fromM: 0, toM: 200 }, 'from', 50, 200), { fromM: 0, toM: 200 });
});

test('an arrow key moves an end 50 m, a page key 500 m, Home and End to the line’s own ends', () => {
  assert.equal(metresAfterKey('ArrowRight', 2_600, TOTAL), 2_650);
  assert.equal(metresAfterKey('ArrowUp', 2_600, TOTAL), 2_650);
  assert.equal(metresAfterKey('ArrowLeft', 2_600, TOTAL), 2_550);
  assert.equal(metresAfterKey('ArrowDown', 2_600, TOTAL), 2_550);
  assert.equal(metresAfterKey('PageDown', 2_600, TOTAL), 2_100);
  assert.equal(metresAfterKey('Home', 2_600, TOTAL), 0);
  assert.equal(metresAfterKey('End', 2_600, TOTAL), TOTAL);
  assert.equal(metresAfterKey('Tab', 2_600, TOTAL), null);
});

test('a drag rests on every 50 m, and on the line’s end though it is no whole step', () => {
  assert.equal(onStep(2_612, TOTAL), 2_600);
  assert.equal(onStep(2_630, TOTAL), 2_650);
  assert.equal(onStep(10_224, TOTAL), TOTAL);
  assert.equal(onStep(10_205, TOTAL), 10_200);
});

test('what stands on an end of the part is in it', () => {
  const part = { fromM: 2_000, toM: 5_000 };
  assert.deepEqual(
    [1_999, 2_000, 3_500, 5_000, 5_001].map((metres) => isInPart(metres, part)),
    [false, true, true, true, false],
  );
});

// About 1,111 m of latitude for each hundredth of a degree.
const NORTH = [
  [121, 14.6],
  [121, 14.62],
];
const near = (actual, expected, slack = 10) =>
  assert.ok(Math.abs(actual - expected) < slack, `${actual} is not about ${expected}`);

test('a point beside the line falls on the nearest place along it, and past an end on that end', () => {
  near(metresNear(NORTH, [121.001, 14.61], 0, 0), 1_112);
  near(metresNear(NORTH, [121, 14.7], 0, 0), 2_224);
  assert.equal(metresNear(NORTH, [121, 14.5], 900, 0), 0);
});

test('on a road ridden out and back, a drag stays on the way it was on', () => {
  const outAndBack = [...NORTH, [121.0001, 14.6]];
  const point = [121.0001, 14.61];
  near(metresNear(outAndBack, point, 1_000, 30), 1_112);
  near(metresNear(outAndBack, point, 3_400, 30), 3_336);
});

test('a drag that goes far in one go ends where it was let go, not short of it', () => {
  // A corner every 111 m, as a trail has, and as many metres to a finger's width as on a far map.
  const road = Array.from({ length: 101 }, (_, i) => [121, 14.6 + i * 0.001]);
  near(metresNear(road, [121.0002, 14.67], 8_450, 900), 7_784);
  near(metresNear(road, [121.0002, 14.67], 0, 900), 7_784);
  // A little back, from a corner: it follows, though the corner is within a finger's width.
  near(metresNear(road, [121, 14.6495], 5_560, 900), 5_504);
});

test('as far in one go on a road ridden out and back, it stays on the way it was on', () => {
  const out = Array.from({ length: 51 }, (_, i) => [121, 14.6 + i * 0.001]);
  const back = out.map(([lng, lat]) => [lng + 0.0001, lat]).reverse();
  const point = [121.0001, 14.61];
  near(metresNear([...out, ...back], point, 4_000, 30), 1_112);
  near(metresNear([...out, ...back], point, 10_900, 30), 10_019);
  // Another road is the nearest by more than that: nobody means the way it was on.
  near(metresNear([...out, ...back], [121.001, 14.61], 4_000, 5), 10_019);
});

const s = (seconds) => T0 + seconds * 1000;
const fix = (seconds, lat) => ({ time: s(seconds), at: [121, lat], accuracyM: 6 });
/** Ten minutes: two walked, then eight ridden at an even pace up one road. */
const trail = [
  fix(0, 14.6),
  fix(60, 14.6005),
  fix(120, 14.601),
  ...Array.from({ length: 16 }, (_, i) => fix(150 + i * 30, 14.602 + i * 0.001)),
];
const recording = { id: 'a', startedAt: T0, endedAt: s(600), distanceM: 1_900, lostSeconds: 0 };
const detail = {
  isAvailable: true,
  trail,
  parts: [
    { mode: 'walk', from: T0, to: s(120) },
    { mode: 'ride', from: s(120), to: s(600) },
  ],
  marks: [
    { at: s(60), note: 'On foot' },
    { at: s(180), note: 'First' },
    { at: s(480), note: null },
  ],
  hintos: [{ seq: 0, startedAt: s(330), seconds: 90, at: [121, 14.608] }],
};
const stretches = stretchesOf(recording, detail);
const way = alongTheWay(recording, detail);
const offer = partOffer(lineOffer(recording, stretches));

test('what was flagged while walking is in no part, though the ride begins beside it', () => {
  const marks = rideMarks(way, offer, detail);
  assert.deepEqual(
    marks.map(({ kind }) => kind),
    ['flag', 'hinto', 'flag'],
  );
  // The ride starts at 14.601, and each hundredth of a degree is 1,112 m.
  near(marks[0].metres, 222);
  near(marks[1].metres, 778);
  near(marks[2].metres, 1_334);
});

test('the stops and hintos in a part are counted as its ends move', () => {
  const marks = rideMarks(way, offer, detail);
  const counted = (part) =>
    marks.filter(({ metres }) => isInPart(metres, part)).map(({ kind }) => kind);
  assert.deepEqual(counted({ fromM: 0, toM: offer.metres }), ['flag', 'hinto', 'flag']);
  assert.deepEqual(counted({ fromM: 300, toM: offer.metres }), ['hinto', 'flag']);
  assert.deepEqual(counted({ fromM: 300, toM: 900 }), ['hinto']);
  assert.deepEqual(counted({ fromM: 300, toM: 700 }), []);
});

test('each thing is as far along as was walked and ridden before it', () => {
  const metres = metresOfWay(way, stretches, detail);
  const along = way.map(({ key }) => metres.get(key));
  near(along[0], 0);
  near(along[1], 56);
  near(along[2], 333);
  near(along.at(-1), 1_890);
});

test('a hintuan is drawn from a stop or hinto made while riding, and from nothing walked', () => {
  assert.deepEqual(
    way.map((place) => [place.kind, canDrawHintuan(place)]),
    [
      ['start', false],
      ['flag', false],
      ['flag', true],
      ['hinto', true],
      ['flag', true],
      ['end', false],
    ],
  );
});

test('no part is offered of a line whose trail never said what was walked, nor of one too short', () => {
  const known = lineOffer(recording, stretches);
  assert.equal(partOffer({ ...known, ride: null }), null);
  assert.equal(partOffer({ ...known, metres: 150 }), null);
  assert.equal(partOffer({ kind: 'rides' }), null);
});

test('the longest breaks in the trail are lost signal, up to what the phone counted lost', () => {
  const broken = [0, 30, 120, 480, 540, 600].map((t, i) => fix(t, 14.6 + i / 1000));
  const lost = (lostSeconds) => gapsOf({ ...recording, lostSeconds }, broken);
  assert.deepEqual(lost(0), []);
  // Six minutes is more than was lost, so it is the contributor's own pause.
  assert.deepEqual(lost(90), [{ from: s(30), to: s(120) }]);
  assert.deepEqual(lost(450), [
    { from: s(30), to: s(120) },
    { from: s(120), to: s(480) },
  ]);
  assert.deepEqual(gapsOf({ ...recording, lostSeconds: 90 }, []), []);
});
