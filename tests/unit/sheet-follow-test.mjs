// The map following the sheet over it: where the middle in sight is, how the camera catches up with
// it, and how a trip taken in whole is fitted above it (sheet-follow-camera.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ghostInView,
  lookAtGhost,
  lookAtTrip,
} from '../../src/features/routes/map/camera-subject.ts';
import { followSheet } from '../../src/features/routes/map/sheet-follow.ts';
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
import { tellSheetMoved } from '../../src/shared/ui/sheet-moved.ts';

const H = 844;
const camera = (above, padding, center, zoom) => ({
  above,
  padding,
  center,
  zoom,
  bearing: 0,
  pitch: 0,
});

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

/** The explore cards, which carry no `data-snap`. */
const EXPLORE = {};
/** The routes near, resting on the map. */
const NEAR = { snap: 'free', resting: '' };

/**
 * A phone's map that follows its sheet, in a world of pixels: a flat stand-in for MapLibre, its
 * `centre` the y on the ground under the middle its padding leaves. `frames` plays the frames asked
 * for, 20 ms apart, until none is.
 */
function phone(t) {
  const real = { ...globalThis };
  let now = 0;
  let queue = [];
  Object.assign(globalThis, {
    requestAnimationFrame: (step) => queue.push(step),
    cancelAnimationFrame: () => {},
  });
  t.mock.method(performance, 'now', () => now);
  t.after(() =>
    Object.assign(globalThis, {
      requestAnimationFrame: real.requestAnimationFrame,
      cancelAnimationFrame: real.cancelAnimationFrame,
    }),
  );
  const host = new EventTarget();
  const rect = { top: 0, bottom: H, left: 0, right: 390, width: 390, height: H };
  const container = {
    clientWidth: 390,
    clientHeight: H,
    dataset: {},
    closest: () => host,
    getBoundingClientRect: () => rect,
  };
  const on = new Map();
  const view = { centre: 1000, padding: 0, zoom: 14 };
  const middle = () => Math.max(0, H - view.padding) / 2;
  const map = {
    on: (type, f) => on.set(type, [...(on.get(type) ?? []), f]),
    once: () => {},
    fire: (type, e = {}) => (on.get(type) ?? []).forEach((f) => f(e)),
    getContainer: () => container,
    getCanvas: () => container,
    getPadding: () => ({ bottom: view.padding }),
    getCenter: () => ({ lng: 0, lat: view.centre }),
    unproject: ([, y]) => ({ lng: 0, lat: view.centre + y - middle() }),
    getZoom: () => view.zoom,
    getBearing: () => 0,
    getPitch: () => 0,
    isMoving: () => false,
    redraw: () => {},
    cameraForBounds: () => ({ center: [0, 50], zoom: 11 }),
    easeTo({ center, zoom, padding, offset }, e) {
      map.fire('movestart', e);
      Object.assign(view, { zoom, padding: padding.bottom });
      view.centre = center[1] - offset[1];
      map.fire('moveend', e);
    },
  };
  const frames = () => {
    for (let i = 0; i < 100 && queue.length > 0; i++) {
      now += 20;
      const steps = queue;
      queue = [];
      for (const step of steps) step(now);
    }
  };
  /** A card, or one of the first sheets on the map (the explore cards). */
  const sheet = (covers, dataset = { snap: 'free' }) => ({
    covers,
    dataset,
    isConnected: true,
    hidden: false,
    getAnimations: () => [],
    getBoundingClientRect() {
      return { ...rect, top: H - this.covers };
    },
  });
  const place = (on, covers, isHeld = false, beforeFrames = () => {}) => {
    on.covers = covers;
    tellSheetMoved(host, { sheet: on, isHeld });
    beforeFrames();
    frames();
  };
  followSheet(map);
  /** The y on the ground at the top of the screen: what moves as the map does. */
  const top = () => view.centre - middle();
  return { map, view, sheet, place, top };
}

test('a sheet raised takes the map up half as far, and a card that opens leaves it alone', (t) => {
  const { sheet, place, top } = phone(t);
  const first = sheet(400);
  place(first, 400);
  const was = top();
  place(first, 600, true);
  assert.equal(top(), was + 100);
  place(first, 100);
  assert.equal(top(), was - 150);
  // Another over it, higher: nothing moves. Then that one nudged: no more than a nudge's worth.
  first.hidden = true;
  const second = sheet(400);
  place(second, 400);
  assert.equal(top(), was - 150);
  place(second, 402, true);
  assert.equal(top(), was - 149);
});

