// The middle in sight's ghost flying out of the commuter's dot and home into it
// (src/features/routes/map/soul-flight.ts): out, a pop from nothing at the dot, a little past full
// size, then the flight to the middle; home, the flight to the dot, a swell and a shrink into it;
// and a dot off the frame met at its edge.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/soul-flight-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pointInBox, soulPose } from '../../src/features/routes/map/soul-flight.ts';

const DOT = [-96, 150];
const near = (a, b) => Math.abs(a - b) < 1e-9;
const samples = (flight) => Array.from({ length: 101 }, (_, i) => soulPose(flight, i / 100, DOT));

test('out: it pops from nothing at the dot, past full size, and ends at the middle', () => {
  const first = soulPose('out', 0, DOT);
  assert.ok(first.scale < 0.01 && near(first.x, DOT[0]) && near(first.y, DOT[1]));
  const biggest = Math.max(...samples('out').map((pose) => pose.scale));
  assert.ok(biggest > 1.05 && biggest < 1.2, `swells to ${biggest}`);
  const last = soulPose('out', 1, DOT);
  assert.ok(near(last.x, 0) && near(last.y, 0) && last.scale === 1);
});

test('out: the pop is at the dot; only then does it fly', () => {
  const popped = samples('out').filter((pose) => pose.scale < 1 - 1e-9);
  assert.ok(popped.every((pose) => near(pose.x, DOT[0]) && near(pose.y, DOT[1])));
});

test('home: it flies at full size to the dot, swells, and shrinks into it to nothing', () => {
  const first = soulPose('home', 0, DOT);
  assert.ok(near(first.x, 0) && near(first.y, 0) && first.scale === 1);
  const flying = samples('home').filter((pose) => !near(pose.x, DOT[0]));
  assert.ok(flying.every((pose) => pose.scale === 1));
  const biggest = Math.max(...samples('home').map((pose) => pose.scale));
  assert.ok(biggest > 1.1 && biggest <= 1.2 + 1e-9, `swells to ${biggest}`);
  const last = soulPose('home', 1, DOT);
  assert.ok(near(last.x, DOT[0]) && near(last.y, DOT[1]));
  assert.ok(Object.is(last.scale, 0), `ends at ${last.scale}`);
});

test('no pose is ever drawn smaller than nothing', () => {
  for (const flight of ['out', 'home']) {
    assert.ok(samples(flight).every((pose) => pose.scale >= 0));
  }
});

test('a dot off the frame is met at the edge on the way to it; one on it, where it is', () => {
  assert.deepEqual(pointInBox([120, 80], [360, 420]), [120, 80]);
  assert.deepEqual(pointInBox([-50, 80], [360, 420]), [0, 80]);
  assert.deepEqual(pointInBox([400, 900], [360, 420]), [360, 420]);
});
