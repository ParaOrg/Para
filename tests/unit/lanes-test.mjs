// Each road mode's lane across the road (src/features/routes/model/lanes.ts): jeep in the centre,
// UV Express +1, bus −1, E-Jeep +2, the EDSA Carousel −2; P2P and the tricycle by the colour they
// wear; trains and the ferry none.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/lanes-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANE, laneOf } from '../../src/features/routes/model/lanes.ts';
import { transportModeSchema } from '../../src/features/routes/model/direction-schema.ts';

/** A direction of `mode`, its route carrying `routeCode` when one is given. Sample data. */
const directionOf = (mode, routeCode) => ({
  id: `${mode}-out`,
  routeId: mode,
  route: { id: mode, mode, ...(routeCode === undefined ? {} : { routeCode }) },
});

const EXPECTED = {
  jeepney: 0,
  e_jeepney: 2,
  uv_express: 1,
  bus: -1,
  p2p: 1,
  tricycle: 0,
  lrt: null,
  mrt: null,
  ferry: null,
  busway: -2,
};

test('every transport mode has its lane, and every mode is named here', () => {
  assert.deepEqual(Object.keys(EXPECTED).sort(), [...transportModeSchema.options].sort());
  for (const [mode, lane] of Object.entries(EXPECTED)) {
    assert.equal(laneOf(directionOf(mode)), lane, mode);
  }
});

test("a train has no lane with its line's code or without it, nor the ferry with its own", () => {
  assert.equal(laneOf(directionOf('lrt', 'LRT-1')), null);
  assert.equal(laneOf(directionOf('lrt', 'LRT-2')), null);
  assert.equal(laneOf(directionOf('mrt', 'MRT-3')), null);
  assert.equal(laneOf(directionOf('mrt', null)), null);
  assert.equal(laneOf(directionOf('ferry', 'PRFS')), null);
});

test("P2P takes UV Express's lane and the tricycle the jeep's, as they wear their colours", () => {
  assert.equal(laneOf(directionOf('p2p')), LANE['uv-express']);
  assert.equal(laneOf(directionOf('tricycle')), LANE.jeep);
});

test('the lanes run centre out: jeep, then UV Express and bus either side, then E-Jeep and the Carousel', () => {
  assert.deepEqual(LANE, { jeep: 0, 'uv-express': 1, bus: -1, ejeep: 2, 'edsa-carousel': -2 });
});
