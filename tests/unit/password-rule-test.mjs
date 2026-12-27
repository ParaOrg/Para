// The studio's password rule, as the project's Supabase Auth sets it
// ("Letters and digits", minimum 8): checked before a new password is sent,
// and Supabase's weak_password said in the same words. And whose password a
// reset link or an invite sets: the account the link signed in, no other's.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/password-rule-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { recoveryAfter, setPasswordOf } from '../../src/features/studio/auth/password-recovery.ts';
import {
  PASSWORD_RULE_ERROR,
  meetsPasswordRule,
  setPasswordProblem,
} from '../../src/features/studio/auth/password-rule.ts';

test('8 characters or more, with a letter and a digit, meets the rule', () => {
  for (const ok of ['abcdefg1', '1234567a', 'Para2026', 'a1b2c3d4e5', 'A-new-password-2026!']) {
    assert.equal(meetsPasswordRule(ok), true, ok);
  }
});

test('too short, no letter or no digit breaks it', () => {
  for (const bad of ['', 'abc1', 'abcdef1', 'abcdefgh', 'only-letters', '12345678', '1234-5678']) {
    assert.equal(meetsPasswordRule(bad), false, bad);
  }
  // Letters are a to z, as Supabase counts them: an accented letter alone is not one.
  assert.equal(meetsPasswordRule('ññññññ12'), false);
});

test("Supabase's weak_password is said as the rule; other errors as they come", () => {
  assert.deepEqual(
    setPasswordProblem({
      code: 'weak_password',
      message: 'Password should contain at least one character of each: abc…, 0123456789',
    }),
    { kind: 'refused', message: PASSWORD_RULE_ERROR },
  );
  assert.equal(PASSWORD_RULE_ERROR, 'Use at least 8 characters, with letters and numbers');
  assert.deepEqual(
    setPasswordProblem({
      code: 'same_password',
      message: 'New password should be different.',
    }),
    { kind: 'refused', message: 'The new password is the same as the current one.' },
  );
  // Never Supabase's own sentence: no answer is said as no connection.
  assert.deepEqual(
    setPasswordProblem({
      name: 'AuthRetryableFetchError',
      message: 'Failed to fetch',
      status: 0,
    }),
    { kind: 'offline', message: 'No connection to Para. Check your internet, then try again.' },
  );
});

test("the link's account is the first heard of, and one signed in later never replaces it", () => {
  const none = { recovering: false, isInvite: false, error: null, accountId: null };
  assert.equal(recoveryAfter(none, 'SIGNED_IN', 'ana'), none, 'no link: nothing to remember');
  const invite = { ...none, recovering: true, isInvite: true };
  assert.equal(recoveryAfter(invite, 'INITIAL_SESSION', null), invite);
  const known = recoveryAfter(invite, 'INITIAL_SESSION', 'ana');
  assert.deepEqual(known, { ...invite, accountId: 'ana' });
  assert.equal(recoveryAfter(known, 'SIGNED_OUT', null), known);
  assert.equal(recoveryAfter(known, 'SIGNED_IN', 'ben'), known);
  // A new reset link opened, in this tab or another: that one's account.
  assert.deepEqual(recoveryAfter(known, 'PASSWORD_RECOVERY', 'ben'), {
    ...none,
    recovering: true,
    accountId: 'ben',
  });
});

test("a reset sets the link account's password, and stops for another's or none", async () => {
  const sent = [];
  let session = { data: { session: { user: { id: 'ana' } } }, error: null };
  const client = {
    auth: {
      getSession: () => Promise.resolve(session),
      updateUser: (change) => {
        sent.push(change);
        return Promise.resolve({ data: {}, error: null });
      },
    },
  };
  const setPassword = () => setPasswordOf(client, 'ana', 'Para2026');
  assert.equal(await setPassword(), null);
  assert.deepEqual(sent, [{ password: 'Para2026' }]);

  for (const current of [{ user: { id: 'ben' } }, null]) {
    session = { data: { session: current }, error: null };
    assert.ok(await setPassword());
  }
  // A session that could not be read is said as it is, and the next try goes through.
  const error = { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 };
  session = { data: { session: null }, error };
  assert.equal(await setPassword(), error);
  assert.equal(sent.length, 1, 'nothing more is sent');
  session = { data: { session: { user: { id: 'ana' } } }, error: null };
  assert.equal(await setPassword(), null);
  assert.equal(sent.length, 2);
});
