// How long the public map's note about its age stays (src/features/published-map/use-age-note.ts):
// "Offline" for as long as there is no signal, "Not refreshed" a few seconds and then gone.
// Real React in Node, as use-nearer-way-test.mjs renders it.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/use-age-note-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createElement as h } from 'react';
import { STALE_NOTE_MS, useAgeNote } from '../../src/features/published-map/use-age-note.ts';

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

const LONG_MS = 10 * STALE_NOTE_MS;

/** Renders useAgeNote under a clock the test moves; `say` gives it a new state of the map. */
async function mountAgeNote(t, offline, isStale) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let latest = null;
  const Host = (props) => {
    latest = useAgeNote(props.offline, props.isStale);
    return null;
  };
  const root = createRoot(container);
  const say = (nowOffline, nowStale) =>
    act(async () => root.render(h(Host, { offline: nowOffline, isStale: nowStale })));
  await say(offline, isStale);
  t.after(() => act(async () => root.unmount()));
  const wait = (ms) => act(async () => t.mock.timers.tick(ms));
  return { note: () => latest, say, wait };
}

test('a fresh map has no note', async (t) => {
  const { note } = await mountAgeNote(t, false, false);
  assert.equal(note(), 'none');
});

test('"Not refreshed" stays a few seconds, fades and goes', async (t) => {
  const { note, wait } = await mountAgeNote(t, false, true);
  await wait(STALE_NOTE_MS - 1);
  assert.equal(note(), 'shown');
  await wait(1);
  assert.equal(note(), 'fading');
  await wait(1000);
  assert.equal(note(), 'none');
});

test('"Offline" stays for as long as there is no signal', async (t) => {
  const { note, wait } = await mountAgeNote(t, true, true);
  await wait(LONG_MS);
  assert.equal(note(), 'shown');
});

test('signal lost after the note went says "Offline", and its return says the age once more', async (t) => {
  const { note, say, wait } = await mountAgeNote(t, false, true);
  await wait(LONG_MS);
  assert.equal(note(), 'none');
  await say(true, true);
  assert.equal(note(), 'shown');
  await say(false, true);
  assert.equal(note(), 'shown');
  await wait(LONG_MS);
  assert.equal(note(), 'none');
});
