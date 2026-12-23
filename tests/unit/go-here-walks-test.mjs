// Go here's dashed walks (src/features/routes/map/go-here-walk-layers.ts), as frame 11 draws them:
// text/secondary, 3 wide, 2 on and 6 off, round caps, on a halo; and when each is looked for along
// the streets (go-here-street-watch.ts), on a stand-in for the map.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/go-here-walks-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { BASEMAP_COLOURS } from '../../src/design-system/foundation/basemap-colours.ts';
import { TEXT_COLOURS } from '../../src/design-system/foundation/map-colours.ts';
import { LOOK_ZOOM, watchForStreets } from '../../src/features/routes/map/go-here-street-watch.ts';
import {
  GO_HERE_WALKS_SRC,
  WALK_HALO_LAYER,
  WALK_LINE_LAYER,
  goHereWalksData,
} from '../../src/features/routes/map/go-here-walk-layers.ts';
import { STREET_ZOOM } from '../../src/features/routes/map/walk-ways-around.ts';

test('the walk is 3 wide, round at its caps and joins', () => {
  assert.equal(WALK_LINE_LAYER.paint['line-width'], 3);
  assert.equal(WALK_LINE_LAYER.layout['line-cap'], 'round');
  assert.equal(WALK_LINE_LAYER.layout['line-join'], 'round');
});

test('its dashes are 2 px on and 6 off, counted in line widths as MapLibre counts them', () => {
  const [on, off] = WALK_LINE_LAYER.paint['line-dasharray'];
  const width = WALK_LINE_LAYER.paint['line-width'];
  assert.ok(Math.abs(on * width - 2) < 1e-9, `on: ${on * width} px`);
  assert.ok(Math.abs(off * width - 6) < 1e-9, `off: ${off * width} px`);
});

test('its colour is text/secondary, which map-colours-test holds to tokens.css', () => {
  assert.equal(WALK_LINE_LAYER.paint['line-color'], TEXT_COLOURS['text/secondary']);
});

test("the halo lies under it, wider, in the map labels' halo, round as the line", () => {
  assert.equal(WALK_HALO_LAYER.paint['line-color'], BASEMAP_COLOURS['Map/Label/halo']);
  assert.equal(WALK_HALO_LAYER.paint['line-width'], 7);
  assert.equal(WALK_HALO_LAYER.paint['line-opacity'], 0.9);
  assert.equal(WALK_HALO_LAYER.layout['line-cap'], 'round');
  assert.equal(WALK_HALO_LAYER.source, GO_HERE_WALKS_SRC);
  assert.equal(WALK_LINE_LAYER.source, GO_HERE_WALKS_SRC);
  assert.ok(!('line-dasharray' in WALK_HALO_LAYER.paint), 'the halo is solid');
});

const ENDS = {
  start: [121.04, 14.62],
  boardAt: [121.05, 14.61],
  getOffAt: [121.06, 14.6],
  place: [121.07, 14.59],
};
const ROUND = { coordinates: [ENDS.start, [121.05, 14.62], ENDS.boardAt], metres: 2190 };
const along = { ...ROUND, straightBecause: null };

const linesOf = (data) => data.features.map((f) => [f.properties.walk, f.geometry.coordinates]);

test('the data is two straight lines: the start to the boarding hintuan, the stop to the place', () => {
  assert.deepEqual(linesOf(goHereWalksData(ENDS, {})), [
    ['to-board', [ENDS.start, ENDS.boardAt]],
    ['from-stop', [ENDS.getOffAt, ENDS.place]],
  ]);
});

test('a walk found along the streets is that line, the other straight still', () => {
  assert.deepEqual(linesOf(goHereWalksData(ENDS, { 'to-board': along })), [
    ['to-board', ROUND.coordinates],
    ['from-stop', [ENDS.getOffAt, ENDS.place]],
  ]);
});

/**
 * A trip open on a stand-in map: `stopsAt` stops its camera, `draws` draws a frame, as the trip's
 * arrows do each tick. `answers` is why each search finds nothing, null for a walk found.
 */
