// The save panel's refusals (src/features/studio/panels/save-checks.ts): why a
// save is refused before it writes anything, in the panel's words and order.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/save-checks-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hotspotsNotRead, routeNotRead } from '../../src/features/studio/panels/route-not-read.ts';
import { routeRefusal } from '../../src/features/studio/panels/route-refusal.ts';
import {
  fixWords,
  loopSaveRefusal,
  saveRefusal,
} from '../../src/features/studio/panels/save-checks.ts';
import {
  ENDS_TAKEN,
  foldLoopKey,
  LOOP_TAKEN,
} from '../../src/features/studio/data/route-save-input.ts';

const tala = { key: 'tala', label: 'Tala', boxes: [], terminals: [] };
const fairview = { key: 'sm fairview', label: 'SM Fairview', boxes: [], terminals: [] };

/** A form that may be saved: two ends at two places, nothing taken or turned. */
const ok = {
  headId: 's-tala',
  tailId: 's-fairview',
  headPlace: tala,
  tailPlace: fairview,
  endsTaken: false,
  turnedRound: false,
};

const NO_END = 'Pick the place at each end. The route is named after them.';
const SAME_PLACE = 'The two ends have to be different places.';
const TURNED =
  'The ends are the other way round. This route’s directions keep their way round, so change one end at a time.';

test('a form with two different ends goes ahead', () => {
  assert.equal(saveRefusal(ok), null);
});

test('each refusal on its own, in the words the panel shows', () => {
  assert.equal(saveRefusal({ ...ok, headId: '' })?.text, NO_END);
  assert.equal(saveRefusal({ ...ok, tailId: '' })?.text, NO_END);
  assert.equal(saveRefusal({ ...ok, tailPlace: tala })?.text, SAME_PLACE);
  assert.equal(saveRefusal({ ...ok, endsTaken: true })?.text, ENDS_TAKEN);
  assert.equal(saveRefusal({ ...ok, turnedRound: true })?.text, TURNED);
});

test('a route whose vehicle is still to be chosen is refused, after what else is wrong', () => {
  const asked = (over, facts = {}) =>
    routeRefusal({
      ...{ isLoop: false, signboard: 'UP – Ikot', isModeMissing: true },
      ends: ok,
      facts: { ...ok, loopGapM: 0, loopPlacesCount: 2, signboardTaken: false, ...facts },
      ...over,
    });
  assert.equal(fixWords(asked({})), 'Choose the vehicle to save this route.');
  assert.equal(fixWords(asked({ isLoop: true })), 'Choose the vehicle to save this route.');
  assert.equal(asked({}, { endsTaken: true })?.text, ENDS_TAKEN);
  assert.equal(asked({ isModeMissing: false }), null);
});

test('a refusal names the fields to fix, and the saves say which', () => {
  const fix = (check) => {
    const refusal = saveRefusal({ ...ok, ...check });
    return [refusal.fields, fixWords(refusal)];
  };
  assert.deepEqual(fix({ tailId: '' }), [
    ['destination'],
    'Fix the destination to save this route.',
  ]);
  assert.deepEqual(fix({ headId: '', tailId: '' }), [
    ['origin', 'destination'],
    'Fix the origin and the destination to save this route.',
  ]);
  assert.deepEqual(fix({ tailPlace: tala })[0], ['destination']);
  assert.deepEqual(fix({ endsTaken: true })[0], ['via']);
  // About no one field: the reason itself.
  assert.deepEqual(fix({ turnedRound: true }), [[], TURNED]);
});

test('two boxes with no known place are not the same place', () => {
  assert.equal(saveRefusal({ ...ok, headPlace: undefined, tailPlace: undefined }), null);
});

test('the order: no end, then the same place, then ends taken, then turned round', () => {
  const all = { ...ok, tailPlace: tala, endsTaken: true, turnedRound: true };
  assert.equal(saveRefusal({ ...all, headId: '' })?.text, NO_END);
  assert.equal(saveRefusal(all)?.text, SAME_PLACE);
  assert.equal(saveRefusal({ ...all, tailPlace: fairview })?.text, ENDS_TAKEN);
  assert.equal(saveRefusal({ ...all, tailPlace: fairview, endsTaken: false })?.text, TURNED);
});

// ---------------------------------------------------------------- an ikot (0021)

/** An ikot that may be saved: a signboard, a closed line, two places on it, nothing taken. */
const okIkot = {
  ...{ signboard: 'UP – Ikot', gapM: 0, placesCount: 3 },
  ...{ signboardTaken: false, isFinger: false },
};

