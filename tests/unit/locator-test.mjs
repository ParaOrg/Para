// The LocatorButton's rules (src/features/locator/locator-rules.ts and
// locator-motion.ts, the owner's 3870:5408, 2026-10-01): the button's look
// for where the camera is, where a tap takes it, the zooms its "1000 ft" and
// "200 ft" come to, the phone's compass read; and the speed worked out from the
// fixes when the browser gives none.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/locator-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCURACY_MAX_M,
  ACCURACY_MIN_M,
  COMPASS_SCALE_M,
  TRACKED_SCALE_M,
  circleRadius,
  afterTap,
  commuterCamera,
  modeFor,
  indicatorScale,
  trackedZoom,
} from '../../src/features/locator/locator-rules.ts';
import {
  apart,
  compassHeading,
  fixFrom,
  speedFrom,
} from '../../src/features/locator/locator-motion.ts';
import { noteFor } from '../../src/features/locator/locator-note.ts';
import { cameraEase, glideDot } from '../../src/features/locator/glide-dot.ts';
import { M_PER_DEG, SCALE_PX, metresPerPixel, zoomForScale } from '../../src/shared/utils/geo.ts';

/** A point `east` metres east and `north` metres north of 121.05, 14.70: sample geometry, not the map. */
const at = (east, north = 0) => [
  121.05 + east / (M_PER_DEG * Math.cos((14.7 * Math.PI) / 180)),
  14.7 + north / M_PER_DEG,
];
const fix = (point, time) => ({ at: point, time });

test('the button: LocationOff with no fix, TrackOwnLocation until the camera is on it', () => {
  assert.equal(modeFor('free', false), 'LocationOff');
  assert.equal(modeFor('tracked', false), 'LocationOff');
  assert.equal(modeFor('compass', false), 'LocationOff');
  assert.equal(modeFor('free', true), 'TrackOwnLocation');
  assert.equal(modeFor('tracked', true), 'TrackedLocation');
  assert.equal(modeFor('compass', true), 'TracksTheMapBasedOnCompassFacing');
});

test('a tap: to the commuter, then round tracked ⇄ compass on a phone', () => {
  assert.equal(afterTap('free', true), 'tracked');
  assert.equal(afterTap('tracked', true), 'compass');
  assert.equal(afterTap('compass', true), 'tracked');
});

test('a tap with no compass (a laptop) stays tracked: it only comes back to the commuter', () => {
  assert.equal(afterTap('free', false), 'tracked');
  assert.equal(afterTap('tracked', false), 'tracked');
});

test('zoom: the scale bar reads 200 m per 100 px tracked and in the compass view; the circle 40 to 80 m', () => {
  const tracked = zoomForScale(TRACKED_SCALE_M, 14.7);
  // Measured back with the map's own scale: 100 px come out as asked.
  assert.ok(Math.abs(metresPerPixel(14.7, tracked) * SCALE_PX - TRACKED_SCALE_M) < 0.01);
  assert.equal(zoomForScale(COMPASS_SCALE_M, 14.7), tracked);
  assert.ok(tracked > 15 && tracked < 15.5, `${tracked}`);
  assert.equal(circleRadius(3), ACCURACY_MIN_M);
  assert.equal(circleRadius(60), 60);
  assert.equal(circleRadius(1000), ACCURACY_MAX_M);
});

test("compass: Safari's own heading, else an absolute alpha turned round, and the screen's turn added", () => {
  assert.equal(compassHeading({ alpha: 10, absolute: false, webkitCompassHeading: 45 }, 0), 45);
  assert.equal(compassHeading({ alpha: 90, absolute: true }, 0), 270);
  assert.equal(compassHeading({ alpha: 0, absolute: true }, 0), 0);
  // Held sideways, its top turned right: the screen faces 90° further round.
  assert.equal(compassHeading({ alpha: 0, absolute: true }, 90), 90);
  assert.equal(compassHeading({ alpha: null, absolute: false, webkitCompassHeading: 300 }, 90), 30);
});

test('compass: below zero, Safari has no heading yet', () => {
  assert.equal(compassHeading({ alpha: 10, absolute: false, webkitCompassHeading: -1 }, 0), null);
});

test('compass: an alpha relative to wherever the phone started is no heading', () => {
  assert.equal(compassHeading({ alpha: 120, absolute: false }, 0), null);
  assert.equal(compassHeading({ alpha: null, absolute: true }, 0), null);
});

test('apart: the short way round', () => {
  assert.equal(apart(350, 10), 20);
  assert.equal(apart(10, 350), 20);
  assert.equal(apart(0, 180), 180);
  assert.equal(apart(90, 90), 0);
});

test('speed: nothing to go on is standing still', () => {
  assert.equal(speedFrom([]), 0);
  assert.equal(speedFrom([fix(at(0), 0)]), 0);
});

