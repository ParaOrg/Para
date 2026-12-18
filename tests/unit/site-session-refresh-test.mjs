// The site Worker's /api/session/refresh (ADR 0017) and its call to Supabase Auth, with the rate
// limit and Supabase stood in for.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/site-session-refresh-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  handleSessionRefresh,
  MAX_REFRESH_BYTES,
  refreshAtSupabase,
} from '../../workers/site/src/session-refresh.ts';

/** A session as Supabase Auth answers a refresh, with fields the Worker does not know. */
const SESSION = {
  access_token: 'access-2',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: 1_797_500_000,
  refresh_token: 'refresh-2',
  user: { id: '7e7e7e86-0000-4000-8000-0000000000a1', email: 'a@example.com', is_anonymous: false },
  weak_password: null,
};

const post = (body, headers = { 'content-type': 'application/json' }) =>
  new Request('https://para.example/api/session/refresh', {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

function deps(overrides = {}) {
  const seen = { asked: [], limited: 0 };
  return {
    seen,
    isAllowed: async () => (seen.limited++, true),
    refresh: async (token) => (seen.asked.push(token), { session: SESSION }),
    ...overrides,
  };
}

test('a good refresh hands the whole new session back, for the page to store', async () => {
  const d = deps();
  const response = await handleSessionRefresh(post({ refreshToken: 'refresh-1' }), d);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { code: 'refreshed', session: SESSION });
  assert.deepEqual(d.seen.asked, ['refresh-1']);
});

test('the method, type, rate limit, size and shape are checked before Supabase is asked', async () => {
  const d = deps();
  assert.equal((await handleSessionRefresh(new Request('https://para.example/x'), d)).status, 405);
  assert.equal(
    (await handleSessionRefresh(post('x', { 'content-type': 'text/plain' }), d)).status,
    415,
  );
  const big = { refreshToken: 'x'.repeat(MAX_REFRESH_BYTES) };
  assert.equal((await handleSessionRefresh(post(big), d)).status, 413);
  for (const body of [
    '{',
    {},
    { refreshToken: '' },
    { refresh_token: 'refresh-1' },
    { refreshToken: 'short' },
    { refreshToken: 'has spaces in it' },
    { refreshToken: 'x'.repeat(513) },
    { refreshToken: 'quote"d-token' },
  ]) {
    const response = await handleSessionRefresh(post(body), d);
    assert.equal(response.status, 400, JSON.stringify(body));
  }
  const limited = await handleSessionRefresh(
    post({ refreshToken: 'r' }),
    deps({ isAllowed: async () => false }),
  );
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '60');
  assert.deepEqual(d.seen.asked, []);
});

test('a limiter that throws is 503 unavailable, and Supabase is not asked', async (t) => {
  t.mock.method(console, 'error', () => {});
  const d = deps({ isAllowed: async () => Promise.reject(new Error('limiter down')) });
  const response = await handleSessionRefresh(post({ refreshToken: 'refresh-1' }), d);
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, 'unavailable');
  assert.deepEqual(d.seen.asked, []);
});

test("Supabase's refusals and failures keep to fixed codes, and the line logged names no token", async (t) => {
  const logged = [];
  t.mock.method(console, 'error', (...args) => logged.push(args.join(' ')));
  for (const [outcome, status, code] of [
    [async () => ({ refused: 'not_signed_in' }), 401, 'not_signed_in'],
    [async () => ({ refused: 'too_many' }), 429, 'too_many'],
    [async () => Promise.reject(new Error('refresh-1')), 503, 'unavailable'],
  ]) {
    const response = await handleSessionRefresh(
      post({ refreshToken: 'refresh-1' }),
      deps({ refresh: outcome }),
    );
    assert.equal(response.status, status, code);
    assert.equal((await response.json()).code, code);
  }
  assert.equal(logged.length, 1);
  assert.ok(!logged[0].includes('refresh-1'));
});

test('Supabase Auth is asked with the publishable key and the token, and its session passed on', async () => {
  const asked = [];
  const fetcher = async (url, init) => (asked.push({ url, init }), Response.json(SESSION));
  const outcome = await refreshAtSupabase(
    'https://p.supabase.example',
    'sb_publishable_x',
    'refresh-1',
    fetcher,
  );
  assert.deepEqual(outcome, { session: SESSION });
  assert.equal(asked[0].url, 'https://p.supabase.example/auth/v1/token?grant_type=refresh_token');
  assert.equal(asked[0].init.method, 'POST');
  assert.equal(asked[0].init.headers.apikey, 'sb_publishable_x');
  assert.deepEqual(JSON.parse(asked[0].init.body), { refresh_token: 'refresh-1' });
});

test("Supabase Auth's answers: a spent or unknown token is not signed in, its own limit too many", async () => {
  const answering =
    (status, body = {}) =>
    async () =>
      Response.json(body, { status });
  for (const status of [400, 401, 403, 404]) {
    assert.deepEqual(await refreshAtSupabase('https://p', 'k', 'r', answering(status)), {
      refused: 'not_signed_in',
    });
  }
  assert.deepEqual(await refreshAtSupabase('https://p', 'k', 'r', answering(429)), {
    refused: 'too_many',
  });
  await assert.rejects(refreshAtSupabase('https://p', 'k', 'r', answering(500)));
  const noSession = { ...SESSION, access_token: undefined };
  await assert.rejects(refreshAtSupabase('https://p', 'k', 'r', answering(200, noSession)));
});

test('a 200 has spent the old token, so its session is passed on with only its two tokens asked of it', async () => {
  const answering = (body) => async () => Response.json(body);
  // No expiry, no user, a token far past any old bound: still the only session the phone has.
  const bare = { access_token: 'a'.repeat(20_000), refresh_token: 'refresh-2', extra: [1] };
  assert.deepEqual(await refreshAtSupabase('https://p', 'k', 'r', answering(bare)), {
    session: bare,
  });
  const response = await handleSessionRefresh(
    post({ refreshToken: 'refresh-1' }),
    deps({ refresh: async () => ({ session: bare }) }),
  );
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).session, bare);
});
