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
 * arrows do each tick, and `drawsIfAsked` one only if the map was asked for it. `answers` is what
 * each search finds, in turn: a way's metres, or why there is none; past them, a way of 2190 m.
 * `at.tiles` are the tiles in, and `at.isWhole` says they are all of them.
 */
function tripOn({ zoom, inSight, answers = [], ends = ENDS, tiles = 'all', isWhole = true }) {
  const at = {
    zoom,
    inSight,
    tiles,
    isWhole,
    isMoving: false,
    isLoaded: true,
    hasSource: true,
    asked: 0,
  };
  const heard = new Map();
  const searched = [];
  const found = [];
  let isAsked = false;
  const map = {
    on: (name, handle) => heard.set(name, handle),
    off: (name, handle) => heard.get(name) === handle && heard.delete(name),
    triggerRepaint: () => (isAsked = true),
    isMoving: () => at.isMoving,
    getSource: () => (at.hasSource ? {} : undefined),
    isSourceLoaded: () => at.isLoaded,
    getZoom: () => at.zoom,
    getBounds: () => ({ contains: (point) => at.inSight.includes(point) }),
  };
  const streetAnswerAround = (_, start, end, seen) => {
    at.asked += 1;
    if (seen.has(at.tiles)) return null;
    searched.push(start === ends.start ? 'to-board' : 'from-stop');
    const answer = answers.shift() ?? ROUND.metres;
    const isFound = typeof answer === 'number';
    return {
      walk: {
        coordinates: isFound ? ROUND.coordinates : [start, end],
        metres: isFound ? answer : 100,
        straightBecause: isFound ? null : answer,
      },
      tilesName: at.tiles,
      isWhole: at.isWhole,
    };
  };
  let isOffline = false;
  const load = () =>
    isOffline ? Promise.reject(new Error('offline')) : Promise.resolve({ streetAnswerAround });
  const close = watchForStreets(
    map,
    ends,
    (walk, { metres }) => found.push(`${walk} ${metres}`),
    load,
  );
  const draws = async () => {
    isAsked = false;
    heard.get('render')?.();
    await new Promise((resolve) => setImmediate(resolve));
  };
  const drawsIfAsked = async () => {
    if (isAsked) await draws();
  };
  return {
    at,
    heard,
    searched,
    found,
    close,
    draws,
    drawsIfAsked,
    goesOffline: (is) => (isOffline = is),
    stopsAt: async (view) => {
      Object.assign(at, view);
      heard.get('moveend')?.();
      await drawsIfAsked();
    },
    /** A tile of `sourceId` comes in, the camera at rest. */
    tileComes: async (view, sourceId = 'openmaptiles') => {
      Object.assign(at, view);
      heard.get('sourcedata')?.({ sourceId, tile: {} });
      await drawsIfAsked();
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
  await trip.drawsIfAsked();
  assert.deepEqual(trip.searched, []);
  await trip.stopsAt({ zoom: 16, inSight: TO_BOARD });
  assert.deepEqual(trip.found, ['to-board 2190']);
  // Panned about, and out again: the walk found stands.
  await trip.stopsAt({ zoom: 16.5 });
  await trip.draws();
  await trip.stopsAt({ zoom: 12, inSight: ALL });
  assert.deepEqual(trip.searched, ['to-board']);
  await trip.stopsAt({ zoom: 15 });
  assert.deepEqual(trip.found, ['to-board 2190', 'from-stop 2190']);
  assert.equal(trip.heard.size, 0, 'both answered: nothing listens');
});

test('a map at rest is asked for the frame a walk is looked for at, as the trip opens and at each stop', async () => {
  const near = tripOn({ zoom: 16, inSight: TO_BOARD });
  await near.drawsIfAsked();
  assert.deepEqual(near.found, ['to-board 2190']);
  const far = tripOn({ zoom: 12, inSight: ALL });
  await far.draws();
  await far.stopsAt({ zoom: 16, inSight: TO_BOARD });
  assert.deepEqual(far.found, ['to-board 2190']);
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
  assert.deepEqual(trip.found, ['to-board 2190']);
});

test('with the basemap switched off its source, it is looked for once the source is back', async () => {
  const trip = tripOn({ zoom: 16, inSight: TO_BOARD });
  trip.at.hasSource = false;
  await trip.draws();
  assert.deepEqual(trip.searched, []);
  trip.at.hasSource = true;
  await trip.draws();
  assert.deepEqual(trip.found, ['to-board 2190']);
});

test('moved on while the search is fetched, it waits for the next stop', async () => {
  const trip = tripOn({ zoom: 16, inSight: TO_BOARD });
  const drawn = trip.draws();
  trip.at.isMoving = true;
  await drawn;
  assert.deepEqual(trip.searched, []);
  trip.at.isMoving = false;
  await trip.draws();
  assert.deepEqual(trip.found, ['to-board 2190']);
});

test('no way in part of the tiles is looked for again as more come in, never twice in the same', async () => {
  for (const because of ['no-path', 'detour', 'no-streets']) {
    const trip = tripOn({
      zoom: 16,
      inSight: TO_BOARD,
      tiles: 'some',
      isWhole: false,
      answers: [because],
    });
    await trip.draws();
    await trip.draws();
    assert.equal(trip.at.asked, 1, 'its tiles are not even read at each frame the arrows draw');
    await trip.stopsAt({ zoom: 17 });
    await trip.stopsAt({ zoom: 16 });
    assert.deepEqual([trip.searched.length, trip.found], [1, []], because);
    await trip.stopsAt({ tiles: 'all', isWhole: true });
    assert.deepEqual(trip.found, ['to-board 2190'], because);
  }
});

test('no way with every tile in is the answer', async () => {
  const trip = tripOn({ zoom: 16, inSight: TO_BOARD, answers: ['no-path'] });
  await trip.draws();
  await trip.stopsAt({ tiles: 'all, one zoom deeper' });
  assert.deepEqual([trip.searched, trip.found], [['to-board'], []]);
});

test('a tile that comes in with the camera at rest is looked in; another source’s is not', async () => {
  const trip = tripOn({
    zoom: 16,
    inSight: TO_BOARD,
    tiles: '',
    isWhole: false,
    answers: ['no-streets'],
  });
  await trip.draws();
  await trip.tileComes({ tiles: 'all' }, 'saved-routes');
  assert.deepEqual(trip.found, []);
  await trip.tileComes({});
  assert.deepEqual(trip.found, ['to-board 2190']);
});

test('a way found in part of the tiles gives way once, to a shorter one', async () => {
  const part = { zoom: 16, inSight: TO_BOARD, tiles: '1', isWhole: false };
  const trip = tripOn({ ...part, answers: [849, 845, 'no-path', 755, 600] });
  await trip.draws();
  assert.deepEqual(trip.found, ['to-board 849']);
  await trip.stopsAt({ tiles: '2' });
  await trip.stopsAt({ tiles: '3' });
  assert.deepEqual(trip.found, ['to-board 849'], 'neither a few metres less nor straight again');
  trip.at.isMoving = true;
  await trip.tileComes({ tiles: '4' });
  assert.deepEqual(trip.found, ['to-board 849'], 'not while the map moves');
  await trip.stopsAt({ isMoving: false });
  assert.deepEqual(trip.found, ['to-board 849', 'to-board 755']);
  await trip.stopsAt({ tiles: '5' });
  assert.deepEqual(trip.found, ['to-board 849', 'to-board 755'], 'once');
});

test('a walk under 30 m stays straight, never looked for', async () => {
  const north = (metres) => [ENDS.start[0], ENDS.start[1] + metres / 111_195];
  for (const [metres, isSought] of [
    [29, false],
    [31, true],
  ]) {
    const ends = { ...ENDS, boardAt: north(metres) };
    const trip = tripOn({ zoom: 16, inSight: [ends.start, ends.boardAt], ends });
    await trip.draws();
    assert.equal(trip.searched.length > 0, isSought, `${metres} m`);
  }
});

test('a search that cannot be fetched is asked for again at the next stop', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const trip = tripOn({ zoom: 16, inSight: TO_BOARD });
  trip.goesOffline(true);
  await trip.draws();
  assert.equal(warn.mock.callCount(), 1);
  trip.goesOffline(false);
  await trip.stopsAt({ zoom: 16 });
  assert.deepEqual(trip.found, ['to-board 2190']);
});

test('the trip closed, nothing is told of a search still on its way', async () => {
  const trip = tripOn({ zoom: 16, inSight: TO_BOARD });
  const drawn = trip.draws();
  trip.close();
  await drawn;
  assert.deepEqual(trip.found, []);
  assert.equal(trip.heard.size, 0);
});
