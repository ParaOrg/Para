// The studio's messages (src/features/studio/common/messages.ts): one on show, the newest; a
// problem still true comes back after it, and something done does not.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/studio-messages-test.mjs
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  newestMessage,
  say,
  subscribeMessages,
  takeBack,
} from '../../src/features/studio/common/messages.ts';

const done = (text) => ({ tone: 'done', text });
const problem = (text) => ({ tone: 'problem', text });
const shown = () => newestMessage()?.message.text ?? null;

beforeEach(() => ['save', 'boxes', 'location'].forEach(takeBack));

test('the newest is the one on show, and a problem comes back once it has gone', () => {
  say('boxes', problem('Boxes not updated'));
  say('save', done('Published'));
  assert.equal(shown(), 'Published');
  takeBack('save');
  assert.equal(shown(), 'Boxes not updated');
});

test('something done is over once a newer word comes', () => {
  say('save', done('Saved'));
  say('location', problem('No fix yet'));
  takeBack('location');
  assert.equal(shown(), null);
});

test('a second word from the same place takes the first one’s, as the newest', () => {
  say('save', problem('Couldn’t save'));
  say('boxes', problem('Boxes not updated'));
  say('save', problem('Still couldn’t save'));
  assert.equal(shown(), 'Still couldn’t save');
  takeBack('save');
  assert.equal(shown(), 'Boxes not updated');
});

test('taking back what is not said tells nobody', () => {
  let told = 0;
  const leave = subscribeMessages(() => (told += 1));
  takeBack('save');
  assert.equal(told, 0);
  say('save', done('Saved'));
  takeBack('save');
  assert.equal(told, 2);
  leave();
});
