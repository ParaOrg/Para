// A ride's time where it is shown outside its own screen (src/shared/utils/ride-clock.ts): the clock,
// and the words a screen reader hears, which must hold still within a minute.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/ride-clock-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rideClockTime, rideTimeInWords } from '../../src/shared/utils/ride-clock.ts';

test('the clock counts minutes and seconds, and hours once there is one', () => {
  assert.equal(rideClockTime(0), '0:00');
  assert.equal(rideClockTime(7.9), '0:07');
  assert.equal(rideClockTime(724), '12:04');
  assert.equal(rideClockTime(3599), '59:59');
  assert.equal(rideClockTime(3723), '1:02:03');
  assert.equal(rideClockTime(-3), '0:00');
});

test('the words change once a minute', () => {
  assert.equal(rideTimeInWords(59), 'under a minute');
  assert.equal(rideTimeInWords(60), '1 minute');
  assert.equal(rideTimeInWords(720), rideTimeInWords(779));
  assert.equal(rideTimeInWords(724), '12 minutes');
  assert.equal(rideTimeInWords(3600), '1 hour');
  assert.equal(rideTimeInWords(2 * 3600 + 5 * 60), '2 hours 5 minutes');
});
