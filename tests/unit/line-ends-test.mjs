// Where a drawn line starts and ends, for the points list and the marks on the map
// (src/features/studio/panels/line-ends.ts): the places a save writes at each, which are certain
// and which still a guess, whether the line has reached its end, and which way round it is read.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/line-ends-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineEnds } from '../../src/features/studio/panels/line-ends.ts';
import { groupPlaces } from '../../src/features/studio/panels/places.ts';

/** A terminal at [lng, 14.7]: sample data, shaped like the hotspot rows. */
const terminal = (name, lng) => ({
  id: name.toLowerCase(),
  kind: 'terminal',
  name,
  informal: null,
  aliases: [],
  point: { type: 'Point', coordinates: [lng, 14.7] },
});
const TALA = terminal('Tala', 121.0);
const FAIRVIEW = terminal('Fairview', 121.1);
const at = (lng) => [lng, 14.7];
/** Tala to Fairview, saved: its head is Tala. */
const ROUTE = { headHotspotId: TALA.id, tailHotspotId: FAIRVIEW.id };

/** The ends of a new route's line, unless the test says otherwise. */
const endsOf = (line, given = {}) =>
  lineEnds({
    places: groupPlaces([TALA, FAIRVIEW]),
    hotspots: [TALA, FAIRVIEW],
    directions: [],
    line,
    picked: { start: null, end: null },
    route: null,
    isReversed: false,
    isEdit: false,
    isWhole: false,
    ...given,
  });

test('with nothing drawn, neither end has a place', () => {
  const ends = endsOf([]);
  assert.deepEqual([ends.start.boxId, ends.end.boxId], ['', '']);
  assert.equal(ends.isEndReached, false);
  assert.equal(ends.start.isSettled || ends.end.isSettled, false);
});

test('a line on its way knows where it starts, and only guesses where it ends', () => {
  const ends = endsOf([at(121.0005), at(121.06)]);
  assert.equal(ends.start.box, TALA);
  assert.equal(ends.start.isSettled, true);
  // Fairview is the nearest place, 4 km off: what a save would write, still to be settled.
  assert.equal(ends.end.box, FAIRVIEW);
  assert.equal(ends.end.isSettled, false);
  assert.equal(ends.isEndReached, false);
});

test('a line ends at B once its last point stands at the place, or the place is picked', () => {
  assert.equal(endsOf([at(121.0), at(121.0995)]).isEndReached, true);
  const picked = endsOf([at(121.0), at(121.06)], { picked: { start: null, end: FAIRVIEW.id } });
  assert.equal(picked.isEndReached, true);
  assert.equal(picked.end.isSettled, true);
});

test("a line laid out whole, and a saved direction's, end at their last point", () => {
  const line = [at(121.0), at(121.06)];
  assert.equal(endsOf(line, { isWhole: true }).isEndReached, true);
  assert.equal(endsOf(line, { route: ROUTE, isEdit: true }).isEndReached, true);
  // One point is where it starts, not both ends.
  assert.equal(endsOf([at(121.0)], { isWhole: true }).isEndReached, false);
});

test('a return trip leaves from the tail, on its route’s own ends', () => {
  const ends = endsOf([at(121.099), at(121.05)], { route: ROUTE, isReversed: true });
  assert.equal(ends.start.box, FAIRVIEW);
  assert.equal(ends.end.box, TALA);
  assert.equal(ends.isFromTail, true);
  assert.equal(ends.isBackward, false);
  assert.equal(ends.start.isSettled && ends.end.isSettled, true);
});

test("a line drawn from the far end is read the jeeps' way round", () => {
  // Stored from Fairview to Tala, for the direction that runs from Tala.
  const line = [at(121.099), at(121.05), at(121.001)];
  const ends = endsOf(line, { route: ROUTE, isEdit: true });
  assert.equal(ends.isBackward, true);
  assert.deepEqual(ends.start.at, at(121.001));
  assert.deepEqual(ends.end.at, at(121.099));
  // Drawn as it runs, it is read as it is stored.
  assert.equal(endsOf(line.toReversed(), { route: ROUTE, isEdit: true }).isBackward, false);
});

test('picking another place renames an end and never turns the line round', () => {
  const line = [at(121.001), at(121.099)];
  const ends = endsOf(line, {
    route: ROUTE,
    isEdit: true,
    picked: { start: FAIRVIEW.id, end: null },
  });
  assert.equal(ends.start.box, FAIRVIEW);
  assert.equal(ends.isBackward, false);
});
