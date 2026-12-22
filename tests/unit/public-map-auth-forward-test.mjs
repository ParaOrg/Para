// Where the public map sends an auth result that landed on it (src/app/public-map/auth-forward.ts):
// an email change to the contributor page, a reset, an invite or a refused link to the studio;
// anything else stays.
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

test('an email change goes to the contributor page, query and fragment kept', () => {
  for (const address of EMAIL_CHANGES) {
    assert.equal(
      addressForAuthResult(address),
      `/contribute/${address.search}${address.hash}`,
      address.search + address.hash,
    );
  }
});

test('a reset, an invite or a refused link goes to the studio', () => {
  for (const address of [
    at('', '#access_token=a&type=recovery'),
    at('?type=invite&token_hash=x'),
    at('', '#error=access_denied&error_code=otp_expired&error_description=Expired'),
  ]) {
    assert.equal(addressForAuthResult(address), `/studio/${address.search}${address.hash}`);
  }
});

test('an ordinary address, and the studio itself, are never forwarded', () => {
  assert.equal(addressForAuthResult(at('?route=12')), null);
  assert.equal(addressForAuthResult(at('?code=abc')), null);
  assert.equal(addressForAuthResult(at('', '#type=recovery', '/studio/')), null);
});
