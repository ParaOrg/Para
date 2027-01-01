// How long the map's camera flies to a far place (src/features/routes/map/flight.ts): MapLibre's
// own time for a near one, the limit for a far one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flightMs, flyTo } from '../../src/features/routes/map/flight.ts';

/** A phone's map at `zoom` over Cubao, which notes the flight it is asked for. */
function phoneMap(zoom = 16, coveredPx = 0) {
  const asked = [];
  return {
    asked,
    getContainer: () => ({ clientWidth: 390, clientHeight: 844 }),
    getZoom: () => zoom,
    getPadding: () => ({ top: 0, bottom: coveredPx, left: 0, right: 0 }),
    getCenter: () => ({ lng: 121.0526, lat: 14.6195 }),
    project: () => ({ x: 195, y: 422 }),
    unproject: () => ({ lng: 121.0526, lat: 14.6195 }),
    flyTo: (camera) => asked.push(camera),
  };
}

/** The page's tokens, as getComputedStyle gives them. */
function withLimit(t, value) {
  const { document, getComputedStyle } = globalThis;
  globalThis.document = { documentElement: {} };
  globalThis.getComputedStyle = () => ({
    getPropertyValue: (name) => (name === '--transition-duration-flight' ? value : ''),
  });
  t.after(() => Object.assign(globalThis, { document, getComputedStyle }));
}

/** Metres a pixel covers at zoom 16 over Metro Manila. */
const M_PER_PX = 1.1565;

test('a flight left to itself takes as long as MapLibre takes', () => {
  // Timed in a browser, street to street on a phone: MapLibre 6.7.0's flyTo, less its last frame.
  for (const [metres, zoomBy, ms] of [
    [300, 0, 359],
    [1000, 0, 1063],
    [4000, 0, 2497],
    [28_000, 0, 4765],
  ]) {
    const ours = flightMs({ spanPx: 844, pathPx: metres / M_PER_PX, zoomBy });
    assert.ok(Math.abs(ours - ms) < 10, `${metres} m: ${ours} ms, not ${ms}`);
  }
});

test('a flight that only zooms takes its time from the zoom', () => {
  const closer = flightMs({ spanPx: 844, pathPx: 0, zoomBy: 2 });
  assert.equal(Math.round(closer), Math.round((1000 * Math.log(4)) / 1.42 / 1.2));
  assert.equal(flightMs({ spanPx: 844, pathPx: 0, zoomBy: -2 }), closer);
  assert.equal(flightMs({ spanPx: 844, pathPx: 0, zoomBy: 0 }), 0);
});

test('a far place is reached in the limit, the camera otherwise as asked', (t) => {
  withLimit(t, '2000ms');
  const map = phoneMap();
  const camera = { center: [121.0437, 14.4195], zoom: 16, offset: [0, -100] };
  flyTo(map, camera);
  assert.deepEqual(map.asked, [{ ...camera, duration: 2000 }]);
});

test('a near place keeps the time MapLibre gives it', (t) => {
  withLimit(t, '2000ms');
  const map = phoneMap();
  const camera = { center: [121.0546, 14.6215], zoom: 16 };
  flyTo(map, camera);
  assert.deepEqual(map.asked, [{ ...camera, offset: [0, 0] }]);
});

test('where a place lands is told from the map’s middle, whatever sheet the camera stands clear of', (t) => {
  withLimit(t, '2000ms');
  const map = phoneMap(16, 400);
  flyTo(map, { center: [121.0546, 14.6215], zoom: 16, offset: [0, -200] });
  flyTo(map, { center: [121.0546, 14.6215], zoom: 16 });
  // MapLibre aims 200 px above the map's own middle already.
  assert.deepEqual(
    map.asked.map((camera) => camera.offset),
    [
      [0, 0],
      [0, 200],
    ],
  );
});
