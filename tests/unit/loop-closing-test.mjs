// Closing the loop (src/features/studio/drawing/loop-closing.ts): the other way's two ends, how far
// a drawn line is from joining, and the line of the route's other way. And when a new route may
// close on its own first point (use-loop-closing.ts): as drawn, or after it followed a saved line,
// but not when it is drawn up to the end Extend kept, which is on another line.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/loop-closing-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createElement as h } from 'react';

import { haversine } from '../../src/shared/utils/geo.ts';
import {
  LOOP_GAP_M,
  loopClosingPoint,
  loopGaps,
  loopNotices,
  openGaps,
  outboundFor,
  returnTripNotices,
  returnTripStart,
} from '../../src/features/studio/drawing/loop-closing.ts';
import {
  isBackNearStart,
  whyCannotCloseLoop,
} from '../../src/features/studio/drawing/close-ikot.ts';
import { useLoopClosing } from '../../src/features/studio/drawing/use-loop-closing.ts';
import { outboundFeatures } from '../../src/features/studio/drawing/outbound-layers.ts';
import { otherWayName } from '../../src/features/studio/panels/direction-tabs.ts';
import { returnTripNotes } from '../../src/features/studio/panels/return-trip-notes.ts';

/** A point `east` metres east and `north` metres north of Tala. */
const at = (east = 0, north = 0) => [121.04 + east / 107_500, 14.7 + north / 111_195];
const OUTBOUND = [at(0, 0), at(500, 0), at(500, 400), at(900, 400)];
const START = OUTBOUND[0];
const END = OUTBOUND[3];

test("the outbound's last point is where a return trip's start gap is measured from, and its first where it closes", () => {
  assert.deepEqual(returnTripStart(OUTBOUND), END);
  assert.deepEqual(loopClosingPoint(OUTBOUND), START);
});

test('the points are copies: dragging the drawn point cannot move the saved line', () => {
  assert.notEqual(returnTripStart(OUTBOUND), OUTBOUND[3]);
  assert.notEqual(loopClosingPoint(OUTBOUND), OUTBOUND[0]);
});

test('a line with fewer than two points has no ends to join', () => {
  assert.equal(returnTripStart([]), null);
  assert.equal(loopClosingPoint([]), null);
  assert.equal(returnTripStart([START]), null);
  assert.equal(loopClosingPoint([START]), null);
  assert.deepEqual(loopGaps([START], [at(5)]), { startM: null, endM: null });
});

test('the gap is measured in metres from each end to where the loop joins', () => {
  const drawn = [at(900, 400 + 30), at(600, 800), at(0, 120)];
  const { startM, endM } = loopGaps(OUTBOUND, drawn);
  assert.ok(Math.abs(startM - 30) < 0.5, `${startM}`);
  assert.ok(Math.abs(endM - 120) < 0.5, `${endM}`);
  assert.ok(Math.abs(startM - haversine(drawn[0], END)) < 1e-9);
});

test('a return trip of one point has a start gap and no end gap', () => {
  const lone = [at(900, 400 + 60)];
  const { startM, endM } = loopGaps(OUTBOUND, lone);
  assert.ok(Math.abs(startM - 60) < 0.5);
  assert.equal(endM, null);
  assert.deepEqual(loopNotices(OUTBOUND, lone, 'Eastbound'), [
    `This line starts ${Math.round(startM)} m from where Eastbound ends.`,
  ]);
  assert.deepEqual(loopGaps(OUTBOUND, []), { startM: null, endM: null });
});

test('a gap over 15 m is said, 15 m and under is not', () => {
  assert.equal(LOOP_GAP_M, 15);
  const far = (m) => [at(900, 400 + m), at(0, m)];
  assert.deepEqual(loopNotices(OUTBOUND, far(14.9), 'Eastbound'), []);
  assert.equal(loopNotices(OUTBOUND, far(15.1), 'Eastbound').length, 2);
  // Exactly the limit is not over it (the metre figures are measured, so allow a hair).
  const exactly = [at(900, 400), at(0, 0)];
  assert.deepEqual(loopNotices(OUTBOUND, exactly, 'Eastbound'), []);
});

