// The room the place card leaves on the map (src/features/routes/map/place-room.ts): the camera to
// a place picked in search sits above a phone's sheet and right of a wide map's panel.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/place-room-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { roomForPlace } from '../../src/features/routes/map/place-room.ts';

const map = (width, height) => ({ top: 0, left: 0, bottom: height, right: width, height });

test('on a phone, a place sits in the map above the sheet, which opens at 45%', () => {
  assert.deepEqual(roomForPlace(map(400, 800), false), {
    offset: [0, -180],
    padding: { top: 48, bottom: 408, left: 48, right: 48 },
  });
});

test('on a wide map, a place sits right of the panel', () => {
  assert.deepEqual(roomForPlace(map(1200, 800), true), {
    offset: [192, 0],
    padding: { top: 48, bottom: 48, left: 432, right: 48 },
  });
});
