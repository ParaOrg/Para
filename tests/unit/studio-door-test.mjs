// Which screen /studio/ shows (src/app/studio/studio-door.ts), as StudioApp walks it: admitted at
// the start only when the page skips the door, admitted for good once an editor's session comes,
// and the workshop kept on screen once admitted. The session is undefined while a sign-in is
// checked against the editor list, and a workshop taken off screen for that moment would come
// back from the draft with its Undo history gone.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/studio-door-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  isAdmittedAfter,
  isAdmittedAtStart,
  studioScreenOf,
} from '../../src/app/studio/studio-door.ts';

const editor = { user: { id: 'editor' } };

/** The screens a page shows as the session goes through `sessions`, admitted as StudioApp does. */
const screens = (sessions, skipsDoor) => {
  let isAdmitted = isAdmittedAtStart(skipsDoor);
  return sessions.map((session) => {
    isAdmitted = isAdmittedAfter(isAdmitted, session);
    return studioScreenOf(session, isAdmitted);
  });
};

test('only a page that skips the door is through it before any session', () => {
  assert.equal(isAdmittedAtStart(true), true);
  assert.equal(isAdmittedAtStart(false), false);
});

test('once through, a page stays through, whatever the session does', () => {
  assert.equal(isAdmittedAfter(false, editor), true);
  assert.equal(isAdmittedAfter(true, null), true);
  assert.equal(isAdmittedAfter(true, undefined), true);
  assert.equal(isAdmittedAfter(false, undefined), false);
  assert.equal(isAdmittedAfter(false, null), false);
});

test('signed out: nothing while the session is restored, then the door', () => {
  assert.deepEqual(screens([undefined, null], false), ['loading', 'door']);
});

test('an editor comes through the door, and the workshop stays after the session ends', () => {
  assert.deepEqual(screens([undefined, null, undefined, editor, null, undefined], false), [
    'loading',
    'door',
    'loading',
    'workshop',
    'workshop',
    'workshop',
  ]);
});

test('a page that skips the door keeps the workshop through a sign-in from Done and its check', () => {
  // Restored as nobody, signed in from Done, checked against the editor list, admitted.
  const shown = screens([undefined, null, undefined, editor], true);
  assert.deepEqual(shown, ['workshop', 'workshop', 'workshop', 'workshop']);
});
