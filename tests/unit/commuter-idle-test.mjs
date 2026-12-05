// The install prompt waits for the commuter to leave the page alone: no input for a moment, no
// finger held down (a sheet being dragged) and no text field focused (search being typed into)
// (src/features/published-map/commuter-idle.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/commuter-idle-test.mjs
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  IDLE_BEFORE_PROMPT_MS,
  watchIdle,
} from '../../src/features/published-map/commuter-idle.ts';

/** A window as watchIdle hears it: listeners by type, and input sent to them. */
const fakeWindow = () => {
  const listeners = new Map();
  return {
    addEventListener: (type, f) => listeners.set(type, [...(listeners.get(type) ?? []), f]),
    removeEventListener: (type, f) =>
      listeners.set(
        type,
        (listeners.get(type) ?? []).filter((g) => g !== f),
      ),
    send: (type, extra = {}) => (listeners.get(type) ?? []).forEach((f) => f({ type, ...extra })),
    listening: () => [...listeners.values()].reduce((n, fs) => n + fs.length, 0),
  };
};

const withTimers = (body) => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    body();
  } finally {
    mock.timers.reset();
  }
};

test('a page left alone is idle after the wait, once, and stops listening', () =>
  withTimers(() => {
    const target = fakeWindow();
    let idles = 0;
    watchIdle(() => idles++, { target, isFieldFocused: () => false });
    mock.timers.tick(IDLE_BEFORE_PROMPT_MS - 1);
    assert.equal(idles, 0);
    mock.timers.tick(1);
    assert.equal(idles, 1);
    mock.timers.tick(IDLE_BEFORE_PROMPT_MS * 3);
    assert.equal(idles, 1);
    assert.equal(target.listening(), 0);
  }));

test('each key, tap or wheel starts the wait again', () =>
  withTimers(() => {
    const target = fakeWindow();
    let idles = 0;
    watchIdle(() => idles++, { target, isFieldFocused: () => false });
    for (const type of ['keydown', 'input', 'wheel', 'keydown']) {
      mock.timers.tick(IDLE_BEFORE_PROMPT_MS - 100);
      target.send(type);
    }
    assert.equal(idles, 0, 'typing a word, a key every few seconds');
    mock.timers.tick(IDLE_BEFORE_PROMPT_MS);
    assert.equal(idles, 1);
  }));

test('a finger held down (a sheet dragged slowly) keeps it waiting until it lifts', () =>
  withTimers(() => {
    const target = fakeWindow();
    let idles = 0;
    watchIdle(() => idles++, { target, isFieldFocused: () => false });
    target.send('pointerdown', { pointerId: 7 });
    mock.timers.tick(IDLE_BEFORE_PROMPT_MS * 4);
    assert.equal(idles, 0, 'held still, but held');
    target.send('pointerup', { pointerId: 7 });
    mock.timers.tick(IDLE_BEFORE_PROMPT_MS - 1);
    assert.equal(idles, 0);
    mock.timers.tick(1);
    assert.equal(idles, 1);
  }));

test('a cancelled pointer lets go too; another finger still down keeps it waiting', () =>
  withTimers(() => {
    const target = fakeWindow();
    let idles = 0;
    watchIdle(() => idles++, { target, isFieldFocused: () => false });
    target.send('pointerdown', { pointerId: 1 });
    target.send('pointerdown', { pointerId: 2 });
    target.send('pointercancel', { pointerId: 1 });
    mock.timers.tick(IDLE_BEFORE_PROMPT_MS * 2);
    assert.equal(idles, 0);
    target.send('pointerup', { pointerId: 2 });
    mock.timers.tick(IDLE_BEFORE_PROMPT_MS);
    assert.equal(idles, 1);
  }));

test('a focused text field keeps it waiting, however long, until the field lets go', () =>
  withTimers(() => {
    const target = fakeWindow();
    let isFocused = true;
    let idles = 0;
    watchIdle(() => idles++, { target, isFieldFocused: () => isFocused });
    mock.timers.tick(IDLE_BEFORE_PROMPT_MS * 5);
    assert.equal(idles, 0, 'search open, the commuter reading the results');
    isFocused = false;
    target.send('focusout');
    mock.timers.tick(IDLE_BEFORE_PROMPT_MS);
    assert.equal(idles, 1);
  }));

test('cancelled, it never says idle and listens no more', () =>
  withTimers(() => {
    const target = fakeWindow();
    let idles = 0;
    const cancel = watchIdle(() => idles++, { target, isFieldFocused: () => false });
    cancel();
    mock.timers.tick(IDLE_BEFORE_PROMPT_MS * 2);
    assert.equal(idles, 0);
    assert.equal(target.listening(), 0);
  }));

test('the window let go (blur: the app switched) forgets the fingers it never heard lift', () =>
  withTimers(() => {
    const target = fakeWindow();
    let idles = 0;
    watchIdle(() => idles++, { target, isFieldFocused: () => false });
    target.send('pointerdown', { pointerId: 3 });
    mock.timers.tick(IDLE_BEFORE_PROMPT_MS * 2);
    assert.equal(idles, 0);
    target.send('blur', { target: { something: 'else' } });
    mock.timers.tick(IDLE_BEFORE_PROMPT_MS * 2);
    assert.equal(idles, 0, "a field's blur is not the window's");
    target.send('blur', { target });
    mock.timers.tick(IDLE_BEFORE_PROMPT_MS);
    assert.equal(idles, 1);
  }));

test('a touch the browser took over to scroll keeps it waiting while it scrolls', () =>
  withTimers(() => {
    const target = fakeWindow();
    let idles = 0;
    watchIdle(() => idles++, { target, isFieldFocused: () => false });
    target.send('pointerdown', { pointerId: 4 });
    target.send('pointercancel', { pointerId: 4 });
    for (const type of ['touchmove', 'scroll', 'touchmove', 'scroll']) {
      mock.timers.tick(IDLE_BEFORE_PROMPT_MS - 100);
      target.send(type);
    }
    assert.equal(idles, 0);
    mock.timers.tick(IDLE_BEFORE_PROMPT_MS);
    assert.equal(idles, 1);
  }));
