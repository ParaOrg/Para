// What the studio stands on the map for a recording: its rides' names clear of its other pins, the
// images each pin needs, words and all, and the room an opened recording is fitted in beside the panel.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/recording-pins-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { fitRoom } from '../../src/features/studio/contributors/fit-room.ts';
import { imagesOf } from '../../src/features/studio/contributors/pin-images.ts';
import { addPins } from '../../src/features/studio/contributors/pin-layers.ts';
import {
  addRecordingImages,
  FIXED_IMAGES,
} from '../../src/features/studio/contributors/recording-images.ts';
import { recordingPins } from '../../src/features/studio/contributors/recording-pins.ts';

import { T0 } from './fixtures/contribution-ride.mjs';

const MIN = 60_000;
// Two rides north along one street, 5 km each.
const north = (km) => [121, 14.6 + km / 110.574];
const recording = {
  startedAt: T0,
  endedAt: T0 + 40 * MIN,
  box: [121, north(0)[1], 121, north(10)[1]],
};
const ride = (number, from, to) => ({
  mode: 'ride',
  ride: number,
  piece: number,
  line: [north(from), north(to)],
});
const rides = [ride(1, 0, 5), ride(2, 5, 10)];
const point = (kind, km, seconds = 0) => ({ kind, at: north(km), seconds });
const kmOf = ({ at }) => Math.round((at[1] - 14.6) * 110.574 * 100) / 100;
const names = (way) =>
  recordingPins(recording, way, rides, () => '')
    .filter((pin) => pin.kind === 'ride')
    .map(kmOf);

test('a ride has its name at its middle, or moved along to where no flag or end covers it', () => {
  const ends = [point('start', 0), point('end', 10)];
  assert.deepEqual(names(ends), [2.5, 7.5]);
  // A hinto gives way to a name, so it moves none.
  assert.deepEqual(names([...ends, point('hinto', 2.5, 60)]), [2.5, 7.5]);
  const [first, second] = names([...ends, point('flag', 2.4)]);
  assert.ok(Math.abs(first - 2.4) > 1, `Ride 1 at ${first} km, the flag at 2.4`);
  assert.equal(second, 7.5);
});

test('with no spot clear of a pin, the name takes the clearest one on its own ride', () => {
  const crowded = [0.5, 1.5, 2.5, 3.5, 4.9].map((km) => point('flag', km));
  const [first] = names(crowded);
  assert.ok(first > 0 && first < 5);
  assert.ok(Math.min(...crowded.map((pin) => Math.abs(kmOf(pin) - first))) >= 0.49);
});

const pin = (kind, words = '') => ({ kind, at: north(1), words });

test('a ride needs an image of its name, and of it lit, each once; every other pin has one of its own', () => {
  assert.deepEqual(
    [...imagesOf([pin('ride', 'Ride 1'), pin('ride', 'Ride 1')])],
    ['studio-recording-ride:Ride 1', 'studio-recording-ride-lit:Ride 1'],
  );
  const others = [
    pin('start', 'Cubao'),
    pin('end'),
    pin('cut'),
    pin('flag'),
    pin('hinto', '2 min'),
  ];
  assert.equal(imagesOf(others).size, 0);
  assert.ok(FIXED_IMAGES.includes('studio-recording-hinto'));
});

test('a flagged stop stands with its place on the label under it, as on the phone, and no other pin', () => {
  const [start, flag] = recordingPins(
    recording,
    [point('start', 0), point('flag', 2)],
    [],
    ({ kind }) => (kind === 'flag' ? 'Near Anonas' : ''),
  );
  assert.deepEqual([...imagesOf([start, flag])], ['studio-recording-place:Near Anonas']);

  const layers = [];
  addPins({ addSource: () => undefined, addLayer: (layer) => layers.push(layer) });
  const at = (id) => layers.findIndex((layer) => layer.id === `studio-contribution-${id}`);
  const places = layers[at('places')];
  assert.equal(places.layout['icon-anchor'], 'top');
  assert.ok(!places.layout['icon-allow-overlap'], 'the later of two close labels is left out');
  // Under every pin's layer: the map places the topmost first, and a label gives way to them.
  assert.equal(at('places'), 0);
  for (const id of ['marks', 'ends'])
    assert.equal(layers[at(id)].layout['icon-allow-overlap'], true, id);
});

/** A canvas that draws nothing and remembers the words it was given. */
const paper = (written) => {
  const context = new Proxy(
    {
      measureText: (words) => ({
        width: words.length * 6,
        fontBoundingBoxAscent: 9,
        fontBoundingBoxDescent: 3,
      }),
      fillText: (words) => written.push(words),
      getImageData: (_x, _y, width, height) => ({ width, height }),
    },
    { get: (own, name) => own[name] ?? (() => undefined) },
  );
  return { width: 0, height: 0, getContext: () => context };
};

test('the map is given each image it lacks, the words drawn in it, and none twice', (t) => {
  const written = [];
  const before = [globalThis.document, globalThis.Path2D];
  t.after(() => ([globalThis.document, globalThis.Path2D] = before));
  globalThis.document = { createElement: () => paper(written) };
  globalThis.Path2D = class {};
  const images = new Map([['studio-recording-ride:Ride 1', 'there already']]);
  const map = {
    hasImage: (id) => images.has(id),
    addImage: (id, image) => {
      assert.ok(!images.has(id), `${id} added twice`);
      images.set(id, image);
    },
  };
  const worded = imagesOf([pin('ride', 'Ride 1'), pin('ride', 'Ride 2')]);
  addRecordingImages(map, [...FIXED_IMAGES, ...worded]);
  addRecordingImages(map, [...FIXED_IMAGES, ...worded]);
  for (const id of [...FIXED_IMAGES, ...worded]) assert.ok(images.has(id), id);
  assert.equal(images.get('studio-recording-ride:Ride 1'), 'there already');
  assert.equal(written.filter((words) => words === 'Ride 2').length, 2, 'the name, and it lit');
  assert.equal(written.filter((words) => words === 'Ride 1').length, 1, 'only it lit was lacking');
  const wide = images.get('studio-recording-ride:Ride 2').width;
  assert.ok(wide > 'Ride 2'.length * 6, 'wide enough for its words');
});

test('an opened recording is fitted where the panel, the strip and the card On the map are not', () => {
  const computer = { width: 1512, height: 900 };
  const clear = { left: 0, foot: 0, hasMapCard: false };
  assert.deepEqual(fitRoom(computer, clear), { top: 64, right: 104, bottom: 64, left: 64 });
  // The panel is 384 wide, 16 in from the map's left; the strip stands 168 over its foot.
  const full = fitRoom(computer, { left: 400, foot: 168, hasMapCard: true });
  assert.deepEqual(full, { top: 64, right: 328, bottom: 232, left: 464 });
  // Too narrow to clear the card as well: the line is not made smaller for it.
  const tablet = fitRoom({ width: 834, height: 1000 }, { left: 332, foot: 0, hasMapCard: true });
  assert.equal(tablet.right, 104);
  // However much is covered, some of the map is left to fit it in.
  const phone = fitRoom({ width: 390, height: 500 }, { left: 0, foot: 480, hasMapCard: false });
  assert.ok(phone.bottom + phone.top <= 500 - 80);
});
