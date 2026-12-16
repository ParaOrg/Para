// The map's container is marked while Satellite's photo is its ground
// (src/features/routes/map/photo-ground.ts), and the trip's labels and circles change their look
// there alone (photo-looks.ts): every drawn design keeps its own.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/photo-ground-test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';

import { DEFAULT_BASEMAP, styleToDraw } from '../../src/features/routes/map/basemap.ts';
import { LINE_SURFACE } from '../../src/features/routes/map/livery-line.ts';
import * as PHOTO_LOOKS from '../../src/features/routes/map/photo-looks.ts';
import {
  PHOTO_GROUND,
  PHOTO_LAYER,
  followPhotoGround,
} from '../../src/features/routes/map/photo-ground.ts';

/** A stand-in for the map: the layers of its style now, its 'styledata', and its container's attributes. */
const standIn = () => {
  const listeners = [];
  let layers = [];
  const attributes = new Set();
  return {
    attributes,
    on(type, listener) {
      assert.equal(type, 'styledata');
      listeners.push(listener);
    },
    getLayer: (id) => layers.find((l) => l.id === id),
    getContainer: () => ({
      toggleAttribute(name, force) {
        if (force) attributes.add(name);
        else attributes.delete(name);
        return force;
      },
    }),
    /** A style arrives, as at the opening or a design switched to: its layers, then 'styledata'. */
    styled(style) {
      layers = style.layers;
      for (const listener of listeners) listener();
    },
  };
};

const POSITRON = {
  version: 8,
  sources: {},
  layers: [
    { id: 'background', type: 'background' },
    { id: 'label_city', type: 'symbol', source: 'openmaptiles', 'source-layer': 'place' },
  ],
};
const SATELLITE = {
  ...DEFAULT_BASEMAP,
  id: 'satellite',
  imagery: { tiles: 'https://photo.example/{z}/{x}/{y}', attribution: '', isLabelled: true },
};

test("Satellite's style draws the photo in the layer the container is marked by", () => {
  const photo = styleToDraw(SATELLITE, POSITRON, true);
  assert.equal(photo.layers[0].id, PHOTO_LAYER);
  assert.equal(
    styleToDraw(DEFAULT_BASEMAP, POSITRON, true).layers.some((l) => l.id === PHOTO_LAYER),
    false,
  );
});

test('the container is marked while the photo is drawn, from the opening through every switch', () => {
  const map = standIn();
  followPhotoGround(map);
  assert.equal(map.attributes.has(PHOTO_GROUND), false, 'nothing drawn yet');

  map.styled(styleToDraw(DEFAULT_BASEMAP, POSITRON, true));
  assert.equal(map.attributes.has(PHOTO_GROUND), false, 'Monochrome is no photo');

  map.styled(styleToDraw(SATELLITE, POSITRON, true));
  assert.equal(map.attributes.has(PHOTO_GROUND), true, 'Satellite marks it');
  map.styled(styleToDraw(SATELLITE, POSITRON, false));
  assert.equal(map.attributes.has(PHOTO_GROUND), true, 'its labels hidden, still the photo');

  map.styled(styleToDraw(DEFAULT_BASEMAP, POSITRON, true));
  assert.equal(map.attributes.has(PHOTO_GROUND), false, 'a drawn design takes the mark off');
});

test('every photo look is a variant of the attribute the container is marked with, and nothing else', () => {
  const { PHOTO_DOT, PHOTO_LINE_RING, PHOTO_PILL, PHOTO_POINTER, PHOTO_RAIL } = PHOTO_LOOKS;
  const classes = [
    PHOTO_PILL,
    PHOTO_POINTER,
    ...Object.values(PHOTO_LINE_RING),
    ...Object.values(PHOTO_RAIL),
  ]
    .join(' ')
    .split(' ');
  for (const name of classes) assert.ok(name.startsWith(`in-${PHOTO_GROUND}:`), name);
  // The circle's white is its one look off the photo: Content/inverse, as before.
  assert.deepEqual(PHOTO_DOT.split(' '), [
    'bg-content-inverse',
    `in-${PHOTO_GROUND}:bg-surface-inverse`,
  ]);
});

test("on the photo a circle rings in the line's own colour, LINE_SURFACE's", () => {
  for (const [livery, rail] of Object.entries(PHOTO_LOOKS.PHOTO_RAIL)) {
    assert.equal(rail, `in-${PHOTO_GROUND}:${LINE_SURFACE[livery]}`, livery);
  }
  for (const [colour, ring] of Object.entries(PHOTO_LOOKS.PHOTO_LINE_RING)) {
    assert.equal(
      ring,
      `in-${PHOTO_GROUND}:${LINE_SURFACE[colour].replace(/^bg-/, 'ring-')}`,
      colour,
    );
  }
});
