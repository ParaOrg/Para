// Where a text pasted into the studio's search says to look
// (src/features/studio/maps/pasted-location.ts): coordinates, a Google Maps, OpenStreetMap or
// Apple Maps link, or a "geo:" link, read on the device. A short link can't be read offline, a
// point outside the Philippines is refused, and anything else is searched as a name.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/pasted-location-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parsePastedLocation,
  pastedLocationSchema,
} from '../../src/features/studio/maps/pasted-location.ts';

const QUIAPO = { status: 'found', point: [120.9844, 14.5988] };

test('coordinates, with a comma, a space or degree signs, latitude first', () => {
  for (const text of [
    '14.5988, 120.9844',
    '14.5988,120.9844',
    '14.5988 120.9844',
    '  14.5988°, 120.9844° ',
    '+14.5988, +120.9844',
  ]) {
    assert.deepEqual(parsePastedLocation(text), QUIAPO, text);
  }
  assert.deepEqual(parsePastedLocation('14.6, 121'), { status: 'found', point: [121, 14.6] });
});

test('a stray "%" in a link never throws', () => {
  for (const text of [
    'https://www.google.com/maps/place/50%/@14.5988,120.9844,17z',
    'https://www.google.com/maps/place/A%E0%A4/@14.5988,120.9844,17z',
  ]) {
    assert.deepEqual(parsePastedLocation(text), QUIAPO, text);
  }
});

test('a Google Maps link: its pin, else its view, else its query', () => {
  const place =
    'https://www.google.com/maps/place/Quiapo+Church/@14.5990,120.9830,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d14.5988!4d120.9844!16s%2Fm%2F02';
  assert.deepEqual(parsePastedLocation(place), QUIAPO);
  assert.deepEqual(
    parsePastedLocation('https://www.google.com/maps/@14.5988,120.9844,17z'),
    QUIAPO,
  );
  assert.deepEqual(parsePastedLocation('https://www.google.com/maps?q=14.5988,120.9844'), QUIAPO);
  assert.deepEqual(parsePastedLocation('https://maps.google.com/?q=14.5988%2C120.9844'), QUIAPO);
  assert.deepEqual(
    parsePastedLocation('https://www.google.com/maps/search/?api=1&query=14.5988,120.9844'),
    QUIAPO,
  );
  assert.deepEqual(
    parsePastedLocation('https://www.google.com.ph/maps/@14.5988,120.9844,15z?entry=ttu'),
    QUIAPO,
  );
});

test('an OpenStreetMap link: its marker, else its view', () => {
  assert.deepEqual(
    parsePastedLocation(
      'https://www.openstreetmap.org/?mlat=14.5988&mlon=120.9844#map=17/14.6/121',
    ),
    QUIAPO,
  );
  assert.deepEqual(
    parsePastedLocation('https://www.openstreetmap.org/#map=17/14.5988/120.9844'),
    QUIAPO,
  );
  assert.deepEqual(
    parsePastedLocation('https://www.openstreetmap.org/way/123#map=19.5/14.5988/120.9844&layers=N'),
    QUIAPO,
  );
});

test('an Apple Maps link, by ll or q', () => {
  assert.deepEqual(
    parsePastedLocation('https://maps.apple.com/?ll=14.5988,120.9844&q=Quiapo%20Church'),
    QUIAPO,
  );
  assert.deepEqual(parsePastedLocation('https://maps.apple.com/?q=14.5988,120.9844'), QUIAPO);
});

test('a geo: link, plain or as Android writes it', () => {
  assert.deepEqual(parsePastedLocation('geo:14.5988,120.9844'), QUIAPO);
  assert.deepEqual(parsePastedLocation('geo:14.5988,120.9844;u=35'), QUIAPO);
  assert.deepEqual(parsePastedLocation('GEO:0,0?q=14.5988,120.9844(Quiapo Church)'), QUIAPO);
});

test('a short Google link is named as one: it cannot be read without asking Google', () => {
  assert.deepEqual(parsePastedLocation('https://maps.app.goo.gl/AbCdEf123'), {
    status: 'short-link',
  });
  assert.deepEqual(parsePastedLocation('https://goo.gl/maps/AbCdEf123'), { status: 'short-link' });
});

test('a map link with no point in it says so', () => {
  for (const text of [
    'https://www.google.com/maps/place/Quiapo+Church',
    'https://www.openstreetmap.org/way/123',
    'https://maps.apple.com/?q=Quiapo%20Church',
    'geo:somewhere',
  ]) {
    assert.deepEqual(parsePastedLocation(text), { status: 'no-point' }, text);
  }
});

test('a point outside the Philippines is refused, a swapped pair and an impossible one too', () => {
  for (const text of [
    '35.6812, 139.7671',
    '120.9844, 14.5988',
    '14.5988, 200.5',
    'https://www.google.com/maps/@51.5074,-0.1278,12z',
    'geo:-33.8688,151.2093',
  ]) {
    assert.deepEqual(parsePastedLocation(text), { status: 'outside' }, text);
  }
});

test('the edges of the box are inside', () => {
  assert.deepEqual(parsePastedLocation('4.0, 116.0'), { status: 'found', point: [116, 4] });
  assert.deepEqual(parsePastedLocation('22.0, 127.0'), { status: 'found', point: [127, 22] });
});

test('names, partial typing, other links and whole numbers are searched as words', () => {
  for (const text of [
    '',
    'Quiapo',
    'SM North EDSA',
    '14.5988',
    '14.5988,',
    '5 6',
    'Route 5 6',
    'https://example.com/?q=14.5988,120.9844',
    'https://www.google.com/search?q=14.5988,120.9844',
    'https://www.google.com/maps/@14.5988',
    'https://google.com.evil.example/maps/@14.5988,120.9844,17z',
  ]) {
    const parsed = parsePastedLocation(text);
    assert.ok(parsed === null || parsed.status === 'no-point', text);
  }
  assert.equal(parsePastedLocation('Quiapo'), null);
  assert.equal(parsePastedLocation('https://google.com.evil.example/maps/@14.5988,120.9844'), null);
  assert.equal(parsePastedLocation('https://example.com/?q=14.5988,120.9844'), null);
});

test('every answer passes its own schema', () => {
  for (const text of ['14.5988, 120.9844', 'https://maps.app.goo.gl/x', '35.6, 139.7', 'geo:x']) {
    assert.ok(pastedLocationSchema.safeParse(parsePastedLocation(text)).success, text);
  }
});
