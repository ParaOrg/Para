// When the public map's ghost is out of the commuter's dot (src/features/routes/model/ghost-out.ts):
// sent home as the routes near come back to the commuter, flying on till home, called off by their
// leaving again; never home with location still off; and no ghost, the dot alive, with a card up.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/ghost-out-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isGhostOut, isHomingNow } from '../../src/features/routes/model/ghost-out.ts';
import { nearbyFrom } from '../../src/features/routes/model/nearby-from.ts';

test('the routes near coming back to the commuter send the ghost home', () => {
  assert.equal(isHomingNow({ wasFromMiddle: true, isFromMiddle: false, isHoming: false }), true);
});

test('it flies on till the page says it is home, and their leaving again calls it off', () => {
  assert.equal(isHomingNow({ wasFromMiddle: false, isFromMiddle: false, isHoming: true }), true);
  assert.equal(isHomingNow({ wasFromMiddle: false, isFromMiddle: true, isHoming: true }), false);
  assert.equal(isHomingNow({ wasFromMiddle: false, isFromMiddle: false, isHoming: false }), false);
});

test('Locate before a fix has come: the routes near stay the middle, and nothing flies home', () => {
  const live = nearbyFrom({ hasFix: false, isOnCommuter: true, hasMovedMap: true });
  assert.equal(live, 'middle');
  const isFromMiddle = live === 'middle';
  assert.equal(isHomingNow({ wasFromMiddle: true, isFromMiddle, isHoming: false }), false);
  assert.equal(isGhostOut({ isFromMiddle, isHoming: false, isCardOpen: false }), true);
  // The fix comes: back on the commuter, the ghost flies home.
  const back = nearbyFrom({ hasFix: true, isOnCommuter: true, hasMovedMap: true }) === 'middle';
  assert.equal(isHomingNow({ wasFromMiddle: true, isFromMiddle: back, isHoming: false }), true);
});

test('out while from the middle or flying home; never with a card up', () => {
  assert.equal(isGhostOut({ isFromMiddle: true, isHoming: false, isCardOpen: false }), true);
  assert.equal(isGhostOut({ isFromMiddle: false, isHoming: true, isCardOpen: false }), true);
  assert.equal(isGhostOut({ isFromMiddle: false, isHoming: false, isCardOpen: false }), false);
  assert.equal(isGhostOut({ isFromMiddle: true, isHoming: false, isCardOpen: true }), false);
  assert.equal(isGhostOut({ isFromMiddle: false, isHoming: true, isCardOpen: true }), false);
});
