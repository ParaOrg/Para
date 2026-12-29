// What the studio's drawing toolbar says (src/features/studio/drawing/toolbar-text.ts):
// the length, Extend's keep buttons in the jeep's order, why Done waits, the
// straight count, keys typed into a field, how a shortcut is named, the picked tool's
// hint, and what leaving would lose (leave-words.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/toolbar-text-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { keepOptions, pickHint } from '../../src/features/studio/drawing/extend-words.ts';
import { leaveWords } from '../../src/features/studio/drawing/leave-words.ts';
import {
  formatDistance,
  commandKeys,
  isTyping,
  straightCount,
  toolHint,
  whyCannotSave,
  whyNotDone,
} from '../../src/features/studio/drawing/toolbar-text.ts';

test('the length: whole metres under a kilometre, km to two places from there', () => {
  assert.equal(formatDistance(0), '0 m');
  assert.equal(formatDistance(999.4), '999 m');
  assert.equal(formatDistance(1000), '1.00 km');
  assert.equal(formatDistance(12345), '12.35 km');
});

test("Extend's keep buttons speak in travel order; a backwards line swaps the parts they keep", () => {
  const ends = { from: 'Tala', to: 'SM Fairview', backwards: false };
  assert.deepEqual(keepOptions(ends), [
    { part: 'start', label: 'Keep Tala to here', hint: 'The new route carries on from here' },
    { part: 'end', label: 'Keep here to SM Fairview', hint: 'The new route joins here' },
  ]);
  assert.deepEqual(
    keepOptions({ ...ends, backwards: true }).map((o) => [o.label, o.part]),
    [
      ['Keep Tala to here', 'end'],
      ['Keep here to SM Fairview', 'start'],
    ],
  );
  assert.deepEqual(
    keepOptions(null).map((o) => o.label),
    ['Keep the start to here', 'Keep here to the end'],
  );
});

test('Done waits for enough points, then for the router', () => {
  assert.equal(whyNotDone(1, 2, 'point', false), 'Add at least 2 points');
  assert.equal(whyNotDone(2, 3, 'corner', true), 'Add at least 3 corners');
  assert.equal(whyNotDone(2, 2, 'point', true), 'Waiting for the router');
  assert.equal(whyNotDone(2, 2, 'point', false), null);
});