test('speed: fixes under 2 s apart are not read as a sprint', () => {
  // 50 m in a second would be 180 km/h: GPS jitter, not the commuter.
  assert.equal(speedFrom([fix(at(0), 0), fix(at(0, 50), 1000)]), 0);
});

test('speed: a walk, measured against the newest fix at least 2 s older, not the first', () => {
  const walk = speedFrom([fix(at(0), 0), fix(at(0, 14), 10_000)]);
  assert.ok(Math.abs(walk - 1.4) < 0.01, `${walk} m/s`);
  // From the first fix it would be 104 m in 10 s; from the fix 2 s back it is 4 m in 2 s.
  const fixes = [fix(at(0), 0), fix(at(0, 100), 8_000), fix(at(0, 104), 10_000)];
  assert.ok(Math.abs(speedFrom(fixes) - 2) < 0.01, `${speedFrom(fixes)} m/s`);
});

test('the dot and cone: full size from street level, smaller zoomed out, never under 54 %', () => {
  assert.equal(indicatorScale(18), 1);
  assert.equal(indicatorScale(16), 1);
  assert.ok(Math.abs(indicatorScale(14) - 0.77) < 1e-9, `${indicatorScale(14)}`);
  assert.equal(indicatorScale(12), 0.54);
  assert.equal(indicatorScale(8), 0.54);
  for (let z = 8; z < 18; z += 0.5)
    assert.ok(indicatorScale(z) <= indicatorScale(z + 0.5), `grows with zoom at ${z}`);
});

test("a tap to the commuter keeps the map's zoom, unless it is further out than 2 km", () => {
  const far = zoomForScale(2000, 14.7);
  const street = zoomForScale(200, 14.7);
  // The scale bar at 2 km or under: the commuter's height stays.
  assert.equal(trackedZoom(16, 14.7), 16);
  assert.equal(trackedZoom(far, 14.7), far);
  assert.equal(trackedZoom(19, 14.7), 19);
  // Further out (the city at 11): in to 200 m.
  assert.equal(trackedZoom(far - 0.01, 14.7), street);
  assert.equal(trackedZoom(11, 14.7), street);
});

/** A position as the browser's watch hands it over. */
const position = (point, time, extra = {}) => ({
  coords: {
    longitude: point[0],
    latitude: point[1],
    accuracy: 5,
    speed: null,
    ...extra,
  },
  timestamp: time,
});

test("a fix keeps the browser's speed when it gives one, else works it out from the run", () => {
  const first = fixFrom(position(at(0), 1000, { speed: 7 }), [], 99_000);
  assert.equal(first.fix.speed, 7);
  assert.equal(first.fix.time, 1000);
  // Zero is a speed too; a negative one, or none, is not.
  assert.equal(fixFrom(position(at(0), 1000, { speed: 0 }), [], 0).fix.speed, 0);
  const run = [fix(at(0), 0)];
  for (const speed of [null, -1]) {
    const next = fixFrom(position(at(10), 5000, { speed }), run, 0);
    assert.ok(Math.abs(next.fix.speed - 2) < 0.01, `${next.fix.speed}`);
  }
});

test('a fix joins a run of the last 15 s, and takes its time from the position or from now', () => {
  const run = [fix(at(0), 0), fix(at(1), 10_000), fix(at(2), 14_000)];
  const next = fixFrom(position(at(3), 16_000), run, 0);
  assert.deepEqual(
    next.run.map((f) => f.time),
    [10_000, 14_000, 16_000],
  );
  assert.equal(next.fix.time, 16_000);
  // No timestamp from the browser: now stands in for it.
  assert.equal(fixFrom(position(at(3), 0), [], 123).fix.time, 123);
});

const locatedAt = { at: [121.05, 14.7], accuracy: 5, speed: 0, time: 0 };

test('the tracked camera: on the fix at the kept zoom, flat, north up', () => {
  const view = commuterCamera({
    camera: 'tracked',
    fix: locatedAt,
    turn: 80,
    keptZoom: 16.5,
    mapBearing: 33,
    tapped: false,
  });
  assert.deepEqual(view.center, locatedAt.at);
  assert.equal(view.zoom, 16.5);
  assert.equal(view.pitch, 0);
  assert.equal(view.bearing, 0);
});

test('the tracked camera keeps the tilt it is given: 3D stays tilted', () => {
  const view = commuterCamera({
    camera: 'tracked',
    fix: locatedAt,
    turn: null,
    keptZoom: 16.5,
    mapBearing: 0,
    tapped: false,
    restPitch: 55,
  });
  assert.equal(view.pitch, 55);
  assert.equal(view.bearing, 0);
});

test("the compass camera: 200 m on the scale bar, at the chosen view's tilt, turned the way the phone faces, else as the map is", () => {
  const turned = commuterCamera({
    camera: 'compass',
    fix: locatedAt,
    turn: 80,
    keptZoom: 16.5,
    mapBearing: 33,
    tapped: false,
    restPitch: 55,
  });
  assert.equal(turned.zoom, zoomForScale(COMPASS_SCALE_M, 14.7));
  assert.equal(turned.pitch, 55);
  assert.equal(turned.bearing, 80);
  const unturned = commuterCamera({
    camera: 'compass',
    fix: locatedAt,
    turn: null,
    keptZoom: 16.5,
    mapBearing: 33,
    tapped: false,
  });
  assert.equal(unturned.bearing, 33);
  assert.equal(unturned.pitch, 0);
});

