// The babaan guide's fold (src/features/studio/panels/babaan-guide-fold.ts): kept per browser,
// open until folded, and open again when what is kept is not a fold or storage is refused.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/babaan-guide-fold-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFolded, writeFolded } from '../../src/features/studio/panels/babaan-guide-fold.ts';

/** A stand-in for localStorage: a map behind getItem and setItem. */
const memoryStorage = () => {
  const kept = new Map();
  const storage = {
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => void kept.set(key, String(value)),
  };
  return () => storage;
};

/** Storage the browser refuses: reaching it throws, as a blocked localStorage does. */
const refused = () => {
  throw new Error('SecurityError');
};

/** console.warn silenced for a test that expects it, so the run's output stays clean. */
const quietly = (run) => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    return run();
  } finally {
    console.warn = warn;
  }
};

test('open when nothing is kept', () => {
  assert.equal(readFolded(memoryStorage()), false);
});

test('a fold is kept and read back, and so is opening it again', () => {
  const storage = memoryStorage();
  writeFolded(storage, true);
  assert.equal(readFolded(storage), true);
  writeFolded(storage, false);
  assert.equal(readFolded(storage), false);
});

test('what is kept but is not a fold reads as open', () => {
  const storage = memoryStorage();
  storage().setItem('para.studio.babaan-guide.v1', JSON.stringify({ isFolded: 'yes' }));
  assert.equal(readFolded(storage), false);
  storage().setItem('para.studio.babaan-guide.v1', '{not json');
  assert.equal(
    quietly(() => readFolded(storage)),
    false,
  );
});

test('storage refused: open, and a fold is let go without throwing', () => {
  assert.equal(
    quietly(() => readFolded(refused)),
    false,
  );
  assert.doesNotThrow(() => quietly(() => writeFolded(refused, true)));
});
