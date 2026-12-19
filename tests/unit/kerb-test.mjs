// The kerb a direction is boarded from (kerbOf): KERB_M out from its line on the right of travel,
// so the two ways of a road are boarded from its two sides, and Vice Versa crosses it.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/kerb-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { KERB_M, kerbOf } from '../../src/features/routes/geo/kerb.ts';
import { haversine } from '../../src/shared/utils/geo.ts';

// A stretch of Quezon Avenue's latitude, a few hundred metres each way of AT.
const AT = [121.03, 14.64];
const NORTH = [121.03, 14.643];
const SOUTH = [121.03, 14.637];
const EAST = [121.033, 14.64];
const WEST = [121.027, 14.64];

const near = (a, b, metres = 0.05) => Math.abs(a - b) < metres;

test('northbound, the kerb is east of the line; southbound, west: KERB_M out', () => {
  const north = kerbOf(AT, [AT, NORTH], [SOUTH, AT]);
  assert.ok(north[0] > AT[0], 'east of the line');
  assert.ok(near(north[1], AT[1], 1e-7), 'level with where it is split');
  assert.ok(near(haversine(AT, north), KERB_M));
  const south = kerbOf(AT, [AT, SOUTH], [NORTH, AT]);
  assert.ok(south[0] < AT[0], 'west of the line');
  assert.ok(near(haversine(AT, south), KERB_M));
});

test('eastbound, the kerb is south of the line; westbound, north', () => {
  assert.ok(kerbOf(AT, [AT, EAST], [])[1] < AT[1]);
  assert.ok(kerbOf(AT, [AT, WEST], [])[1] > AT[1]);
});

test('Vice Versa: the other way round the same road is boarded from the other side', () => {
  const papunta = kerbOf(AT, [AT, NORTH], [SOUTH, AT]);
  const balikan = kerbOf(AT, [AT, SOUTH], [NORTH, AT]);
  assert.ok(near(haversine(papunta, balikan), 2 * KERB_M));
});

test('split at the very end, nothing ahead: the heading is read off the way behind', () => {
  const end = kerbOf(NORTH, [NORTH], [SOUTH, AT, NORTH]);
  assert.ok(end[0] > NORTH[0], 'still east, as the line ran north to here');
});

test('a vertex repeated at the split gives no heading of its own: the next step on gives it', () => {
  const kerb = kerbOf(AT, [AT, AT, NORTH], []);
  assert.ok(kerb[0] > AT[0]);
});

test('no heading anywhere, a line of one point: the split itself', () => {
  assert.deepEqual(kerbOf(AT, [AT], [AT]), AT);
});

test('split at a corner, north then east: the kerb is read off the road either side, southeast', () => {
  const kerb = kerbOf(AT, [AT, EAST], [SOUTH, AT]);
  assert.ok(kerb[0] > AT[0], 'east, as the road came north');
  assert.ok(kerb[1] < AT[1], 'south, as the road goes on east');
  assert.ok(near(haversine(AT, kerb), KERB_M));
});

test('a kink a few metres on does not turn the kerb: the heading spans the road, not one step', () => {
  // A step of a metre west-northwest, then on north: still a northbound road, and the kerb east.
  const jog = [AT, [121.02999, 14.640005], [121.02999, 14.643]];
  const kerb = kerbOf(AT, jog, [SOUTH, AT]);
  assert.ok(kerb[0] > AT[0], 'east of the line');
  assert.ok(Math.abs(kerb[1] - AT[1]) * 111320 < 1.5, 'nearly level with the split');
});