test('a card raised and closed gives the map back', (t) => {
  const { sheet, place, top } = phone(t);
  place(sheet(80, EXPLORE), 80);
  const was = top();
  const card = sheet(400);
  place(card, 400);
  place(card, 800);
  assert.equal(top(), was + 200);
  card.isConnected = false;
  place(sheet(80, EXPLORE), 80);
  assert.equal(top(), was);
});

test('a trip taken in whole is kept whole only while it is in view', (t) => {
  const { map, view, sheet, place } = phone(t);
  const card = sheet(400);
  place(card, 400);
  lookAtTrip(map, {
    bounds: [
      [0, 0],
      [1, 100],
    ],
    abovePx: 400,
  });
  place(card, 500);
  assert.equal(view.zoom, 11);
  view.zoom = 15;
  // Its card closed, or another trip's in its place (useOverview).
  lookAtTrip(map, null);
  place(card, 300);
  assert.equal(view.zoom, 15);
});

test('the map waits for a flight, and lets go under the commuter’s hand', (t) => {
  const { map, sheet, place, top } = phone(t);
  const card = sheet(400);
  place(card, 400);
  const was = top();
  map.fire('movestart', { appMove: true });
  place(card, 500, true);
  assert.equal(top(), was);
  map.fire('moveend', { appMove: true });
  place(card, 500, true);
  assert.equal(top(), was + 50);
  map.fire('touchstart');
  place(card, 700, true);
  assert.equal(top(), was + 50);
});

test('a card opening over the explore cards, lowered before, moves nothing', (t) => {
  const { sheet, place, top } = phone(t);
  const explore = sheet(300, EXPLORE);
  place(explore, 300);
  place(explore, 80);
  const was = top();
  explore.isConnected = false;
  place(sheet(422), 422);
  assert.equal(top(), was);
});

test('a card that leaves for another that opens moves nothing, lowered before or not', (t) => {
  const { sheet, place, top } = phone(t);
  const list = sheet(422);
  place(list, 422);
  place(list, 80);
  const was = top();
  list.isConnected = false;
  place(sheet(422), 422);
  assert.equal(top(), was);
});

test('a flight under way wins over the card that closes: its place stays where it landed', (t) => {
  const { map, sheet, place, top } = phone(t);
  const near = sheet(422, NEAR);
  place(near, 422);
  const card = sheet(422);
  place(card, 422);
  place(card, 788);
  const was = top();
  map.fire('movestart', { appMove: true });
  card.isConnected = false;
  place(near, 422);
  map.fire('moveend', { appMove: true });
  place(near, 422);
  assert.equal(top(), was);
});

test('a raised card closed gives the map back whatever the ghost reads as it comes out again', (t) => {
  const { map, sheet, place, top } = phone(t);
  const near = sheet(422, NEAR);
  place(near, 422);
  const card = sheet(422);
  place(card, 422);
  const was = top();
  place(card, 788);
  // The card gone and its sheet back, the ghost reads the middle before the next frame (settle).
  card.isConnected = false;
  place(near, 422, false, () => lookAtGhost(map, [0, 1234]));
  assert.equal(top(), was);
  // That point is let go of, for the ghost to read the middle afresh.
  assert.equal(ghostInView(map), null);
});

test('the ghost’s point, off the middle as the routes near came in, is the one kept there', (t) => {
  const { map, view, sheet, place } = phone(t);
  const explore = sheet(80, EXPLORE);
  place(explore, 80);
  lookAtGhost(map, [0, 1000 - 40]);
  explore.isConnected = false;
  const near = sheet(422, NEAR);
  place(near, 422);
  place(near, 432, true);
  assert.equal(view.centre, 960);
});

test('the routes near coming in the explore cards’ place tell the ghost of no move', (t) => {
  const { map, sheet, place } = phone(t);
  const explore = sheet(300, EXPLORE);
  place(explore, 300);
  place(explore, 80);
  const seen = [];
  map.on('movestart', (e) => seen.push(e.sheetMiddleY));
  explore.isConnected = false;
  place(sheet(422, NEAR), 422);
  assert.deepEqual(seen, [null]);
});