test('a key typed into a field is the field’s', () => {
  assert.equal(isTyping(null), false);
  assert.equal(isTyping({ tagName: 'INPUT', isContentEditable: false }), true);
  assert.equal(isTyping({ tagName: 'TEXTAREA', isContentEditable: false }), true);
  assert.equal(isTyping({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isTyping({ tagName: 'BUTTON', isContentEditable: false }), false);
});

test('a focused radio, checkbox or button types nothing: the map’s shortcuts still work there', () => {
  const input = (type) => ({ tagName: 'INPUT', type, isContentEditable: false });
  for (const type of ['text', 'search', 'number', 'email', 'password', 'date']) {
    assert.equal(isTyping(input(type)), true, type);
  }
  for (const type of ['radio', 'checkbox', 'button', 'submit', 'range']) {
    assert.equal(isTyping(input(type)), false, type);
  }
  assert.equal(isTyping(input('TEXT')), true, 'a type in capitals is still text');
  assert.equal(isTyping({ tagName: 'SELECT', isContentEditable: false }), true);
});

test("whyCannotSave: Done's and the beside form's Save's one rule, a route's or a hotspot's", () => {
  const route = (points, extra = {}) => ({
    controlPoints: Array.from({ length: points }),
    area: null,
    snapping: 0,
    unresolved: false,
    ...extra,
  });
  assert.equal(whyCannotSave(route(1)), 'Add at least 2 points');
  assert.equal(whyCannotSave(route(2)), null);
  assert.equal(whyCannotSave(route(2, { snapping: 1 })), 'Waiting for the router');
  assert.equal(whyCannotSave(route(2, { unresolved: true })), 'Waiting for the router');
  const hotspot = { kind: 'hintuan', hotspotId: null };
  assert.equal(whyCannotSave(route(2, { area: hotspot })), 'Add at least 3 corners');
  assert.equal(whyCannotSave(route(3, { area: hotspot })), null);
});

test('a shortcut names the command key as the computer does: Ctrl, or ⌘ on a Mac', () => {
  assert.deepEqual(commandKeys(['Z'], false), ['Ctrl', 'Z']);
  assert.deepEqual(commandKeys(['Shift', 'Z'], false), ['Ctrl', 'Shift', 'Z']);
  assert.deepEqual(commandKeys(['Shift', 'Z'], true), ['⌘', '⇧', 'Z']);
});

test("straight stretches are counted: Draw's and refused ones, never routed or missing ones", () => {
  const at = [121, 14.7];
  const seg = (snap) => ({ snap, coordinates: [at, at] });
  assert.equal(straightCount([]), 0);
  assert.equal(straightCount([seg('snapped'), seg('freehand'), undefined, seg('freehand')]), 2);
});

test("the hint says what the picked tool's next click does, in the hand's own word", () => {
  const drawn = {
    area: null,
    controlPoints: [1, 2],
    moving: false,
    freehand: false,
    selected: [],
    pickedLoop: null,
    target: { routeId: null },
  };
  assert.equal(
    toolHint({ ...drawn, controlPoints: [] }, false),
    'Click where the jeep leaves from.',
  );
  assert.equal(toolHint(drawn, false), 'Click to add a point. It follows the streets.');
  assert.equal(
    toolHint({ ...drawn, freehand: true }, true),
    'Tap to add a point. It goes straight.',
  );
  assert.equal(toolHint({ ...drawn, moving: true }, false), null, 'Move adds nothing');
  const box = { ...drawn, area: { kind: 'terminal' } };
  assert.equal(toolHint({ ...box, controlPoints: [] }, true), 'Tap where the first corner goes.');
  assert.equal(toolHint(box, false), 'Click the next corner.');
  assert.equal(
    toolHint({ ...box, controlPoints: [1, 2, 3] }, false),
    'Click the next corner, or press Done.',
  );
});

test('closing an ikot too early says how many points are missing', () => {
  const drawn = {
    area: null,
    controlPoints: [1],
    moving: false,
    freehand: false,
    selected: [0],
    pickedLoop: null,
    target: { routeId: null },
  };
  const hint = (more) => toolHint({ ...drawn, ...more }, false);
  assert.equal(hint({}), 'Add 2 more points first, then close the ikot.', 'its start is selected');
  assert.equal(
    hint({ controlPoints: [1, 2], selected: [], pickedLoop: true }),
    'Add 1 more point first, then close the ikot.',
    'it is said to be an ikot',
  );
  assert.match(hint({ controlPoints: [1, 2, 3] }), /^Click to add a point/, 'enough to close');
  assert.match(hint({ controlPoints: [1, 2], selected: [1] }), /^Click to add a point/);
  assert.match(hint({ target: { routeId: 'r1' } }), /^Click to add a point/, 'a return trip');
});

test('Extend says what a click does: picks a spot, then moves it', () => {
  assert.equal(pickHint(null, true), 'Tap the line where the new route leaves it.');
  assert.equal(
    pickHint({ metres: 1170 }, false),
    '1.17 km along the line. Click again to move the spot.',
  );
});

test('leaving says what would go: all of a new drawing, only the changes of a saved one', () => {
  const drawing = {
    controlPoints: Array.from({ length: 7 }),
    metres: 2640,
    area: null,
    target: { routeId: null, directionId: null },
  };
  assert.deepEqual(leaveWords(drawing), {
    title: 'Discard this route?',
    detail: '7 points and 2.6 km, not saved yet.',
  });
  assert.equal(
    leaveWords({ ...drawing, controlPoints: [] }).detail,
    'What you filled in is not saved yet.',
  );
  // One point is no line yet: it has no length to speak of.
  assert.equal(leaveWords({ ...drawing, controlPoints: [1] }).detail, '1 point, not saved yet.');
  const corners = { ...drawing, controlPoints: [1, 2, 3], area: { hotspotId: null } };
  assert.deepEqual(leaveWords(corners), {
    title: 'Discard this hotspot?',
    detail: '3 corners, not saved yet.',
  });
  // A return trip's slot belongs to a saved route, and its own line is new all the same.
  const slot = { ...drawing, target: { routeId: 'a', directionId: null } };
  assert.equal(leaveWords(slot).title, 'Discard this return trip?');
  // Its publish refused, the line is in the draft: leaving loses only what changed since.
  assert.deepEqual(leaveWords(slot, true), {
    title: 'Discard your changes?',
    detail: 'The return trip stays as it was last saved.',
  });
  const saved = { ...drawing, target: { routeId: 'a', directionId: 'b' } };
  assert.equal(leaveWords(saved).title, 'Discard your changes?');
});
