// Continue with Google on the contributor page (src/features/contribute/api): the answer read from
// the address it comes back to, the mark the phone keeps across the trip, how the trip starts (a
// join for an anonymous phone, a sign-in with a claim otherwise) and how the return finishes it;
// and that an email link's code, which comes back the same way, is never taken for Google's.
// Also that a sign-up's email and password, and a reset's new password, never reach another account
// signed in meanwhile.
// The Supabase client is a stand-in; nothing reaches a real project.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/google-sign-in-test.mjs
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { CLAIM_TOKEN_KEY } from '../../src/features/contribute/api/claim-token.ts';
import { resendSignUpCode } from '../../src/features/contribute/api/confirm-sign-up.ts';
import { setContributeClient } from '../../src/features/contribute/api/contribute-client.ts';
import {
  GOOGLE_ATTEMPT_KEY,
  GOOGLE_ATTEMPT_MS,
  keepGoogleAttempt,
  takeGoogleAttempt,
  wasLinkRefused,
} from '../../src/features/contribute/api/google-attempt.ts';
import {
  clearGoogleProblem,
  finishGoogleReturn,
  googleProblem,
} from '../../src/features/contribute/api/google-return.ts';
import { startGoogleSignIn } from '../../src/features/contribute/api/google-sign-in.ts';
import { keepOAuthReturn, oauthReturnOf } from '../../src/features/contribute/api/oauth-return.ts';
import { setNewPassword } from '../../src/features/contribute/api/password-reset.ts';
import { accountAfterFailedSignUp, signUp } from '../../src/features/contribute/api/sign-up.ts';

const EMAIL = 'ana@example.com';
const CLAIM = '3f2c1d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
const ACCOUNT = 'cccccccc-0000-4000-8000-000000000001';
const ANONYMOUS = 'aaaaaaaa-0000-4000-8000-000000000001';

const stored = new Map();
globalThis.localStorage = {
  getItem: (key) => stored.get(key) ?? null,
  setItem: (key, value) => stored.set(key, String(value)),
  removeItem: (key) => stored.delete(key),
};
globalThis.window = {
  localStorage: globalThis.localStorage,
  location: { origin: 'https://para.test' },
};

beforeEach(() => {
  stored.clear();
  clearGoogleProblem();
});

/**
 * The client's auth and rpc, as supabase-js answers them. `session` is who getSession says;
 * `answers` gives each call's { data, error }, by name; every call is kept in `calls`.
 * `signInElsewhere` changes the session, as another tab signing in does.
 */
function stubClient({ session = null, answers = {} } = {}) {
  const calls = [];
  let current = session;
  const answer = (name, args) => {
    calls.push({ name, args });
    return Promise.resolve(answers[name]?.(args) ?? { data: null, error: null });
  };
  return {
    calls,
    signInElsewhere: (next) => {
      current = next;
    },
    auth: {
      getSession: () => Promise.resolve({ data: { session: current }, error: null }),
      linkIdentity: (args) => answer('linkIdentity', args),
      signInWithOAuth: (args) => answer('signInWithOAuth', args),
      exchangeCodeForSession: (code) => answer('exchangeCodeForSession', code),
      updateUser: (...args) => answer('updateUser', args),
    },
    rpc: (name, args) => {
      const asked = answer(name, args).then((result) => ({ status: 200, ...result }));
      asked.setHeader = () => asked;
      return asked;
    },
  };
}

const anonymousSession = { user: { id: ANONYMOUS, is_anonymous: true } };
const accountSession = { user: { id: ACCOUNT, is_anonymous: false } };
const attempt = () => JSON.parse(stored.get(GOOGLE_ATTEMPT_KEY) ?? 'null');

test('a code in the query is the answer; an error in the query or the fragment is a refusal', () => {
  assert.deepEqual(oauthReturnOf({ search: '?code=abc', hash: '' }), { kind: 'code', code: 'abc' });
  assert.deepEqual(
    oauthReturnOf({
      search: '?error=server_error&error_code=identity_already_exists',
      hash: '#error=server_error&error_code=identity_already_exists',
    }),
    { kind: 'refused', errorCode: 'identity_already_exists' },
  );
  assert.deepEqual(oauthReturnOf({ search: '', hash: '#error=access_denied' }), {
    kind: 'refused',
    errorCode: 'access_denied',
  });
  for (const [search, hash] of [
    ['', ''],
    ['', '#profile'],
    ['?slowmo', '#history'],
  ]) {
    assert.equal(oauthReturnOf({ search, hash }), null, search + hash);
  }
});

