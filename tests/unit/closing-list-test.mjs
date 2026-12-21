// Commuter search, ticket 01: Escape closes the field's list, the text kept; any change to the
// text opens it again, even back to the text it was closed on.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/closing-list-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listAfterText, listKeyOutcome } from '../../src/app/public-map/closing-list.ts';

/** The list after typing each text in turn, and pressing `key` at the one marked with it. */
const typed = (texts) =>
  texts.reduce(
    (list, step) => {
      const after = listAfterText(list, step.text ?? step);
      if (!step.key) return after;
      const outcome = listKeyOutcome(step.key, after.seen, after.isClosed);
      if (outcome === 'search') return after;
      return { isClosed: outcome === 'close', seen: after.seen };
    },
    { isClosed: false, seen: '' },
  );

test('Escape with something typed closes the list, and the text is kept', () => {
  assert.equal(listKeyOutcome('Escape', 'ab', false), 'close');
  assert.deepEqual(typed(['a', { text: 'ab', key: 'Escape' }]), { isClosed: true, seen: 'ab' });
});

test('a second Escape, or Escape on an empty field, is the search’s own', () => {
  assert.equal(listKeyOutcome('Escape', 'ab', true), 'search');
  assert.equal(listKeyOutcome('Escape', '  ', false), 'search');
});

test('an arrow or Enter opens a closed list; other keys are the search’s own', () => {
  for (const key of ['ArrowDown', 'ArrowUp', 'Enter'])
    assert.equal(listKeyOutcome(key, 'ab', true), 'open');
  assert.equal(listKeyOutcome('ArrowDown', 'ab', false), 'search');
  assert.equal(listKeyOutcome('c', 'ab', true), 'search');
});

test('typing then Backspace, back to the text it was closed on, opens the list again', () => {
  assert.equal(typed([{ text: 'ab', key: 'Escape' }, 'abc', 'ab']).isClosed, false);
});

test('cleared and the same text typed again, the list is open', () => {
  assert.equal(typed([{ text: 'ab', key: 'Escape' }, '', 'a', 'ab']).isClosed, false);
});

test('the same text seen again changes nothing', () => {
  const list = { isClosed: true, seen: 'ab' };
  assert.equal(listAfterText(list, 'ab'), list);
});
