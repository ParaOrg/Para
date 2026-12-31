// Every word the contributor page says about an upload, pinned literally, state by state: the
// recording's card (src/features/contribute/history/card-status.ts) beside the card a save ends on
// (history/saved-card-words.ts); and the points a save lost. A word changed by accident fails here.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/upload-words-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { cardStatusOf } from '../../src/features/contribute/history/card-status.ts';
import { savedCardWordsOf } from '../../src/features/contribute/history/saved-card-words.ts';
import { pointsLostWords } from '../../src/features/contribute/notices/points-lost.ts';
import { FAILED } from '../../src/features/contribute/uploads/upload-failures.ts';

const failed = (reason) => ({ state: 'failed', ...FAILED[reason] });

const GOES_BY_ITSELF = {
  title: 'Saved',
  text: 'Thank you! It goes to Para by itself.',
  hasFailed: false,
  canRetry: false,
};
const KEPT = { ...GOES_BY_ITSELF, text: 'Kept on this phone.' };

/** Each state, with what the recording's card says, [tone, words], and what the save's card says. */
const CASES = [
  {
    name: 'waiting',
    status: { state: 'waiting' },
    card: { online: ['waiting', 'Waiting to send'], offline: ['waiting', 'Waiting for signal'] },
    saved: GOES_BY_ITSELF,
  },
  {
    name: 'checking',
    status: { state: 'checking' },
    card: ['sending', 'Sending…'],
    saved: GOES_BY_ITSELF,
  },
  {
    name: 'uploading',
    status: { state: 'uploading' },
    card: ['sending', 'Sending…'],
    saved: GOES_BY_ITSELF,
  },
  {
    name: 'uploaded',
    status: { state: 'uploaded', at: 1, by: 'p' },
    card: ['uploaded', 'Uploaded'],
    saved: GOES_BY_ITSELF,
  },
  {
    name: 'removed',
    status: { state: 'removed' },
    card: ['quiet', 'Only on this phone'],
    saved: KEPT,
  },
  {
    name: 'removed by an editor',
    status: { state: 'removed', byEditor: true },
    card: ['quiet', 'Removed by an editor'],
    saved: KEPT,
  },
  { name: 'held', status: { state: 'held' }, card: ['quiet', 'Only on this phone'], saved: KEPT },
  {
    name: 'unavailable',
    status: { state: 'unavailable' },
    card: ['quiet', 'Only on this phone'],
    saved: KEPT,
  },
];

const TRY_AGAIN = ['retry', 'Not uploaded. Try again'];
/** A failure the contributor may mend: the save's card says why, and offers Try again. */
const notYet = (text) => ({ title: 'Not uploaded yet', text, hasFailed: true, canRetry: true });
/** One no retry mends. */
const never = (text) => ({ title: 'Not uploaded', text, hasFailed: true, canRetry: false });

/** Each failure: what the recording's card says, and what the save's card says. */
const FAILURES = {
  offline: [['waiting', 'Waiting for signal'], GOES_BY_ITSELF],
  'day-cap': [['waiting', '20 recordings sent today'], GOES_BY_ITSELF],
  'signed-out': [['waiting', 'Signed out'], GOES_BY_ITSELF],
  'not-accepting': [['waiting', "Para isn't taking uploads now"], GOES_BY_ITSELF],
  refused: [
    ['problem', "Refused by Para's checks"],
    never("Para's checks refused this recording. It stays on this phone."),
  ],
  blocked: [TRY_AGAIN, notYet('This phone cannot upload recordings.')],
  'check-failed': [
    TRY_AGAIN,
    notYet('Para couldn’t check that you are a person. The recording is safe on this phone.'),
  ],
  unavailable: [TRY_AGAIN, notYet('Uploading is not available on this page.')],
  'too-long': [
    ['problem', 'Longer than 24 hours'],
    never('Longer than 24 hours, so it cannot be uploaded. It stays on this phone.'),
  ],
  'line-too-large': [
    ['problem', 'Too large to upload'],
    never('Too large to upload. It stays on this phone.'),
  ],
};
for (const [reason, [card, saved]] of Object.entries(FAILURES)) {
  CASES.push({ name: `failed: ${reason}`, status: failed(reason), card, saved });
}

const onlineOrNot = (words, isOnline) =>
  Array.isArray(words) ? words : isOnline ? words.online : words.offline;

test('every failure reason is pinned', () => {
  assert.deepEqual(Object.keys(FAILURES).sort(), Object.keys(FAILED).sort());
});

for (const { name, status, card, saved } of CASES) {
  test(`${name}: the recording's card and the save's card`, () => {
    for (const isOnline of [true, false]) {
      const [tone, words] = onlineOrNot(card, isOnline);
      assert.deepEqual(cardStatusOf(status, isOnline), { tone, words });
      assert.deepEqual(savedCardWordsOf(status, isOnline), saved);
    }
  });
}

test('the save says the points it could not keep', () => {
  assert.equal(pointsLostWords(0), null);
  assert.deepEqual(pointsLostWords(1), {
    title: 'Part of the ride wasn’t kept',
    body: 'The phone couldn’t keep 1 point of this recording.',
  });
  assert.deepEqual(pointsLostWords(3), {
    title: 'Part of the ride wasn’t kept',
    body: 'The phone couldn’t keep 3 points of this recording.',
  });
});