function tripOn({ zoom, inSight, answers = [] }) {
  const at = { zoom, inSight, isMoving: false, isLoaded: true };
  const heard = new Map();
  const searched = [];
  const found = [];
  const map = {
    on: (name, handle) => heard.set(name, handle),
    off: (name, handle) => heard.get(name) === handle && heard.delete(name),
    triggerRepaint: () => {},
    isMoving: () => at.isMoving,
    getSource: () => ({}),
    isSourceLoaded: () => at.isLoaded,
    getZoom: () => at.zoom,
    getBounds: () => ({ contains: (point) => at.inSight.includes(point) }),
  };
  const streetWalkAround = (_, start) => {
    searched.push(start === ENDS.start ? 'to-board' : 'from-stop');
    return { ...along, straightBecause: answers.shift() ?? null };
  };
  let isOffline = false;
  const load = () =>
    isOffline ? Promise.reject(new Error('offline')) : Promise.resolve({ streetWalkAround });
  const close = watchForStreets(map, ENDS, (walk) => found.push(walk), load);
  const draws = async () => {
    heard.get('render')?.();
    await new Promise((resolve) => setImmediate(resolve));
  };
  return {
    at,
    heard,
    searched,
    found,
    close,
    draws,
    goesOffline: (is) => (isOffline = is),
    stopsAt: async (view) => {
      Object.assign(at, view);
      heard.get('moveend')?.();
      await draws();
    },
  };
}
const TO_BOARD = [ENDS.start, ENDS.boardAt];
const ALL = Object.values(ENDS);

test('the zoom a walk is looked for at is the one the streets are read from', () => {
  assert.equal(LOOK_ZOOM, STREET_ZOOM);
});

test('from far away no walk is looked for; zoomed in on one, that one is, and once', async () => {
  const trip = tripOn({ zoom: 12, inSight: ALL });
  await trip.draws();
  assert.deepEqual(trip.searched, []);
  await trip.stopsAt({ zoom: 16, inSight: TO_BOARD });
  assert.deepEqual(trip.found, ['to-board']);
  // Panned about, and out again: the walk found stands.
  await trip.stopsAt({ zoom: 16.5 });
  await trip.draws();
  await trip.stopsAt({ zoom: 12, inSight: ALL });
  assert.deepEqual(trip.searched, ['to-board']);
  await trip.stopsAt({ zoom: 15 });
  assert.deepEqual(trip.found, ['to-board', 'from-stop']);
  assert.equal(trip.heard.size, 0, 'both answered: nothing listens');
});

test('one end alone in sight is not looked for', async () => {
  const trip = tripOn({ zoom: 17, inSight: [ENDS.start, ENDS.getOffAt] });
  await trip.draws();
  assert.deepEqual(trip.searched, []);
});

test('never looked for while the camera moves or the tiles come in, but once they are', async () => {
  const trip = tripOn({ zoom: 16, inSight: TO_BOARD });
  trip.at.isMoving = true;
  await trip.draws();
  Object.assign(trip.at, { isMoving: false, isLoaded: false });
  await trip.draws();
  assert.deepEqual(trip.searched, []);
  trip.at.isLoaded = true;
  await trip.draws();
  assert.deepEqual(trip.found, ['to-board']);
});

test('moved on while the search is fetched, it waits for the next stop', async () => {
  const trip = tripOn({ zoom: 16, inSight: TO_BOARD });
  const drawn = trip.draws();
  trip.at.isMoving = true;
  await drawn;
  assert.deepEqual(trip.searched, []);
  trip.at.isMoving = false;
  await trip.draws();
  assert.deepEqual(trip.found, ['to-board']);
});

test('streets that give no way are the answer; streets not there yet are looked for again', async () => {
  const none = tripOn({ zoom: 16, inSight: TO_BOARD, answers: ['no-path'] });
  await none.draws();
  await none.stopsAt({ zoom: 17 });
  assert.deepEqual([none.searched, none.found], [['to-board'], []]);
  const later = tripOn({ zoom: 16, inSight: TO_BOARD, answers: ['no-streets'] });
  await later.draws();
  await later.draws();
  assert.deepEqual([later.searched, later.found], [['to-board'], []], 'once a stop');
  await later.stopsAt({ zoom: 17 });
  assert.deepEqual(later.found, ['to-board']);
});

test('a search that cannot be fetched is asked for again at the next stop', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const trip = tripOn({ zoom: 16, inSight: TO_BOARD });
  trip.goesOffline(true);
  await trip.draws();
  assert.equal(warn.mock.callCount(), 1);
  trip.goesOffline(false);
  await trip.stopsAt({ zoom: 16 });
  assert.deepEqual(trip.found, ['to-board']);
});

test('the trip closed, nothing is told of a search still on its way', async () => {
  const trip = tripOn({ zoom: 16, inSight: TO_BOARD });
  const drawn = trip.draws();
  trip.close();
  await drawn;
  assert.deepEqual(trip.found, []);
  assert.equal(trip.heard.size, 0);
});
