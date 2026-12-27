// What a new route begins with (src/features/studio/common/drawing-defaults.ts): Settings' choices,
// kept on this device.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/drawing-defaults-test.mjs
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

const KEY = 'para.studio.drawing-defaults.v1';
const items = new Map();
const refuse = () => {
  throw new Error('blocked');
};
const useStorage = (value) =>
  Object.defineProperty(globalThis, 'localStorage', { value, configurable: true });

beforeEach((t) => {
  t.mock.method(console, 'warn', () => {});
  items.clear();
  useStorage({
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
  });
});

let visits = 0;
/** The studio opened afresh: the module read again, as a new page reads it. */
const openStudio = () => {
  visits += 1;
  return import(`../../src/features/studio/common/drawing-defaults.ts?visit=${visits}`);
};

test('with nothing kept, a new route follows the streets and is a jeepney', async () => {
  const { readDrawingDefaults } = await openStudio();
  assert.deepEqual(readDrawingDefaults(), { line: 'streets', mode: 'jeepney' });
});

test('a choice holds at once and on the next visit, the other one left alone', async () => {
  const first = await openStudio();
  assert.equal(first.changeDrawingDefaults({ mode: 'bus' }), true);
  assert.equal(first.changeDrawingDefaults({ line: 'straight' }), true);
  assert.deepEqual(first.readDrawingDefaults(), { line: 'straight', mode: 'bus' });
  assert.deepEqual((await openStudio()).readDrawingDefaults(), { line: 'straight', mode: 'bus' });
});

test('one it cannot read falls back alone, and words that are not its own fall back whole', async () => {
  items.set(KEY, JSON.stringify({ line: 'zigzag', mode: 'bus' }));
  assert.deepEqual((await openStudio()).readDrawingDefaults(), { line: 'streets', mode: 'bus' });
  for (const junk of ['{', 'null', '7']) {
    items.set(KEY, junk);
    const { readDrawingDefaults } = await openStudio();
    assert.deepEqual(readDrawingDefaults(), { line: 'streets', mode: 'jeepney' }, junk);
  }
});

test('blocked storage says the choice is not kept, and it lasts for this visit', async () => {
  useStorage({ getItem: refuse, setItem: refuse });
  const { changeDrawingDefaults, readDrawingDefaults } = await openStudio();
  assert.equal(changeDrawingDefaults({ line: 'straight' }), false);
  assert.deepEqual(readDrawingDefaults(), { line: 'straight', mode: 'jeepney' });
});
