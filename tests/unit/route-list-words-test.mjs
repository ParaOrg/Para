// What the studio's route list says of what was tapped (src/features/studio/panels/route-list-words.ts):
// its heading, which way its routes go, the vehicles it can be narrowed to, and a pick with nothing in it.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/route-list-words-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  goingWords,
  listTitle,
  noneWords,
  vehiclesIn,
} from '../../src/features/studio/panels/route-list-words.ts';

const direction = (id, mode, [east, north]) => ({
  id,
  routeId: id,
  reversed: false,
  name: `${id} → B`,
  shape: {
    type: 'LineString',
    coordinates: [
      [121, 14.7],
      [121 + east, 14.7 + north],
    ],
  },
  route: { mode, via: null, isLoop: false },
});
const EAST = direction('a', 'jeepney', [0.05, 0]);
const NORTH = direction('b', 'bus', [0, 0.05]);

test('the heading counts what the tap hit', () => {
  assert.equal(listTitle(9, 0, 'every-line'), '9 routes on this road');
  assert.equal(listTitle(2, 0, 'both-ways'), '2 directions of this route');
  assert.equal(listTitle(1, 2, 'every-line'), '2 hotspots and 1 route here');
  assert.equal(listTitle(0, 2, 'every-line'), '2 hotspots here');
});

test('the way most of them go; none for an empty list', () => {
  assert.equal(goingWords([EAST, NORTH, { ...EAST, id: 'c' }]), 'Going east');
  assert.equal(goingWords([]), null);
});

test('a chip for each vehicle in the list, and for one still picked with none this way round', () => {
  assert.deepEqual(vehiclesIn([EAST, NORTH], []), [
    { mode: 'jeep', count: 1 },
    { mode: 'bus', count: 1 },
  ]);
  assert.deepEqual(vehiclesIn([EAST], ['bus']), [
    { mode: 'jeep', count: 1 },
    { mode: 'bus', count: 0 },
  ]);
});

test('a pick with nothing in it is named', () => {
  assert.equal(noneWords(['bus']), 'No bus routes here');
  assert.equal(noneWords(['jeep', 'bus']), 'No jeep or bus routes here');
});
