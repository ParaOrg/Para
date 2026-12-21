// When the public map's ghost is out of the commuter's dot (src/features/routes/model/ghost-out.ts):
// sent home as the routes near come back to the commuter, flying on till home, called off by their
// leaving again; never home with location still off; no ghost, the dot alive, with a card up; and
// none either as a trip opened from the commuter's own list, after a pan and Locate, is closed.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/ghost-out-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isGhostOut, isHomingNow } from '../../src/features/routes/model/ghost-out.ts';
import { hasMovedMapNow, nearbyFrom } from '../../src/features/routes/model/nearby-from.ts';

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

test('Locate after a pan, then a trip from their own list: its camera lets go, no ghost on Back', () => {
  // Locate with a fix: the pan no longer counts, the routes near theirs again.
  const hasMovedMap = hasMovedMapNow({
    wasOnCommuter: false,
    isOnCommuter: true,
    hasMovedMap: true,
  });
  assert.equal(hasMovedMap, false);
  // The trip's camera frames the walk, letting the locator go, with no hand on the map.
  const away = hasMovedMapNow({ wasOnCommuter: true, isOnCommuter: false, hasMovedMap });
  const live = nearbyFrom({ hasFix: true, isOnCommuter: false, hasMovedMap: away });
  assert.equal(live, 'commuter');
  // Back: the cards close a render before the camera is on them again; nothing is out meanwhile.
  const isFromMiddle = live === 'middle';
  assert.equal(isHomingNow({ wasFromMiddle: false, isFromMiddle, isHoming: false }), false);
  assert.equal(isGhostOut({ isFromMiddle, isHoming: false, isCardOpen: false }), false);
});

test('a pan counts till the camera next comes onto the commuter, with a fix', () => {
  const moved = { hasMovedMap: true };
  assert.equal(hasMovedMapNow({ ...moved, wasOnCommuter: true, isOnCommuter: true }), true);
  assert.equal(hasMovedMapNow({ ...moved, wasOnCommuter: true, isOnCommuter: false }), true);
  assert.equal(hasMovedMapNow({ ...moved, wasOnCommuter: false, isOnCommuter: false }), true);
  assert.equal(
    hasMovedMapNow({ hasMovedMap: false, wasOnCommuter: false, isOnCommuter: true }),
    false,
  );
});