test('the mark is taken once, and one older than the claim token is not trusted', () => {
  const now = 1_000_000_000;
  keepGoogleAttempt({ kind: 'sign-in', claimToken: CLAIM, startedAt: now });
  assert.deepEqual(takeGoogleAttempt(now + 1000), {
    kind: 'sign-in',
    claimToken: CLAIM,
    startedAt: now,
  });
  assert.equal(takeGoogleAttempt(now + 1000), null);
  keepGoogleAttempt({ kind: 'link', claimToken: null, startedAt: now });
  assert.equal(takeGoogleAttempt(now + GOOGLE_ATTEMPT_MS + 1), null);
  assert.equal(stored.has(GOOGLE_ATTEMPT_KEY), false);
  for (const raw of [
    'nope',
    '{}',
    JSON.stringify({ kind: 'other', claimToken: null, startedAt: now }),
  ]) {
    stored.set(GOOGLE_ATTEMPT_KEY, raw);
    assert.equal(takeGoogleAttempt(now), null, raw);
  }
});

test('an anonymous phone joins Google to its own user, and leaves for this page', async () => {
  const client = stubClient({ session: anonymousSession });
  setContributeClient(client);
  await startGoogleSignIn();
  assert.deepEqual(
    client.calls.map((call) => call.name),
    ['linkIdentity'],
  );
  assert.deepEqual(client.calls[0].args, {
    provider: 'google',
    options: { redirectTo: 'https://para.test/contribute/' },
  });
  assert.equal(attempt().kind, 'link');
  assert.equal(attempt().claimToken, null);
});

test('with joining off in the project, an anonymous phone signs in with a claim instead', async () => {
  const client = stubClient({
    session: anonymousSession,
    answers: {
      linkIdentity: () => ({
        data: { url: null },
        error: {
          name: 'AuthApiError',
          message: 'Manual linking is disabled',
          status: 404,
          code: 'manual_linking_disabled',
        },
      }),
      begin_claim: () => ({ data: CLAIM, error: null }),
    },
  });
  setContributeClient(client);
  await startGoogleSignIn();
  assert.deepEqual(
    client.calls.map((call) => call.name),
    ['linkIdentity', 'begin_claim', 'signInWithOAuth'],
  );
  assert.equal(attempt().kind, 'sign-in');
  assert.equal(attempt().claimToken, CLAIM);
});

test('a phone with no user signs in, with nothing to claim', async () => {
  const client = stubClient();
  setContributeClient(client);
  await startGoogleSignIn();
  assert.deepEqual(
    client.calls.map((call) => call.name),
    ['signInWithOAuth'],
  );
  assert.equal(attempt().claimToken, null);
});

test('a refused start leaves no mark and says why', async () => {
  const client = stubClient({
    answers: {
      signInWithOAuth: () => ({
        data: { url: null },
        error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 },
      }),
    },
  });
  setContributeClient(client);
  await assert.rejects(startGoogleSignIn(), { name: 'AccountError', problem: 'offline' });
  assert.equal(stored.has(GOOGLE_ATTEMPT_KEY), false);
});

test("back with a code: it becomes the session, and the anonymous user's uploads are claimed", async () => {
  keepGoogleAttempt({ kind: 'sign-in', claimToken: CLAIM, startedAt: Date.now() });
  keepOAuthReturn({ search: '?code=one-time', hash: '' });
  const client = stubClient({
    session: accountSession,
    answers: {
      exchangeCodeForSession: () => ({ data: accountSession, error: null }),
      finish_claim: () => ({ data: 2, error: null }),
    },
  });
  await finishGoogleReturn(client);
  assert.deepEqual(
    client.calls.map((call) => call.name),
    ['exchangeCodeForSession', 'finish_claim'],
  );
  assert.equal(client.calls[0].args, 'one-time');
  assert.deepEqual(client.calls[1].args, { token: CLAIM });
  assert.equal(stored.has(CLAIM_TOKEN_KEY), false, 'the finished claim is dropped');
  assert.equal(googleProblem(), null);
  await finishGoogleReturn(client);
  assert.equal(client.calls.length, 2, 'the code is spent: a second call sends nothing');
});

test("a Google account already another account's: the next try signs in instead", async () => {
  keepGoogleAttempt({ kind: 'link', claimToken: null, startedAt: Date.now() });
  keepOAuthReturn({ search: '?error=server_error&error_code=identity_already_exists', hash: '' });
  const client = stubClient({ session: anonymousSession });
  await finishGoogleReturn(client);
  assert.equal(client.calls.length, 0);
  assert.equal(googleProblem()?.problem, 'google-taken');
  assert.equal(wasLinkRefused(), true);
  const next = stubClient({
    session: anonymousSession,
    answers: { begin_claim: () => ({ data: CLAIM, error: null }) },
  });
  setContributeClient(next);
  await startGoogleSignIn();
  assert.deepEqual(
    next.calls.map((call) => call.name),
    ['begin_claim', 'signInWithOAuth'],
  );
});