test('the camera takes 800 ms on a tap or a change of the card, 400 on a fix', () => {
  const view = (tapped) =>
    commuterCamera({
      camera: 'tracked',
      fix: locatedAt,
      turn: null,
      keptZoom: 16,
      mapBearing: 0,
      tapped,
    });
  assert.equal(view(true).duration, 800);
  assert.equal(view(false).duration, 400);
});

/** The commuter's marker at `start`, and a page whose frames and clock the test turns. */
function dotAt(t, start, { lessMotion = false } = {}) {
  const { window, requestAnimationFrame, cancelAnimationFrame } = globalThis;
  let now = 0;
  let waiting = null;
  t.mock.method(performance, 'now', () => now);
  Object.assign(globalThis, {
    window: { matchMedia: () => ({ matches: lessMotion }) },
    requestAnimationFrame: (step) => {
      waiting = step;
      return 1;
    },
    cancelAnimationFrame: () => {
      waiting = null;
    },
  });
  t.after(() => Object.assign(globalThis, { window, requestAnimationFrame, cancelAnimationFrame }));
  let place = start;
  const marker = {
    getLngLat: () => ({ lng: place[0], lat: place[1] }),
    isBetweenPixels: false,
    setSubpixelPositioning: (isBetween) => {
      marker.isBetweenPixels = isBetween;
      return marker;
    },
    setLngLat: (to) => {
      place = to;
      return marker;
    },
  };
  /** The next frame, `ms` after the glide began. */
  const frameAt = (ms) => {
    now = ms;
    const step = waiting;
    waiting = null;
    step?.();
  };
  const eastM = () => (place[0] - at(0)[0]) * M_PER_DEG * Math.cos((14.7 * Math.PI) / 180);
  return { marker, frameAt, eastM, isMoving: () => waiting !== null };
}

test("the dot's easing is the camera's: cubic-bezier(0.25, 0.1, 0.25, 1)", () => {
  // The same points as CSS's `ease`, which is that curve.
  for (const [time, along] of [
    [0, 0],
    [0.25, 0.4085],
    [0.5, 0.8024],
    [0.75, 0.9605],
    [1, 1],
  ])
    assert.ok(Math.abs(cameraEase(time) - along) < 0.0005, `${time}: ${cameraEase(time)}`);
});

test('the dot glides to a near fix in the 400 ms the camera takes', (t) => {
  const dot = dotAt(t, at(0));
  glideDot(dot.marker, at(10));
  assert.equal(dot.eastM(), 0);
  dot.frameAt(200);
  assert.ok(Math.abs(dot.eastM() - 8.02) < 0.01, `${dot.eastM()} m`);
  assert.ok(dot.marker.isBetweenPixels);
  dot.frameAt(400);
  assert.deepEqual(dot.marker.getLngLat(), { lng: at(10)[0], lat: at(10)[1] });
  assert.ok(!dot.marker.isBetweenPixels, 'at rest on a whole pixel');
  assert.ok(!dot.isMoving());
});

test('a glide stopped by the next fix is taken on from where the dot is', (t) => {
  const dot = dotAt(t, at(0));
  const stop = glideDot(dot.marker, at(10));
  dot.frameAt(200);
  stop();
  assert.ok(!dot.isMoving());
  glideDot(dot.marker, at(20));
  assert.ok(Math.abs(dot.eastM() - 8.02) < 0.01);
  dot.frameAt(600);
  assert.ok(Math.abs(dot.eastM() - 20) < 0.001);
});

test('a fix over 200 m away is jumped to', (t) => {
  const far = dotAt(t, at(0));
  glideDot(far.marker, at(201));
  assert.ok(Math.abs(far.eastM() - 201) < 0.1);
  assert.ok(!far.isMoving());
});

test('with less motion asked for, every fix is jumped to', (t) => {
  const still = dotAt(t, at(0), { lessMotion: true });
  glideDot(still.marker, at(10));
  assert.ok(Math.abs(still.eastM() - 10) < 0.001);
  assert.ok(!still.isMoving());
});

test('a compass refused is said only while the location is on: never in place of its own notes', () => {
  const refused = { noFix: false, isHushed: false, isTurnRefused: true };
  assert.equal(noteFor({ ...refused, status: 'on' }).title, 'Can’t turn the map');
  assert.equal(noteFor({ ...refused, status: 'denied' }).title, 'Location is off for this site');
  assert.equal(noteFor({ ...refused, status: 'asking' }), undefined);
  assert.equal(noteFor({ ...refused, status: 'on', isTurnRefused: false }), null);
});
