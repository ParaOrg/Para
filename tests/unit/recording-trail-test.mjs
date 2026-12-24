// What the map is handed of a recording (src/features/contribute/map/recording-trail.ts):
// a line per walked or ridden run that has somewhere to go, its two ends, and a flag per stop.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/recording-trail-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  NO_TRAIL,
  addRecordingTrail,
  trailData,
} from '../../src/features/contribute/map/recording-trail.ts';
import {
  END_IMAGE,
  FLAG_IMAGE,
  START_IMAGE,
} from '../../src/features/contribute/map/trail-images.ts';

const OUT = [
  [121.0, 14.6],
  [121.001, 14.6],
];
const BACK = [
  [121.001, 14.6],
  [121.0005, 14.6],
];
const LINES = [
  { mode: 'walk', path: OUT },
  { mode: 'ride', path: BACK },
];

/** The layers the trail adds, by id, on a map with nothing on it. */
function layersOf() {
  const layers = [];
  addRecordingTrail({
    getSource: () => undefined,
    hasImage: () => true,
    addSource: () => {},
    addLayer: (layer) => layers.push(layer),
  });
  return layers;
}

test('a line per run, tagged with its mode, and joined where one ends and the next begins', () => {
  const [first, second, ...rest] = trailData({ ...NO_TRAIL, lines: LINES }).features;
  assert.deepEqual([first.properties.mode, second.properties.mode], ['walk', 'ride']);
  assert.deepEqual(first.geometry.coordinates.at(-1), second.geometry.coordinates[0]);
  assert.equal(rest.length, 0, 'a switch of mode leaves no mark of its own');
});

test('a leg with a single point draws no line', () => {
  const data = trailData({ ...NO_TRAIL, lines: [{ mode: 'walk', path: [[121.0, 14.6]] }] });
  assert.equal(data.features.length, 0);
});

test('one colour for the whole ride: dots where it was walked, solid where it was ridden', () => {
  const layers = layersOf();
  const walk = layers.find((l) => l.id === 'recording-trail-walk');
  const ride = layers.find((l) => l.id === 'recording-trail-line');
  assert.equal(walk.paint['line-color'], ride.paint['line-color']);
  assert.equal(walk.paint['line-dasharray'][0], 0, 'a dash of no length is a dot');
  assert.equal(walk.layout['line-cap'], 'round');
  assert.equal(ride.paint['line-dasharray'], undefined);
});

test('where the ride began and ended, each with its own pin, and no end while it goes on', () => {
  const ends = (trail) =>
    trailData(trail)
      .features.filter((f) => f.properties.kind === 'end')
      .map((f) => [f.properties.image, f.geometry.coordinates]);
  assert.deepEqual(ends({ ...NO_TRAIL, startAt: OUT[0], endAt: BACK[1] }), [
    [START_IMAGE, OUT[0]],
    [END_IMAGE, BACK[1]],
  ]);
  assert.deepEqual(ends({ ...NO_TRAIL, startAt: OUT[0] }), [[START_IMAGE, OUT[0]]]);
});

test('a flag per stop, known by its time, the one whose sheet is open marked so', () => {
  const marks = [
    { at: OUT[0], time: 10 },
    { at: OUT[1], time: 20 },
  ];
  const flags = trailData({ ...NO_TRAIL, marks }, 20).features;
  assert.deepEqual(
    flags.map((f) => [f.properties.kind, f.properties.time, f.properties.isOpen]),
    [
      ['mark', 10, false],
      ['mark', 20, true],
    ],
  );
});

test('the flags are always drawn, over the rest of the trail', () => {
  const layers = layersOf();
  const marks = layers.at(-1);
  assert.equal(marks.id, 'recording-trail-marks');
  assert.equal(marks.layout['icon-image'], FLAG_IMAGE);
  assert.equal(marks.layout['icon-allow-overlap'], true);
});
