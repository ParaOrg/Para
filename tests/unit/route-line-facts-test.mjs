// The route line detail's facts and stops (src/features/studio/panels/route-line-facts.ts): a
// loop's tip listed once, not as two stops of the same name, its length, fare and vehicle, and the
// line that says what it is.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/route-line-facts-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  aboutLine,
  routeFacts,
  routeStatus,
  routeStops,
} from '../../src/features/studio/panels/route-line-facts.ts';

const row = (id, label) => ({ id, label, kind: 'hintuan' });
/** No hintuan past either end. */
const NO_ROWS = { before: [], after: [] };

test('a route lists its start, its hintuans and its end, in order', () => {
  const timeline = {
    from: row('a', 'Tala'),
    between: [row('b', 'Kanlaon')],
    to: row('c', 'SM'),
    ...NO_ROWS,
  };
  assert.deepEqual(
    routeStops(timeline, false).map((r) => r.label),
    ['Tala', 'Kanlaon', 'SM'],
  );
});

test('a loop lists its tip once: it leaves from it and comes back to it', () => {
  const tip = row('a', 'Cubao');
  const timeline = {
    from: tip,
    between: [row('b', 'Kamuning'), row('c', 'Kalayaan')],
    to: tip,
    ...NO_ROWS,
  };
  assert.deepEqual(
    routeStops(timeline, true).map((r) => r.label),
    ['Cubao', 'Kamuning', 'Kalayaan'],
  );
});

test('no stops yet: an empty list', () => {
  assert.deepEqual(routeStops({ from: null, between: [], to: null, ...NO_ROWS }, false), []);
});

test('the hintuans past its ends: above the Start and under the End, each marked', () => {
  const timeline = {
    from: row('a', 'Novaliches'),
    between: [row('b', 'Bayan')],
    to: row('c', 'Philcoa'),
    before: [row('p', 'Jordan Plains')],
    after: [row('q', 'Quezon City Hall')],
  };
  assert.deepEqual(
    routeStops(timeline, false).map((r) => [r.label, r.beyond ?? null]),
    [
      ['Jordan Plains', 'start'],
      ['Novaliches', null],
      ['Bayan', null],
      ['Philcoa', null],
      ['Quezon City Hall', 'end'],
    ],
  );
});

const DIRECTION = {
  id: 'd1',
  routeId: 'r1',
  reversed: false,
  name: 'Tala → SM Fairview',
  metres: 11_300,
  shape: {
    type: 'LineString',
    coordinates: [
      [121.0, 14.7],
      [121.05, 14.72],
    ],
  },
  route: { mode: 'jeepney', via: 'Maligaya', isLoop: false },
};
/** A whole ride the length of the direction's own line: nothing before the Start or after the End. */
const WHOLE_LINE = { fromM: 0, toM: 0, lineM: 0 };
const TIMELINE = {
  from: row('a', 'Tala'),
  between: [row('b', 'Kanlaon')],
  to: row('c', 'SM'),
  ...NO_ROWS,
  span: WHOLE_LINE,
};
const factsOf = (direction, timeline = TIMELINE) => routeFacts(direction, [direction], timeline);

test('the facts: the length, the regular fare, what rides it as the public map says it, the stops', () => {
  const { fare, ...facts } = factsOf(DIRECTION);
  assert.deepEqual(facts, { distance: '11.3 km', mode: 'Jeep', stops: 3, isLoop: false });
  assert.match(fare, /^₱\d/);
});

test('the distance and the fare run from the Start to the End', () => {
  // Measured on a 10 km line: 1.3 km of it before the Start, 1 km after the End.
  const span = { fromM: 1_300, toM: 9_000, lineM: 10_000 };
  const cut = factsOf(DIRECTION, { ...TIMELINE, span });
  assert.equal(cut.distance, '9.0 km', 'the index’s 11.3 km, less 2.3 km');
  assert.notEqual(cut.fare, factsOf(DIRECTION).fare);
});

test('a mode with no vehicle of its own keeps the studio word, and one not known is left unsaid', () => {
  const riding = (mode) => ({ ...DIRECTION, route: { ...DIRECTION.route, mode } });
  assert.equal(factsOf(riding('p2p')).mode, 'P2P bus');
  assert.equal(factsOf(riding(null)).mode, undefined);
  assert.equal(factsOf(riding(null)).fare, undefined);
});

test('what a route is, in a line: its vehicle, its via, and that a loop goes round', () => {
  assert.equal(aboutLine(DIRECTION), 'Jeep · via Maligaya');
  const loop = { ...DIRECTION, route: { ...DIRECTION.route, via: null, isLoop: true } };
  assert.equal(aboutLine(loop), 'Jeep · goes round, one direction');
});

test('Status: a draft only, or a stored draft, is Draft; none is Published; unread is unknown', () => {
  assert.equal(routeStatus(true, undefined), 'draft');
  assert.equal(routeStatus(false, true), 'draft');
  assert.equal(routeStatus(false, false), 'published');
  assert.equal(routeStatus(false, undefined), 'unknown');
});
