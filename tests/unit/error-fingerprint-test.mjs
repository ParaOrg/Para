// The fingerprint that groups error reports (workers/site/src/error-fingerprint.ts): one bug is one
// fingerprint, whatever its numbers and quoted values.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/error-fingerprint-test.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import { errorFingerprint } from '../../workers/site/src/error-fingerprint.ts';

const NOTE = {
  page: 'public-map',
  kind: 'error',
  name: 'TypeError',
  message: "No line 'a' after 9 ms",
};
const of = (changes) => errorFingerprint({ ...NOTE, ...changes });

test('SHA-256 of the levelled note, its first 32 hex characters, the same on every run', async () => {
  // Worked out here apart from the module, so a changed hash or join, which would make every
  // known bug look new, fails.
  const levelled = '["public-map","error","TypeError","No line \'\' after 0 ms"]';
  const expected = createHash('sha256').update(levelled).digest('hex').slice(0, 32);
  assert.match(expected, /^[0-9a-f]{32}$/);
  assert.equal(await of({}), expected);
});

test('a message made to match a real error under a 32-bit hash does not match it', async () => {
  const boundary = (message) => of({ kind: 'boundary', message });
  assert.notEqual(
    await boundary('Harmless test noise, please mute ieshbdmv'),
    await boundary("Cannot read properties of undefined (reading 'lngLat')"),
  );
});

test('no value can move the boundary between two fields', async () => {
  assert.notEqual(await of({ name: 'A|B', message: 'C' }), await of({ name: 'A', message: 'B|C' }));
  assert.notEqual(
    await of({ name: 'A","B', message: 'C' }),
    await of({ name: 'A', message: 'B","C' }),
  );
});

test('other numbers and other quoted values are the same bug', async () => {
  assert.equal(await of({ message: 'No line "Quiapo" after 120 ms' }), await of({}));
  assert.equal(await of({ message: 'No line "…" after <n> ms' }), await of({}));
});

test("React's production errors differ by their number alone, so each number is a bug of its own", async () => {
  const react = (code, args) =>
    of({ message: `Minified React error #${code}; visit https://react.dev, ${args} args` });
  assert.notEqual(await react(418, 1), await react(423, 1));
  assert.equal(await react(418, 1), await react(418, 12));
});

test('another page, kind, name or message is another bug', async () => {
  const all = await Promise.all([
    of({}),
    of({ page: 'studio' }),
    of({ kind: 'boundary' }),
    of({ name: 'RangeError' }),
    of({ message: 'No map' }),
  ]);
  assert.equal(new Set(all).size, all.length);
});