const hotspot = (id, point) => ({ id, point: { type: 'Point', coordinates: point } });
const HEAD = hotspot('head', START);
const TAIL = hotspot('tail', at(900, 400));
const row = (id, reversed, coordinates) => ({
  id,
  routeId: 'r1',
  reversed,
  shape: coordinates ? { type: 'LineString', coordinates } : null,
  route: { id: 'r1', headHotspotId: 'head', tailHotspotId: 'tail' },
});

test("the outbound is the route's drawn direction, never the empty slot", () => {
  const directions = [row('slot', true, null), row('out', false, OUTBOUND)];
  assert.deepEqual(outboundFor(directions, 'r1', [HEAD, TAIL]), OUTBOUND);
  assert.equal(outboundFor([row('slot', true, null)], 'r1', [HEAD, TAIL]), null);
  assert.equal(outboundFor(directions, 'other', [HEAD, TAIL]), null);
});

test('a line stored the other way round is read in travel order', () => {
  const stored = [...OUTBOUND].reverse();
  const line = outboundFor([row('out', false, stored)], 'r1', [HEAD, TAIL]);
  assert.deepEqual(line, OUTBOUND);
});

test("the save panel's notes need the route's other way, and name it by its tab", () => {
  const directions = [row('out', false, OUTBOUND), row('slot', true, null)];
  const open = [END, at(300, 700), at(0, 120)];
  assert.deepEqual(returnTripNotes(directions, 'r1', [HEAD, TAIL], open), [
    'This line ends 120 m from where Eastbound starts.',
  ]);
  assert.deepEqual(returnTripNotes(directions, null, [HEAD, TAIL], open), []);
  assert.deepEqual(returnTripNotes([row('slot', true, null)], 'r1', [HEAD, TAIL], open), []);
  // Drawn into papunta's slot, the other way is pabalik, named by its own tab.
  const first = [row('back', true, [END, at(300, 700), START]), row('slot', false, null)];
  assert.deepEqual(returnTripNotes(first, 'r1', [HEAD, TAIL], [START, at(500, 0), at(900, 460)]), [
    'This line ends 60 m from where Westbound starts.',
  ]);
  // Both ends off: both noted, the drawing rule handed the name it is given.
  assert.deepEqual(
    returnTripNotices(directions, 'r1', [HEAD, TAIL], [at(900, 450), at(0, 120)], 'X'),
    ['This line starts 50 m from where X ends.', 'This line ends 120 m from where X starts.'],
  );
});

test('the other way is named as its tab is: a bound, or the way to where it goes', () => {
  assert.equal(
    otherWayName([row('out', false, OUTBOUND), row('slot', true, null)], 'r1'),
    'Eastbound',
  );
  // A line with no length has no bound: its tab reads "To <destination>".
  const still = { ...row('out', false, [START, START]), name: 'Tala → SM Fairview' };
  assert.equal(otherWayName([still, row('slot', true, null)], 'r1'), 'the way to SM Fairview');
  assert.equal(otherWayName([row('slot', true, null)], 'r1'), 'the other way');
});

test('the faint outbound is its line with a ring at its start and a dot at its end', () => {
  const fc = outboundFeatures(OUTBOUND);
  assert.deepEqual(
    fc.features.map((f) => f.properties.role),
    ['line', 'start', 'end'],
  );
  assert.deepEqual(fc.features[0].geometry.coordinates, OUTBOUND);
  assert.deepEqual(fc.features[1].geometry.coordinates, START);
  assert.deepEqual(fc.features[2].geometry.coordinates, END);
  assert.deepEqual(outboundFeatures(null).features, []);
  assert.deepEqual(outboundFeatures([START]).features, []);
});

test('a gap is where a drawn end stops short of the other way, its end only once it has one', () => {
  const drawn = [at(900, 580), at(500, 700), at(0, 60)];
  const [start, end] = openGaps(OUTBOUND, drawn);
  assert.deepEqual([start.end, start.from, start.to], ['start', END, drawn[0]]);
  assert.equal(Math.round(start.metres), 180);
  assert.deepEqual([end.end, end.from, end.to], ['end', START, drawn[2]]);
  assert.deepEqual(
    openGaps(OUTBOUND, drawn, false).map((gap) => gap.end),
    ['start'],
  );
  assert.deepEqual(openGaps(OUTBOUND, [END, at(500, 700), START]), []);
});

