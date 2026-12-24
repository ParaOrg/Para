// What the map is handed of a recording (src/features/contribute/map/recording-trail.ts):
// a line per walked or ridden run that has somewhere to go, and a dot per switch.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/recording-trail-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  NO_TRAIL,
  addRecordingTrail,
  trailData,
} from '../../src/features/contribute/map/recording-trail.ts';
import { PIN_PX } from '../../src/features/contribute/map/round-pin.ts';
import {
  END_IMAGE,
  FLAG_IMAGE,
  LABEL_IMAGE,
  PIN_SHADOW_ROOM_PX,
  START_IMAGE,
} from '../../src/features/contribute/map/trail-pins.ts';

const OUT = [
  [121.0, 14.6],
  [121.001, 14.6],
];
const BACK = [
  [121.001, 14.6],
  [121.0005, 14.6],
];

test('a line per run, tagged with its mode, and a dot per switch', () => {
  const data = trailData({
    lines: [
      { mode: 'walk', path: OUT },
      { mode: 'ride', path: BACK },
    ],
    markers: [{ at: [121.001, 14.6], mode: 'ride' }],
    marks: [],
  });
  const lines = data.features.filter((f) => f.geometry.type === 'LineString');
  assert.deepEqual(
    lines.map((f) => f.properties.mode),
    ['walk', 'ride'],
  );
  assert.equal(data.features.filter((f) => f.properties.kind === 'switch').length, 1);
});

test('a leg with a single point draws no line', () => {
  const data = trailData({
    lines: [{ mode: 'walk', path: [[121.0, 14.6]] }],
    markers: [],
    marks: [],
  });
  assert.equal(data.features.length, 0);
});

test('the lines join where one ends and the next begins', () => {
  const data = trailData({
    lines: [
      { mode: 'walk', path: OUT },
      { mode: 'ride', path: BACK },
    ],
    markers: [],
    marks: [],
  });
  const [first, second] = data.features;
  assert.deepEqual(first.geometry.coordinates.at(-1), second.geometry.coordinates[0]);
});

test('a pin per mark, drawn as its own kind of point', () => {
  const data = trailData({
    lines: [{ mode: 'walk', path: OUT }],
    markers: [],
    marks: [{ at: [121.0005, 14.6] }, { at: [121.001, 14.6] }],
  });
  const pins = data.features.filter((f) => f.properties.kind === 'mark');
  assert.deepEqual(
    pins.map((f) => f.geometry.coordinates),
    [
      [121.0005, 14.6],
      [121.001, 14.6],
    ],
  );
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

/** The trail's layers, bottom to top, as they are given to a map that has none. */
function trailLayers() {
  const layers = [];
  addRecordingTrail({
    getSource: () => undefined,
    hasImage: () => true,
    addSource: () => {},
    addLayer: (layer) => layers.push(layer),
  });
  return layers;
}

test('a flagged stop is a round pin, its middle on the place, over the rest of the trail', () => {
  const marks = trailLayers().at(-1);
  assert.equal(marks.id, 'recording-trail-marks');
  assert.equal(marks.type, 'symbol');
  assert.equal(marks.layout['icon-image'], FLAG_IMAGE);
  assert.equal(marks.layout['icon-anchor'], undefined, "centred, the map's own way");
  assert.equal(marks.layout['icon-offset'], undefined);
  assert.equal(marks.layout['icon-allow-overlap'], true, 'drawn wherever it is');
});

test('a flagged stop is labelled with its place, and not at all where none is known', () => {
  const trail = { ...NO_TRAIL, marks: [{ at: OUT[0] }, { at: OUT[1] }] };
  const labels = (placeOf) =>
    trailData(trail, placeOf)
      .features.filter((f) => f.properties.kind === 'mark')
      .map((f) => f.properties.label);
  const placeOf = (at) => (at === OUT[0] ? 'Near Anonas' : null);
  assert.deepEqual(labels(placeOf), [`${LABEL_IMAGE}Near Anonas`, undefined]);
  assert.deepEqual(labels(null), [undefined, undefined], 'nor while the places are unread');
});

test('a label stands under its pin, centred on it, and clear of it', () => {
  const label = trailLayers().find((layer) => layer.id === 'recording-trail-labels');
  assert.equal(label.layout['icon-anchor'], 'top', 'centred across, hanging from its top');
  const [across, down] = label.layout['icon-offset'];
  assert.equal(across, 0);
  assert.ok(down + PIN_SHADOW_ROOM_PX > PIN_PX / 2, 'its top is past the edge of the pin');
});

test('a label gives way to every pin and every other label, and to a map zoomed out', () => {
  const layers = trailLayers();
  const at = (id) => layers.findIndex((layer) => layer.id === id);
  const label = layers[at('recording-trail-labels')];
  // The map places its top layers first: what is under them keeps clear of what they took.
  for (const id of ['recording-trail-ends', 'recording-trail-marks']) {
    assert.ok(at(id) > at('recording-trail-labels'), `${id} is placed before the labels`);
    assert.equal(layers[at(id)].layout['icon-ignore-placement'], undefined, `${id} takes its room`);
  }
  assert.equal(label.layout['icon-allow-overlap'], undefined);
  assert.equal(label.minzoom, 14);
});
