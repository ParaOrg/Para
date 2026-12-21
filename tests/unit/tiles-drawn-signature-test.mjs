// The far-out tiles keep only what the app's styles draw (scripts/tiles/lighten.mjs). When the
// app's style code starts drawing or reading something new from the tiles, they must be rebuilt
// for it: this fails until scripts/tiles/drawn-signature.json is rewritten, and committing that
// file rebuilds the tiles.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/tiles-drawn-signature-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { SIGNATURE_FILE, currentSignature } from '../../scripts/tiles/drawn-signature.mjs';

test('the tiles keep what the app’s style code draws today', () => {
  const kept = JSON.parse(readFileSync(SIGNATURE_FILE, 'utf8'));
  assert.deepEqual(
    currentSignature(),
    kept,
    'The app’s style code now draws or reads something else from the tiles. Run\n' +
      '  node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs scripts/tiles/drawn-signature.mjs --write\n' +
      'and commit scripts/tiles/drawn-signature.json: merging it rebuilds the tiles for the new styles.',
  );
});
