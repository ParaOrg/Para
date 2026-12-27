import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  areEntryPointsSame,
  areFactsAsStored,
  areTicksSame,
  isBoxAsStored,
  isLineAsStored,
} from '../../src/features/studio/panels/is-as-stored.ts';

const A = [121.05, 14.6];
const B = [121.06, 14.61];
const C = [121.07, 14.62];
const road = (from, to) => ({ snap: 'snapped', coordinates: [from, to] });
const byHand = (from, to) => ({ snap: 'freehand', coordinates: [from, to] });
const stored = { controlPoints: [A, B, C], segments: [road(A, B), road(B, C)] };

test('a line is as stored when a save would write the same points and stretches', () => {
  assert.equal(isLineAsStored(stored, stored), true);
  // The router's own digits, which a save rounds away.
  const unrounded = { ...stored, controlPoints: [[A[0] + 1e-9, A[1] - 1e-9], B, C] };
  assert.equal(isLineAsStored(unrounded, stored), true);
  // A stretch's streets are read off the road it already follows.
  const named = [{ ...road(A, B), streets: [{ name: 'Aurora', metres: 9 }] }, road(B, C)];
  assert.equal(isLineAsStored({ ...stored, segments: named }, stored), true);
});

test('a line is not as stored once a point or a stretch differs', () => {
  const moved = { ...stored, controlPoints: [A, [B[0] + 1e-5, B[1]], C] };
  assert.equal(isLineAsStored(moved, stored), false);
  assert.equal(isLineAsStored({ controlPoints: [A, C], segments: [road(A, C)] }, stored), false);
  // The same points, one stretch by hand.
  assert.equal(isLineAsStored({ ...stored, segments: [road(A, B), byHand(B, C)] }, stored), false);
  // The same points, a stretch more or fewer than is stored.
  assert.equal(isLineAsStored({ ...stored, segments: [road(A, B)] }, stored), false);
  assert.equal(isLineAsStored(stored, { ...stored, segments: [road(A, B)] }), false);
  // The same points and kinds, another road between two of them.
  const detour = [{ snap: 'snapped', coordinates: [A, C, B] }, road(B, C)];
  assert.equal(isLineAsStored({ ...stored, segments: detour }, stored), false);
});

const facts = { signboard: '', mode: 'jeepney', via: '', headId: '', tailId: '', isLoop: false };
const route = {
  signboard: null,
  mode: 'bus',
  via: 'Aurora',
  headHotspotId: 'a',
  tailHotspotId: 'b',
};
const asRoute = { ...facts, mode: 'bus', via: 'Aurora ', headId: 'a', tailId: 'b' };

test("the route's facts are as stored until one of them, or an end, differs", () => {
  assert.equal(areFactsAsStored(asRoute, route), true, 'spaces a save trims are no change');
  for (const change of [
    { signboard: 'X' },
    { mode: 'uv' },
    { via: '' },
    { headId: 'c' },
    { tailId: 'c' },
  ])
    assert.equal(areFactsAsStored({ ...asRoute, ...change }, route), false, JSON.stringify(change));
});

test("a new route's mode is a change only from the one it opened on", () => {
  assert.equal(areFactsAsStored(facts, null), true);
  assert.equal(areFactsAsStored({ ...facts, mode: 'bus' }, null, 'bus'), true);
  assert.equal(areFactsAsStored(facts, null, 'bus'), false);
});

test('an ikot has no ends to differ, and a new route has nothing stored', () => {
  const ikot = { ...route, headHotspotId: null, tailHotspotId: null, isLoop: true };
  assert.equal(areFactsAsStored({ ...asRoute, isLoop: true }, ikot), true);
  assert.equal(areFactsAsStored(facts, null), true);
  assert.equal(areFactsAsStored({ ...facts, isLoop: true }, null), false);
  assert.equal(areFactsAsStored({ ...facts, headId: 'a' }, null), false);
});

test("a hotspot's fields are as stored as a save would keep them, until one differs", () => {
  const box = { name: 'Boni', informal: 'Boni Tunnel', line: 'MRT-3', bound: 'Northbound' };
  assert.equal(isBoxAsStored({ ...box, name: ' Boni ' }, box), true, 'spaces a save trims');
  const same = { ...box, informal: null };
  assert.equal(isBoxAsStored({ ...box, informal: 'boni' }, same), true, 'the name said again');
  for (const change of [{ name: 'Bony' }, { informal: '' }, { line: null }, { bound: null }])
    assert.equal(isBoxAsStored({ ...box, ...change }, box), false, JSON.stringify(change));
  const nothing = { name: '', informal: '', line: null, bound: null };
  assert.equal(isBoxAsStored(nothing, null), true);
  assert.equal(isBoxAsStored({ ...nothing, name: 'Boni' }, null), false);
});

test("a terminal's ticks differ by which, not by their order; entry points by order and bound", () => {
  assert.equal(areTicksSame(new Set(['a', 'b']), new Set(['b', 'a'])), true);
  assert.equal(areTicksSame(new Set(['a']), new Set(['b'])), false);
  assert.equal(areTicksSame(new Set(['a']), new Set(['a', 'b'])), false);
  const [north, both] = [
    { bound: 'Northbound', at: A },
    { bound: 'Both', at: B },
  ];
  assert.equal(areEntryPointsSame([north, both], [{ ...north }, { ...both }]), true);
  assert.equal(areEntryPointsSame([both, north], [north, both]), false);
  assert.equal(areEntryPointsSame([{ ...north, bound: 'Both' }], [north]), false);
  assert.equal(areEntryPointsSame([north], [north, both]), false);
});
