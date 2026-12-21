// The drawing's undo history (src/features/studio/drawing/history.ts): every edit records the
// drawing as it was, Undo writes it back and keeps the drawing it leaves for Redo, and a new edit
// ends what Redo could put back. Each edit here is the pure one useDrawing makes (drawing-edits.ts,
// remove-points.ts, draw-gestures.ts), recorded the way use-history.ts records it, so a round
// trip must give back the very arrays and objects: points, segments, their modes, routed roads
// and curve handles, the join point. use-history.ts writes a step back; regression-gestures
// presses Ctrl+Z and Ctrl+Shift+Z in the studio.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/history-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { rubberBand } from '../../src/features/studio/drawing/draw-gestures.ts';
import { insertInGap, removeAt } from '../../src/features/studio/drawing/drawing-edits.ts';
import {
  HISTORY_LIMIT,
  NO_HISTORY,
  recorded,
  redone,
  undone,
} from '../../src/features/studio/drawing/history.ts';
import { removePoints } from '../../src/features/studio/drawing/remove-points.ts';

const pt = (lng) => [lng, 14.7];
const routed = (a, b) => ({ snap: 'snapped', coordinates: [a, b, [b[0], b[1] + 0.001]] });
const straight = (a, b) => ({ snap: 'freehand', coordinates: [a, b] });
const curve = (a, b) => ({
  snap: 'freehand',
  coordinates: [a, [(a[0] + b[0]) / 2, 14.701], b],
  handles: [
    [a[0], 14.702],
    [b[0], 14.702],
  ],
});

/**
 * A drawing as useDrawing holds it, and its history: `edit` records the drawing as it is, then
 * writes what the edit returns, as every mutator does; `undo` and `redo` step as use-history.ts.
 */
function drawingOf(points, segments, join = null) {
  const d = { points, segments, join, borrow: null, pendingOut: null, history: NO_HISTORY };
  const now = () => ({
    points: d.points,
    segments: d.segments,
    join: d.join,
    borrow: d.borrow,
    pendingOut: d.pendingOut,
  });
  const write = (s) => Object.assign(d, { points: s.points, segments: s.segments, join: s.join });
  d.edit = (e) => {
    d.history = recorded(d.history, now());
    d.points = e.points;
    d.segments = e.segments;
    if ('join' in e) d.join = e.join;
  };
  d.undo = () => {
    const step = undone(d.history, now());
    if (!step) return false;
    d.history = step.history;
    write(step.restore);
    return true;
  };
  d.redo = () => {
    const step = redone(d.history, now());
    if (!step) return false;
    d.history = step.history;
    write(step.restore);
    return true;
  };
  return d;
}

/** Four points: routed, a Draw curve, and a straight stretch. */
const sample = () => {
  const points = [pt(121), pt(121.01), pt(121.02), pt(121.03)];
  const segments = [
    routed(points[0], points[1]),
    curve(points[1], points[2]),
    straight(points[2], points[3]),
  ];
  return { points, segments };
};

/** The very objects, element by element. */
const same = (actual, expected, what) => {
  assert.equal(actual.length, expected.length, `${what}: length`);
  expected.forEach((o, i) => assert.equal(actual[i], o, `${what}[${i}]`));
};

test('nothing to undo or redo where a drawing begins', () => {
  const { points, segments } = sample();
  const d = drawingOf(points, segments);
  assert.equal(d.undo(), false);
  assert.equal(d.redo(), false);
  same(d.points, points, 'points');
});

test('undo takes back an added point, and redo adds it again', () => {
  const { points, segments } = sample();
  const d = drawingOf(points, segments);
  const p = pt(121.04);
  const after = { points: [...points, p], segments: [...segments, straight(points[3], p)] };
  d.edit(after);
  d.undo();
  same(d.points, points, 'points');
  same(d.segments, segments, 'segments');
  d.redo();
  same(d.points, after.points, 'points redone');
  same(d.segments, after.segments, 'segments redone');
});

