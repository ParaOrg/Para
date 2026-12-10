// How a walk is handed to the phone's maps app in Go here
// (src/features/routes/model/maps-app-link.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/maps-app-link-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { mapsAppLink, mapsPlatformOf } from '../../src/features/routes/model/maps-app-link.ts';

test('the platform comes from the user agent', () => {
  assert.equal(mapsPlatformOf('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/126'), 'android');
  assert.equal(mapsPlatformOf('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5) Safari/604'), 'ios');
  assert.equal(mapsPlatformOf('Mozilla/5.0 (iPad; CPU OS 17_5) Safari/604'), 'ios');
  assert.equal(mapsPlatformOf('Mozilla/5.0 (X11; Linux x86_64) Firefox/127'), 'desktop');
  assert.equal(
    mapsPlatformOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605'),
    'desktop',
  );
});

const FROM = [121.0509, 14.6537];
const TO = [121.0583, 14.6091];

test("Android's link names the end and carries its name, latitude first", () => {
  assert.equal(mapsAppLink('android', FROM, TO), 'geo:14.609100,121.058300?q=14.609100,121.058300');
  assert.equal(
    mapsAppLink('android', FROM, TO, 'SM North EDSA'),
    'geo:14.609100,121.058300?q=14.609100,121.058300(SM%20North%20EDSA)',
  );
  assert.equal(
    mapsAppLink('android', FROM, TO, 'SM (North)'),
    'geo:14.609100,121.058300?q=14.609100,121.058300(SM%20%28North%29)',
  );
});

test("iPhone's link names both ends and asks for walking", () => {
  assert.equal(
    mapsAppLink('ios', FROM, TO),
    'maps://?saddr=14.653700,121.050900&daddr=14.609100,121.058300&dirflg=w',
  );
});

test("a computer's link is openstreetmap.org's walking directions, and no link is Google's", () => {
  const link = mapsAppLink('desktop', FROM, TO);
  assert.equal(
    link,
    'https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route=14.653700%2C121.050900%3B14.609100%2C121.058300',
  );
  for (const platform of ['android', 'ios', 'desktop']) {
    assert.doesNotMatch(mapsAppLink(platform, FROM, TO), /google/i);
  }
});
