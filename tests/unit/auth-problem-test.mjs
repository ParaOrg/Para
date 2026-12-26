import assert from 'node:assert/strict';
import { test } from 'node:test';

import { authProblem } from '../../src/features/studio/auth/auth-problem.ts';

const WRONG = 'That email and password do not match an account.';
const quietly = (fn) => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    return fn();
  } finally {
    console.warn = warn;
  }
};

test("a password that does not match is said in the screen's own words", () => {
  const refused = { kind: 'refused', message: WRONG };
  assert.deepEqual(authProblem({ code: 'invalid_credentials', message: 'x' }, WRONG), refused);
  assert.deepEqual(authProblem({ message: 'Invalid login credentials' }, WRONG), refused);
});

test('too many tries, the bot check and no connection each say what to do', () => {
  // None of them is about what was typed: a kind of its own keeps the fields from turning red.
  const said = (error) => {
    const { kind, message } = authProblem(error, WRONG);
    return `${kind}: ${message}`;
  };
  assert.match(said({ code: 'over_request_rate_limit', message: 'x' }), /^busy: Too many tries/);
  assert.match(
    said({ code: 'captcha_failed', message: 'captcha protection' }),
    /^bot: .*not a bot/,
  );
  assert.match(
    said({ name: 'AuthRetryableFetchError', message: 'Failed to fetch' }),
    /^offline: No connection/,
  );
});

test("anything else is a plain sentence, never Supabase's own", () => {
  const said = quietly(() =>
    authProblem({ code: 'unexpected_failure', message: 'Database error querying schema' }, WRONG),
  );
  assert.deepEqual(said, {
    kind: 'other',
    message: 'That did not go through. Try again in a moment.',
  });
});