test('an ikot with a signboard, a closed line and places goes ahead', () => {
  assert.equal(loopSaveRefusal(okIkot), null);
  // At the tolerance still closed; one metre past is not.
  assert.equal(loopSaveRefusal({ ...okIkot, gapM: 15 }), null);
});

test('each ikot refusal in the words the panel shows', () => {
  assert.equal(
    loopSaveRefusal({ ...okIkot, signboard: '  ' })?.text,
    'An ikot is called by its Ikot name: write what the jeep says, like UP – Ikot.',
  );
  assert.equal(
    loopSaveRefusal({ ...okIkot, gapM: 120.4 })?.text,
    'An ikot ends where it began. This line ends 120 m from its start: go back to the map and click the start point with Snap or Draw on.',
  );
  // A finger's tap on the start point selects it, so a phone is told what does close the line.
  assert.match(
    loopSaveRefusal({ ...okIkot, gapM: 120.4, isFinger: true })?.text,
    /120 m from its start: go back to the map and drag its last point onto the start point\.$/,
  );
  assert.equal(
    loopSaveRefusal({ ...okIkot, placesCount: 1 })?.text,
    'An ikot needs at least two places on it, so its trip has somewhere to start and somewhere to go.',
  );
  assert.equal(loopSaveRefusal({ ...okIkot, signboardTaken: true })?.text, LOOP_TAKEN);
});

test('an ikot’s name is a field to fix; its line is not', () => {
  assert.deepEqual(loopSaveRefusal({ ...okIkot, signboard: '' })?.fields, ['ikot-name']);
  assert.deepEqual(loopSaveRefusal({ ...okIkot, signboardTaken: true })?.fields, ['ikot-name']);
  assert.deepEqual(loopSaveRefusal({ ...okIkot, gapM: 120 })?.fields, []);
});

test('the ikot refusals come in this order: signboard, closed, places, taken', () => {
  const all = { signboard: '', gapM: 99, placesCount: 0, signboardTaken: true };
  assert.match(loopSaveRefusal(all)?.text, /called by its Ikot name/);
  assert.match(loopSaveRefusal({ ...all, signboard: 'x' })?.text, /ends where it began/);
  assert.match(loopSaveRefusal({ ...all, signboard: 'x', gapM: 0 })?.text, /at least two places/);
  assert.equal(
    loopSaveRefusal({ ...all, signboard: 'x', gapM: 0, placesCount: 2 })?.text,
    LOOP_TAKEN,
  );
});

test('the fold the loop index uses: case and the ends of a signboard and via do not tell two apart', () => {
  assert.equal(foldLoopKey(' UP – Ikot ', null), foldLoopKey('up – ikot', ''));
  assert.notEqual(foldLoopKey('UP – Ikot', 'Katipunan'), foldLoopKey('UP – Ikot', null));
  // Inside the text, space and punctuation still count.
  assert.notEqual(foldLoopKey('UP  Ikot', null), foldLoopKey('UP Ikot', null));
});

test('a line whose route is not among those read waits, and is let go once all is read', () => {
  const saved = { loading: false, error: null };
  const draftOnly = { isRead: true, isReading: false, hasFailed: false };
  // Read, and still not there: the route was deleted, and the line can be a new one.
  assert.equal(routeNotRead({ saved, draftOnly }), null);
  const reading = 'Reading the route this line is for…';
  assert.equal(routeNotRead({ saved: { ...saved, loading: true }, draftOnly }), reading);
  assert.equal(routeNotRead({ saved, draftOnly: { ...draftOnly, isReading: true } }), reading);
  assert.equal(routeNotRead({ saved, draftOnly: { ...draftOnly, isRead: false } }), reading);
  for (const failed of [
    { saved: { ...saved, error: 'no' }, draftOnly },
    { saved, draftOnly: { isRead: false, isReading: false, hasFailed: true } },
  ])
    assert.match(routeNotRead(failed), /^Couldn’t read the route this line is for/);
});

test('a route line waits for the hotspots it is linked to, until they have been read once', () => {
  assert.match(hotspotsNotRead({ isRead: false, error: null }), /^Reading the hintuans/);
  assert.match(hotspotsNotRead({ isRead: false, error: 'no' }), /^Couldn’t read the hintuans/);
  assert.equal(hotspotsNotRead({ isRead: true, error: null }), null);
  // A later read failed: the ones read before are still there.
  assert.equal(hotspotsNotRead({ isRead: true, error: 'no' }), null);
});
