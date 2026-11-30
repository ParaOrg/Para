// Which screen /studio/ shows (src/app/studio/studio-door.ts), and that the workshop, once on
// screen, stays through a sign-in: the session is undefined while the editor list is checked, and
// a workshop unmounted for that moment came back from the draft with its Undo history gone
// (save-edit-test (9): signed out, Done, sign in, then Ctrl+Z undid nothing).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/studio-door-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { studioScreenOf } from '../../src/app/studio/studio-door.ts';

const editor = { user: { id: 'editor' } };

/**
 * The screens a page shows as the session goes through `sessions`, admitted as StudioApp
 * admits: from the start when it skips the door, and for good once a session comes.
 */
const screens = (sessions, isAdmittedFromStart) => {
  let isAdmitted = isAdmittedFromStart;
  return sessions.map((session) => {
    if (session) isAdmitted = true;
    return studioScreenOf(session, isAdmitted);
  });
};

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
