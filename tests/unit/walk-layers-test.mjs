// The way behind where a route near is boarded (behindColour): a train's own pale, and for a road
// mode, which has none, its own colour taken toward white (paler), never the brand pale.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/walk-layers-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { MAP_COLOURS } from '../../src/design-system/foundation/map-colours.ts';
import { LIVERY_LINE } from '../../src/features/routes/map/livery-line.ts';
import { behindColour, paler } from '../../src/features/routes/map/walk-layers.ts';

test('paler takes each channel the given share of the way to white', () => {
  assert.equal(paler('#000000', 0.5), '#808080');
  assert.equal(paler('#1447e6', 0), '#1447e6');
  assert.equal(paler('#1447e6', 1), '#ffffff');
});

test("a road mode's way behind is its own colour, paler, not the brand pale", () => {
  for (const livery of ['jeep', 'uv-express', 'bus', 'ejeep']) {
    const look = LIVERY_LINE[livery];
    const colour = behindColour(look);
    assert.notEqual(colour, MAP_COLOURS['Map/RouteLine/surface-default'], livery);
    assert.equal(colour, paler(look.line, 0.6), livery);
  }
});

test("a train's way behind is its line's own pale", () => {
  const look = LIVERY_LINE['light-rail-way-one'];
  assert.equal(behindColour(look), look.pale);
});
