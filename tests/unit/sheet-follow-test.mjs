// The map following the sheet over it: where the middle in sight is, how the camera catches up with
// it, and how a trip taken in whole is fitted above it (sheet-follow-camera.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CATCH_UP_MS,
  cameraGap,
  framedAbove,
  givenBack,
  heightOutOfFit,
  leftToCatchUp,
  middleInSight,
  withGap,
} from '../../src/features/routes/map/sheet-follow-camera.ts';

const H = 844;
const camera = (above, padding, center, zoom) => ({ above, padding, center, zoom });

test('the middle in sight goes half as far as the sheet, up to the middle of the strip', () => {
  assert.equal(middleInSight(H, 0), 422);
  assert.equal(middleInSight(H, 100), 372);
  assert.equal(middleInSight(H, 820), 12);
  assert.equal(middleInSight(H, 900), 0);
});

test('a camera off its subject starts where it stands and has closed the gap in time', () => {
  const now = camera(400, 0, [121, 14.5], 14);
  const wanted = camera(410, 410, [121.25, 14.25], 13);
  const gap = cameraGap(now, wanted);
  assert.deepEqual(withGap(wanted, gap, leftToCatchUp(0)), now);
  assert.deepEqual(withGap(wanted, gap, leftToCatchUp(CATCH_UP_MS)), wanted);
  assert.equal(leftToCatchUp(10 * CATCH_UP_MS), 0);
});

test('a sheet let down before the padding has caught up asks for none below zero', () => {
  const gap = cameraGap(camera(400, 0, [121, 14.5], 14), camera(390, 390, [121, 14.5], 14));
  assert.equal(withGap(camera(100, 100, [121, 14.5], 14), gap, 1).padding, 0);
});

test('a trip is fitted above the sheet up to 70% of the map, and only slides above that', () => {
  assert.equal(heightOutOfFit(H, 100, 0), 100 + 96);
  assert.equal(heightOutOfFit(H, 500, 0), 500 + 96);
  const held = heightOutOfFit(H, H * 0.7, 0);
  assert.equal(heightOutOfFit(H, 700, 0), held);
  assert.equal(heightOutOfFit(H, 820, 0), held);
});

test('a trip framed above a higher sheet keeps that framing, so taking hold moves nothing', () => {
  const framed = framedAbove(H, 680);
  assert.equal(framed, 680);
  assert.equal(heightOutOfFit(H, 680, framed), 680 + 96);
  assert.equal(heightOutOfFit(H, 820, framed), 680 + 96);
});

test('with only a strip left a trip is framed as above a sheet at 70%, to be there as it comes down', () => {
  assert.equal(framedAbove(H, 820), 0);
});

test('a card that closes gives the map back as it found it', () => {
  // Opened at 374, raised to the top, closed to the low cards: the map as the card opened over it.
  assert.equal(givenBack(374, 748, 80), 374);
  // Never raised: nothing moves. Nor where what is under it stands as high.
  assert.equal(givenBack(374, 374, 80), 374);
  assert.equal(givenBack(374, 748, 748), 748);
  // Pulled down to close: the middle above what is under it, as the sheet went down.
  assert.equal(givenBack(374, 30, 80), 80);
});
