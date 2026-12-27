// An email link's answer taken out of the contributor page's address
// (src/features/contribute/account/auth-result-address.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/auth-result-address-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addressWithoutAuthResult } from '../../src/features/contribute/account/auth-result-address.ts';

const at = (search, hash) => ({ pathname: '/contribute/', search, hash });

test("a confirmed email's tokens, Google's code, and a refused link's error, are taken out", () => {
  for (const [search, hash] of [
    ['', '#access_token=a&refresh_token=b&type=email_change&expires_in=3600'],
    ['', '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid'],
    ['?error=access_denied&error_code=otp_expired', ''],
    ['?token_hash=abc&type=email_change', ''],
    ['?code=3f2c1d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f', ''],
    ['?error=server_error&error_code=identity_already_exists', '#error=server_error'],
    ['', '#error=access_denied'],
  ]) {
    assert.equal(addressWithoutAuthResult(at(search, hash)), '/contribute/', search + hash);
  }
});

test("the page's own screens and switches stay as they are", () => {
  for (const [search, hash] of [
    ['', ''],
    ['', '#profile'],
    ['', '#history'],
    ['?slowmo', '#account-settings'],
  ]) {
    assert.equal(addressWithoutAuthResult(at(search, hash)), null, search + hash);
  }
});