test('a code that cannot be exchanged, or a cancel, is "did not finish"', async () => {
  for (const [answer, exchange] of [
    [{ search: '', hash: '#error=access_denied' }, null],
    [
      { search: '?code=late', hash: '' },
      { name: 'AuthApiError', message: 'expired', status: 403, code: 'flow_state_expired' },
    ],
  ]) {
    clearGoogleProblem();
    keepGoogleAttempt({ kind: 'sign-in', claimToken: null, startedAt: Date.now() });
    keepOAuthReturn(answer);
    const client = stubClient({
      answers: {
        exchangeCodeForSession: () => ({ data: { session: null, user: null }, error: exchange }),
      },
    });
    await finishGoogleReturn(client);
    assert.equal(googleProblem()?.problem, 'google-not-finished', JSON.stringify(answer));
  }
});

test("an email link's code, with no Google sign-in marked, is never exchanged", async () => {
  keepOAuthReturn({ search: '?code=from-an-email', hash: '' });
  const client = stubClient();
  await finishGoogleReturn(client);
  assert.equal(client.calls.length, 0);
  assert.equal(googleProblem(), null);
});

/** Opens the page on an email link's code and finishes it: the calls it made. */
async function openEmailLink() {
  keepOAuthReturn({ search: '?code=from-an-email', hash: '' });
  const client = stubClient();
  await finishGoogleReturn(client);
  return client.calls.map((call) => call.name);
}

test('a page opened with no answer drops the mark of a Google trip given up on', async () => {
  const onThisPage = { kind: 'sign-in', claimToken: null, startedAt: Date.now() };
  keepGoogleAttempt(onThisPage);
  keepOAuthReturn({ search: '', hash: '#profile' });
  await finishGoogleReturn(stubClient());
  assert.deepEqual(attempt(), onThisPage, 'a trip this page started is left alone');
  keepGoogleAttempt({ kind: 'link', claimToken: null, startedAt: performance.timeOrigin - 1000 });
  keepOAuthReturn({ search: '', hash: '#profile' });
  await finishGoogleReturn(stubClient());
  assert.equal(stored.has(GOOGLE_ATTEMPT_KEY), false, 'one from an earlier page is dropped');
  assert.deepEqual(await openEmailLink(), [], "the email link's code is not Google's");
  assert.equal(googleProblem(), null);
});

// The sign-up's first email drops the mark in useSignUpMutation (onMutate), out of a unit's reach.
test("a sign-up's email sent again drops the mark of a Google trip given up on", async () => {
  keepGoogleAttempt({ kind: 'sign-in', claimToken: null, startedAt: Date.now() });
  const client = stubClient({ session: anonymousSession });
  setContributeClient(client);
  await resendSignUpCode({ email: EMAIL });
  assert.deepEqual(
    client.calls.map((call) => call.name),
    ['updateUser'],
  );
  assert.equal(stored.has(GOOGLE_ATTEMPT_KEY), false);
  assert.deepEqual(await openEmailLink(), [], "the email link's code is not Google's");
  assert.equal(googleProblem(), null);
});

/**
 * Whether `send` reaches the session of `before`, and is stopped with `problem`, sending nothing,
 * once another tab has signed in to an account.
 */
async function assertStopsForAnotherAccount(before, send, problem) {
  const client = stubClient({
    session: before,
    answers: { updateUser: () => ({ data: { user: { new_email: EMAIL } }, error: null }) },
  });
  const sent = () => client.calls.map((call) => call.name);
  setContributeClient(client);
  await send();
  assert.deepEqual(sent(), ['updateUser']);
  client.signInElsewhere(accountSession);
  await assert.rejects(send(), { name: 'AccountError', problem });
  assert.deepEqual(sent(), ['updateUser'], 'nothing more is sent');
}

test('a sign-up never gives its email and password to an account signed in meanwhile', async () => {
  const form = { name: 'Ana', email: EMAIL, phone: '+639171234567', password: 'jeepney-1' };
  await assertStopsForAnotherAccount(anonymousSession, () => signUp(form), 'not-accepting');
});

test("a sign-up's email sent again never goes to an account signed in meanwhile", async () => {
  await assertStopsForAnotherAccount(
    anonymousSession,
    () => resendSignUpCode({ email: EMAIL }),
    'not-accepting',
  );
});

test("a reset's new password is only ever for the account its code signed in to", async () => {
  const reset = { accountId: 'dddddddd-0000-4000-8000-000000000001', password: 'jeepney-1' };
  await assertStopsForAnotherAccount(
    { user: { id: reset.accountId, is_anonymous: false } },
    () => setNewPassword(reset),
    'needs-recent-sign-in',
  );
});

test('after a failed sign-up only its own account is asked for a name and number', () => {
  const own = { id: ACCOUNT, email: EMAIL, hasProfile: true };
  assert.deepEqual(accountAfterFailedSignUp(own, 'Ana@Example.com'), { ...own, hasProfile: false });
  const other = { ...own, email: 'ben@example.com' };
  assert.deepEqual(accountAfterFailedSignUp(other, EMAIL), other);
  assert.equal(accountAfterFailedSignUp(null, EMAIL), null);
});
