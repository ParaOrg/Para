// The three steps of a way in Go here (src/features/routes/cards/go-here-steps.ts), its last
// hintuan ridden past read off a made-up line as the search finds it (one-ride-options.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/go-here-steps-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { goHereSteps } from '../../src/features/routes/cards/go-here-steps.ts';
import { oneRideOptions } from '../../src/features/routes/model/one-ride-options.ts';
import { haversine } from '../../src/shared/utils/geo.ts';

const METRES_PER_DEGREE = haversine([121, 14], [121, 15]);
const at = (northM) => [121, 14 + northM / METRES_PER_DEGREE];
const hintuan = (name, northM, extra = {}) => ({
  id: name,
  name,
  informal: null,
  kind: 'hintuan',
  point: { type: 'Point', coordinates: at(northM) },
  ...extra,
});

/** The steps from `fromM` to `toM` up a line that stops at these hintuans, in order. */
function stepsPast(hotspots, fromM, toM, endName = 'UST España', streetWalks = {}) {
  const index = {
    directions: [
      {
        id: 'D',
        name: 'Cubao → Divisoria',
        route: { isLoop: false },
        shape: { type: 'LineString', coordinates: [at(0), at(4000)] },
      },
    ],
    hotspots,
    links: hotspots.map(({ id }, sequence) => ({ directionId: 'D', hotspotId: id, sequence })),
  };
  const [option] = oneRideOptions(at(fromM), at(toM), index).options;
  return goHereSteps({ option, endName }, streetWalks);
}

const CUBAO = hintuan('Aurora Blvd – Cubao', 0);
const LACSON = hintuan('Lacson Ave', 2000);
const UST = hintuan('España Blvd – UST', 3000);

test('walk to board, ride, and walk on, each walk to the nearest 10 m', () => {
  assert.deepEqual(stepsPast([CUBAO, LACSON, UST], -178, 3091), [
    {
      mark: 'start',
      title: 'Walk to Aurora Blvd – Cubao',
      detail: 'About 180 m in a straight line',
      isWalk: true,
    },
    {
      mark: 'hintuan',
      title: 'Ride to España Blvd – UST',
      detail: 'Get off at the hintuan after Lacson Ave',
      isWalk: false,
    },
    {
      mark: 'end',
      title: 'Walk to UST España',
      detail: 'About 90 m in a straight line',
      isWalk: true,
    },
  ]);
});

test('a walk found along the streets is said by its own length, the other as the straight line it is', () => {
  const details = (streetWalks) =>
    stepsPast([CUBAO, LACSON, UST], -178, 3091, 'UST España', streetWalks).map((s) => s.detail);
  const found = { coordinates: [], metres: 236, straightBecause: null };
  const ride = 'Get off at the hintuan after Lacson Ave';
  assert.deepEqual(details({ 'to-board': found }), [
    '3 min walk · 240 m',
    ride,
    'About 90 m in a straight line',
  ]);
  assert.deepEqual(details({ 'from-stop': found }), [
    'About 180 m in a straight line',
    ride,
    '3 min walk · 240 m',
  ]);
});

test('with no hintuan between, the ride says nothing of one before', () => {
  assert.equal(stepsPast([CUBAO, UST], 0, 3000)[1].detail, null);
});

test('a hintuan is named as its row on a trip is, by its informal name', () => {
  const steps = stepsPast([CUBAO, { ...LACSON, informal: 'Dangwa' }, UST], 0, 3000);
  assert.equal(steps[1].detail, 'Get off at the hintuan after Dangwa');
});

test('the ride says which stop to get off at by its own word, and wears its disc', () => {
  const rideTo = (extra) => {
    const { mark, detail } = stepsPast([CUBAO, LACSON, { ...UST, ...extra }], 0, 3000)[1];
    return [mark, detail];
  };
  assert.deepEqual(rideTo({ line: 'LRT-2' }), [
    'hintuan',
    'Get off at the station after Lacson Ave',
  ]);
  assert.equal(rideTo({ line: 'EDSA-C' })[1], 'Get off at the station after Lacson Ave');
  assert.equal(rideTo({ line: 'PRFS' })[1], 'Get off at the ferry terminal after Lacson Ave');
  assert.deepEqual(rideTo({ kind: 'terminal' }), [
    'terminal',
    'Get off at the terminal after Lacson Ave',
  ]);
});

test('swapped, the last walk is to the commuter', () => {
  assert.equal(
    stepsPast([CUBAO, LACSON, UST], 0, 3000, 'your location')[2].title,
    'Walk to your location',
  );
});
