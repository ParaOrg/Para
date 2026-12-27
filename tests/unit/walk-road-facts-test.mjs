// The road facts the walking profile and the walk suite share (scripts/router/road-facts.mjs): the
// halves of dual carriageways, and the crossing points where a big road may be crossed on the
// ground.
//
//   node --test tests/unit/walk-road-facts-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  findCrossingPoints,
  findHalves,
  readWays,
  roadFactsText,
} from '../../scripts/router/road-facts.mjs';

// España's halves run 44 m apart, each one way; Recto is a one-way street alone; a slip lane links
// them. Quirino is drawn in two pieces: Leon Street meets the second 21.5 m from the first's start,
// a service road far along it, and a link road at its end. Bonifacio has a signalled crossing.
const OPL = [
  'n90 v1 dV c0 t i0 u Thighway=crossing,crossing=traffic_signals x121.09y14.6',
  'w1 v1 dV c0 t i0 u Thighway=primary,oneway=yes,name=Espa%f1%a Nn1x121.0y14.6,n2x121.01y14.6',
  'w2 v1 dV c0 t i0 u Thighway=primary,oneway=-1,name=Espa%f1%a Nn3x121.0y14.6004,n4x121.01y14.6004',
  'w3 v1 dV c0 t i0 u Thighway=primary,oneway=yes,name=Recto Nn5x121.0y14.61,n6x121.01y14.61',
  'w4 v1 dV c0 t i0 u Thighway=primary_link,oneway=yes Nn2x121.01y14.6,n7x121.011y14.601',
  'w5 v1 dV c0 t i0 u Thighway=primary,name=Taft Nn8x121.0y14.62,n9x121.01y14.62',
  'w60 v1 dV c0 t i0 u Thighway=primary,name=Quirino Nn61x121.07y14.6,n62x121.0701y14.6',
  'w61 v1 dV c0 t i0 u Thighway=primary,name=Quirino Nn62x121.0701y14.6,n63x121.0702y14.6,n66x121.075y14.6,n68x121.078y14.6',
  'w62 v1 dV c0 t i0 u Thighway=residential,name=Leon Nn63x121.0702y14.6,n64x121.0702y14.601',
  'w63 v1 dV c0 t i0 u Thighway=service Nn65x121.075y14.599,n66x121.075y14.6',
  'w64 v1 dV c0 t i0 u Thighway=secondary_link Nn67x121.078y14.599,n68x121.078y14.6',
  'w70 v1 dV c0 t i0 u Thighway=primary,name=Bonifacio Nn91x121.08y14.6,n90x121.09y14.6',
];

const index = await readWays(OPL);

test('a one-way big road with its pair the other way is a half; a one-way street is not', () => {
  const halves = findHalves(index);
  assert.ok(halves.has('1') && halves.has('2'), 'España, both ways');
  assert.ok(!halves.has('3'), 'Recto, one way alone');
  assert.ok(!halves.has('5'), 'Taft, both ways on one line');
  assert.ok(halves.has('4'), 'a one-way link is a slip lane');
});

test("a street within 30 m is a crossing point, the road's next piece followed", () => {
  const points = findCrossingPoints(index);
  assert.ok(points.has(63), 'where Leon Street meets');
  assert.ok(points.has(61), "21.5 m back, on the road's other piece");
  assert.ok(!points.has(66), 'a service road is no street');
  assert.ok(points.has(68), 'a link road is a street');
  assert.ok(points.has(90), 'a crossing with its own signals');
  assert.ok(!points.has(91), 'nothing near');
});

test('the profile reads them as lines of h and c', () => {
  const lines = roadFactsText(index).trim().split('\n');
  assert.ok(lines.includes('h 1') && lines.includes('c 63'));
  assert.ok(lines.every((line) => /^[hc] \d+$/.test(line)));
});
