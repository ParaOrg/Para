// The way behind where a route near is boarded (behindColour): a train's own pale, and for a road
// mode, which has none, its own colour taken toward white (paler), never the brand pale.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/walk-layers-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { MAP_COLOURS } from '../../src/design-system/foundation/map-colours.ts';
import { LIVERY_LINE } from '../../src/features/routes/map/livery-line.ts';
import { behindColour, paler } from '../../src/features/routes/map/walk-layers.ts';

test('paler takes black the whole share of the way to white, a lighter colour less, white none', () => {
  assert.equal(paler('#000000', 0.5), '#808080');
  assert.equal(paler('#ffffff', 0.6), '#ffffff');
  assert.equal(paler('#1447e6', 0), '#1447e6');
});

test("a light mode's way behind still shows: E-Jeep's and UV Express's greys move little", () => {
  const step = (hex) =>
    Number.parseInt(paler(hex, 0.6).slice(1, 3), 16) - Number.parseInt(hex.slice(1, 3), 16);
  assert.ok(step('#d4d4d4') < 10, 'E-Jeep');
  assert.ok(step('#a1a1a1') < 30, 'UV Express');
  assert.ok(step('#1447e6') > 40, 'Jeep, dark, moves more');
});

test('paler leaves a colour it cannot read as it is, never NaN', () => {
  assert.equal(paler('rgb(1, 2, 3)', 0.6), 'rgb(1, 2, 3)');
  assert.equal(paler('#abc', 0.6), '#abc');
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
