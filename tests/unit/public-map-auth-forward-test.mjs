// Where the public map sends an auth result that landed on it (src/app/public-map/auth-forward.ts):
// an email change to the contributor page where it is on, and to the map's own clean address
// where it is off (docs/adr/0019), so the Worker's 302 back to / can't loop on the kept fragment;
// a reset, an invite or a refused link to the studio; anything else stays.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/public-map-auth-forward-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { addressForAuthResult } from '../../src/app/public-map/auth-forward.ts';

const at = (search = '', hash = '', pathname = '/') => ({ pathname, search, hash });

const EMAIL_CHANGES = [
  at('', '#access_token=a&refresh_token=b&type=email_change&expires_in=3600'),
  at('?token_hash=abc&type=email_change'),
  at('', '#error=access_denied&error_code=otp_expired&type=email_change'),
];

test('where the contributor page is on, an email change goes to it, query and fragment kept', () => {
  for (const address of EMAIL_CHANGES) {
    assert.equal(
      addressForAuthResult(address, true),
      `/contribute/${address.search}${address.hash}`,
      address.search + address.hash,
    );
  }
});

test('where the contributor page is off, an email change lands on the map, query and fragment cleared', () => {
  for (const address of EMAIL_CHANGES) {
    assert.equal(addressForAuthResult(address, false), '/', address.search + address.hash);
  }
});

test('the map it lands on forwards nowhere, so a 302 back to / ends there', () => {
  const cleared = addressForAuthResult(EMAIL_CHANGES[0], false);
  assert.equal(addressForAuthResult(at('', '', cleared ?? ''), false), null);
});

test('a reset, an invite or a refused link goes to the studio wherever the contributor page is', () => {
  for (const isOn of [true, false]) {
    for (const address of [
      at('', '#access_token=a&type=recovery'),
      at('?type=invite&token_hash=x'),
      at('', '#error=access_denied&error_code=otp_expired&error_description=Expired'),
    ]) {
      assert.equal(addressForAuthResult(address, isOn), `/studio/${address.search}${address.hash}`);
    }
  }
});

test('an ordinary address, and the studio itself, are never forwarded', () => {
  for (const isOn of [true, false]) {
    assert.equal(addressForAuthResult(at('?route=12'), isOn), null);
    assert.equal(addressForAuthResult(at('?code=abc'), isOn), null);
    assert.equal(addressForAuthResult(at('', '#type=recovery', '/studio/'), isOn), null);
  }
});