test('a line is back near its start by its own length, once it has three points', () => {
  const round = [at(0, 0), at(1000, 0), at(1000, 1000), at(0, 1000), at(0, 300)];
  assert.equal(isBackNearStart(round, 3700), true);
  assert.equal(isBackNearStart(round.slice(0, 4), 3000), false, 'a third of its length away');
  assert.equal(isBackNearStart([at(0, 0), at(5, 0)], 5000), false, 'two points go nowhere round');
  assert.equal(isBackNearStart([], 0), false);
});

test('closing the loop says why not: no point yet, or the loop is already closed', () => {
  assert.equal(whyCannotCloseLoop([], START), 'add a point first');
  assert.equal(whyCannotCloseLoop([END, at(300, 700)], START), null);
  assert.equal(whyCannotCloseLoop([END, at(300, 700), START], START), 'the loop is closed');
  // Within a metre is closed; a few metres off is not.
  assert.equal(whyCannotCloseLoop([END, at(0.5, 0)], START), 'the loop is closed');
  assert.equal(whyCannotCloseLoop([END, at(3, 0)], START), null);
});

test('a line that closes on its own first point needs three points first', () => {
  const FIRST = at(0, 0);
  assert.equal(whyCannotCloseLoop([], FIRST, true), 'add a point first');
  // One point is the first itself: it is not "closed", it has not begun.
  assert.equal(whyCannotCloseLoop([FIRST], FIRST, true), 'add 2 more points first');
  assert.equal(whyCannotCloseLoop([FIRST, at(400, 0)], FIRST, true), 'add one more point first');
  assert.equal(whyCannotCloseLoop([FIRST, at(400, 0), at(400, 300)], FIRST, true), null);
  assert.equal(
    whyCannotCloseLoop([FIRST, at(400, 0), at(400, 300), FIRST], FIRST, true),
    'the loop is closed',
  );
  // A return trip is not held to it: two points close it, as before.
  assert.equal(whyCannotCloseLoop([END, at(300, 700)], START), null);
});

// ------------------------------------------------------------ React in Node
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window ??= globalThis;
globalThis.HTMLIFrameElement ??= class {};
const noop = () => {};
const container = {
  nodeType: 1,
  nodeName: 'DIV',
  tagName: 'DIV',
  namespaceURI: 'http://www.w3.org/1999/xhtml',
  addEventListener: noop,
  removeEventListener: noop,
};
const doc = {
  nodeType: 9,
  addEventListener: noop,
  removeEventListener: noop,
  defaultView: globalThis,
  documentElement: container,
  body: container,
  activeElement: null,
};
container.ownerDocument = doc;
globalThis.document ??= doc;
const { createRoot } = await import('react-dom/client');

const POINTS = [
  [121.05, 14.7],
  [121.06, 14.7],
  [121.06, 14.71],
];

/** The plan useLoopClosing gives for a new route's drawing in this state. */
async function planFor({ borrow, hasJoin }) {
  const draw = {
    drawing: true,
    area: null,
    picking: null,
    start: noop,
    addPoint: noop,
    target: { routeId: null, directionId: null },
    controlPoints: POINTS,
    borrow,
    hasJoin: () => hasJoin,
  };
  const out = {};
  function Probe() {
    out.plan = useLoopClosing(null, draw, null, null, [], []);
    return null;
  }
  const root = createRoot({ ...container });
  await act(async () => root.render(h(Probe)));
  await act(async () => root.unmount());
  return out.plan.loop;
}

test('a new route as drawn may close on its own first point, offered as a copy', async () => {
  const loop = await planFor({ borrow: null, hasJoin: false });
  assert.deepEqual(loop, { closeAt: POINTS[0], other: null });
  assert.notEqual(loop.closeAt, POINTS[0], 'a copy, not the stored point');
});

test('after following a saved line, the drawing may still close on its own first point', async () => {
  // Follow (connect) borrows the line's end, but sets no join: new points go on after it.
  const loop = await planFor({ borrow: { directionId: 'saved', part: 'end' }, hasJoin: false });
  assert.deepEqual(loop, { closeAt: POINTS[0], other: null });
});

test('drawn up to the end Extend kept, the line ends on another and is offered no loop', async () => {
  const loop = await planFor({ borrow: { directionId: 'saved', part: 'end' }, hasJoin: true });
  assert.equal(loop, null);
});
