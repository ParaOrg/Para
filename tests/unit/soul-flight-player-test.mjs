// The middle in sight's ghost's flights as played (src/features/routes/map/soul-flight-player.ts),
// on a stand-in ghost and clock: a flight out ends at the middle, one home shrunk into the dot; a
// flight cut short (the ghost hidden mid-flight) leaves the ghost at its place, full size, its end
// told once, and draws nothing after; and a flight that cuts another short sets off from where
// that one had got to.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/soul-flight-player-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { soulFlightPlayer } from '../../src/features/routes/map/soul-flight-player.ts';
import { SOUL_FLIGHT_MS } from '../../src/features/routes/map/soul-flight.ts';

const DOT = [-96, 150];

/** A ghost's style and a clock whose frames run only when told to. */
function stage() {
  let time = 0;
  let next = 1;
  const frames = new Map();
  const style = { transform: '' };
  return {
    style,
    stage: {
      style,
      requestFrame: (step) => {
        frames.set(next, step);
        return next++;
      },
      cancelFrame: (frame) => frames.delete(frame),
      now: () => time,
    },
    /** Moves the clock on by `ms` and runs the frames asked for by then, once each. */
    tick(ms) {
      time += ms;
      const due = [...frames.entries()];
      frames.clear();
      for (const [, step] of due) step(time);
    },
    /** Runs frames 16 ms apart till `ms` have gone by. */
    run(ms) {
      for (let gone = 0; gone < ms; gone += 16) this.tick(16);
    },
    get waiting() {
      return frames.size;
    },
  };
}

const scaleOf = (transform) => Number(/scale\(([^)]+)\)/.exec(transform)?.[1] ?? 1);

test('a flight out ends with the ghost at its place, its end told once', () => {
  const s = stage();
  let ends = 0;
  soulFlightPlayer(s.stage).fly(
    'out',
    () => DOT,
    () => ends++,
  );
  assert.ok(scaleOf(s.style.transform) < 0.01, 'it starts from nothing');
  s.run(SOUL_FLIGHT_MS + 50);
  assert.equal(s.style.transform, '');
  assert.equal(ends, 1);
  assert.equal(s.waiting, 0);
});

test('a flight home ends shrunk to nothing in the dot, till the next cut', () => {
  const s = stage();
  let ends = 0;
  const player = soulFlightPlayer(s.stage);
  player.fly(
    'home',
    () => DOT,
    () => ends++,
  );
  s.run(SOUL_FLIGHT_MS + 50);
  assert.equal(s.style.transform, 'translate(-96px, 150px) scale(0)');
  assert.equal(ends, 1);
  player.cut();
  assert.equal(s.style.transform, '');
  assert.equal(ends, 1, 'a cut with nothing playing tells nothing');
});

test('hidden mid-flight home (a card opened): at its place, home told once, nothing drawn after', () => {
  const s = stage();
  let ends = 0;
  const player = soulFlightPlayer(s.stage);
  player.fly(
    'home',
    () => DOT,
    () => ends++,
  );
  s.run(SOUL_FLIGHT_MS / 2);
  player.cut();
  assert.equal(s.style.transform, '');
  assert.equal(ends, 1);
  s.run(SOUL_FLIGHT_MS);
  assert.equal(s.style.transform, '', 'no frame left to shrink it to nothing');
  assert.equal(ends, 1);
});

test('a flight cut short by the next: that one sets off from where it had got to', () => {
  const s = stage();
  const told = [];
  const player = soulFlightPlayer(s.stage);
  player.fly(
    'out',
    () => DOT,
    () => told.push('out'),
  );
  s.run(SOUL_FLIGHT_MS * 0.6);
  const reached = s.style.transform;
  player.fly(
    'home',
    () => DOT,
    () => told.push('home'),
  );
  assert.deepEqual(told, ['out'], "the cut flight's end is told");
  assert.equal(s.style.transform, reached, 'not snapped to the middle');
  s.run(SOUL_FLIGHT_MS + 50);
  assert.deepEqual(told, ['out', 'home']);
  assert.equal(s.style.transform, 'translate(-96px, 150px) scale(0)');
});