test('undo of a delete brings the point back exactly: its stretches, modes, road and curve', () => {
  const { points, segments } = sample();
  const d = drawingOf(points, segments);
  d.edit(removeAt(points, segments, 1));
  assert.equal(d.points.length, 3);
  d.undo();
  same(d.points, points, 'points');
  same(d.segments, segments, 'segments');
  assert.deepEqual(d.segments[1].handles, segments[1].handles, 'the curve keeps its handles');
  assert.equal(d.segments[0].coordinates.length, 3, 'the road comes back, not a stand-in');
});

test('one Undo brings back every point a delete of several took; Redo takes them all again', () => {
  const { points, segments } = sample();
  const d = drawingOf(points, segments);
  const removed = removePoints(points, segments, [0, 1, 2]);
  d.edit(removed);
  same(d.points, [points[3]], 'one point left');
  d.undo();
  same(d.points, points, 'points');
  same(d.segments, segments, 'segments');
  d.redo();
  same(d.points, removed.points, 'points redone');
  same(d.segments, removed.segments, 'segments redone');
});

test('undo of a move puts the point and its two stretches back; the join point too', () => {
  const { points, segments } = sample();
  const d = drawingOf(points, segments, points[2]);
  const moved = rubberBand(points, segments, 2, pt(121.025), ['freehand', 'freehand'], d.join);
  d.edit(moved);
  assert.notEqual(d.join, points[2], 'the join followed the point dragged');
  d.undo();
  same(d.points, points, 'points');
  same(d.segments, segments, 'segments');
  assert.equal(d.join, points[2], 'the join is the very point it was');
});

test('undo of a stretch toggled puts it back as it was, road and all', () => {
  const { points, segments } = sample();
  const d = drawingOf(points, segments);
  const next = [...segments];
  next[0] = straight(points[0], points[1]);
  d.edit({ points, segments: next });
  d.undo();
  assert.equal(d.segments[0], segments[0]);
  d.redo();
  assert.equal(d.segments[0], next[0]);
});

test('every edit is undone in order, and redone in order', () => {
  const { points, segments } = sample();
  const d = drawingOf(points, segments);
  const states = [{ points: d.points, segments: d.segments }];
  d.edit(insertInGap(d.points, d.segments, 0, pt(121.005)));
  states.push({ points: d.points, segments: d.segments });
  d.edit(removeAt(d.points, d.segments, 3));
  states.push({ points: d.points, segments: d.segments });
  d.edit(removePoints(d.points, d.segments, [0, 1]));
  states.push({ points: d.points, segments: d.segments });
  d.edit(rubberBand(d.points, d.segments, 0, pt(121.015), [undefined, 'snapped'], null));
  states.push({ points: d.points, segments: d.segments });
  for (let i = states.length - 2; i >= 0; i--) {
    assert.equal(d.undo(), true);
    same(d.points, states[i].points, `points after undo to ${i}`);
    same(d.segments, states[i].segments, `segments after undo to ${i}`);
  }
  assert.equal(d.undo(), false, 'nothing left to undo');
  for (let i = 1; i < states.length; i++) {
    assert.equal(d.redo(), true);
    same(d.points, states[i].points, `points after redo to ${i}`);
    same(d.segments, states[i].segments, `segments after redo to ${i}`);
  }
  assert.equal(d.redo(), false, 'nothing left to redo');
});

test('a new edit after an undo ends what Redo could put back', () => {
  const { points, segments } = sample();
  const d = drawingOf(points, segments);
  d.edit(removeAt(points, segments, 3));
  d.undo();
  d.edit(removeAt(d.points, d.segments, 0));
  assert.equal(d.redo(), false);
  d.undo();
  same(d.points, points, 'the undo still goes back to where the drawing was');
});

test('the history keeps the last HISTORY_LIMIT edits', () => {
  let history = NO_HISTORY;
  for (let i = 0; i < HISTORY_LIMIT + 5; i++) history = recorded(history, { step: i });
  assert.equal(history.past.length, HISTORY_LIMIT);
  assert.equal(history.past[0].step, 5, 'the oldest go first');
});
