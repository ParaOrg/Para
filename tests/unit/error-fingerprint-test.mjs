// The fingerprint that groups error reports (workers/site/src/error-fingerprint.ts): one bug is one
// fingerprint, whatever its numbers and quoted values.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/error-fingerprint-test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { errorFingerprint } from '../../workers/site/src/error-fingerprint.ts';

const NOTE = {
  page: 'public-map',
  kind: 'error',
  name: 'TypeError',
  message: "No line 'a' after 9 ms",
};
const of = (changes) => errorFingerprint({ ...NOTE, ...changes });

test('FNV-1a of the levelled note, 8 hex characters, the same on every run', () => {
  assert.match(of({}), /^[0-9a-f]{8}$/);
  // Worked out here apart from the module, so a changed hash or join, which would make every
  // known bug look new, fails.
  let hash = 0x811c9dc5n;
  for (const byte of Buffer.from("public-map|error|TypeError|No line '' after 0 ms")) {
    hash = ((hash ^ BigInt(byte)) * 0x01000193n) & 0xffffffffn;
  }
  assert.equal(of({}), hash.toString(16).padStart(8, '0'));
});

test('other numbers and other quoted values are the same bug', () => {
  assert.equal(of({ message: 'No line "Quiapo" after 120 ms' }), of({}));
  assert.equal(of({ message: 'No line "…" after <n> ms' }), of({}));
});

test("React's production errors differ by their number alone, so each number is a bug of its own", () => {
  const react = (code, args) =>
    of({ message: `Minified React error #${code}; visit https://react.dev, ${args} args` });
  assert.notEqual(react(418, 1), react(423, 1));
  assert.equal(react(418, 1), react(418, 12));
});

test('another page, kind, name or message is another bug', () => {
  const all = [
    of({}),
    of({ page: 'studio' }),
    of({ kind: 'boundary' }),
    of({ name: 'RangeError' }),
    of({ message: 'No map' }),
  ];
  assert.equal(new Set(all).size, all.length);
});
