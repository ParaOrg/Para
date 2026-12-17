// The site Worker's /api/vote (ADR 0017), with the rate limit, the token check and the database
// stood in for; and what the Worker answers for votes when it is not set up.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/site-vote-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import site from '../../workers/site/src/index.ts';
import { handleVote, MAX_VOTE_BYTES } from '../../workers/site/src/vote.ts';

const ROUTE = '7e7e7e86-0000-4000-8000-0000000000c1';
const VOTER = {
  userId: '7e7e7e86-0000-4000-8000-0000000000a1',
  sessionId: '7e7e7e86-0000-4000-8000-0000000000b1',
};
const VOTE = { routeId: ROUTE, answer: 'maybe' };

/** Deps that let everything through and record what reached them. */
function deps(overrides = {}) {
  const seen = { cast: [], tokens: [], limited: 0, accounts: [] };
  return {
    seen,
    isAllowed: async () => (seen.limited++, true),
    isAccountAllowed: async (userId) => (seen.accounts.push(userId), true),
    checkToken: async (token) => (seen.tokens.push(token), { voter: VOTER }),
    cast: async (vote) => (seen.cast.push(vote), 'saved'),
    ...overrides,
  };
}

const post = (body, headers = {}) =>
  new Request('https://para.example/api/vote', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer token-1', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

const codeOf = async (response) => (await response.json()).code;

test('a good vote is cast as the token says, and answered 200 saved', async () => {
  const d = deps();
  const response = await handleVote(post(VOTE), d);
  assert.equal(response.status, 200);
  assert.equal(await codeOf(response), 'saved');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(d.seen.tokens, ['token-1']);
  assert.deepEqual(d.seen.cast, [{ ...VOTE, ...VOTER }]);
  assert.deepEqual(d.seen.accounts, [VOTER.userId]);
});

test('who votes is the token, never the body', async () => {
  const d = deps();
  await handleVote(post({ ...VOTE, userId: '7e7e7e86-0000-4000-8000-0000000000ff' }), d);
  assert.deepEqual(d.seen.cast, [{ ...VOTE, ...VOTER }]);
});

test('only a POST of JSON is read, before the limiter counts it', async () => {
  const d = deps();
  const get = await handleVote(new Request('https://para.example/api/vote'), d);
  assert.equal(get.status, 405);
  assert.equal(get.headers.get('allow'), 'POST');
  assert.equal(get.headers.get('cache-control'), 'no-store');
  const plain = await handleVote(post('answer=yes', { 'content-type': 'text/plain' }), d);
  assert.equal(plain.status, 415);
  assert.equal(plain.headers.get('cache-control'), 'no-store');
  assert.equal(d.seen.limited, 0);
});

test('over the rate limit: 429 too_many, before the token is checked', async () => {
  const d = deps({ isAllowed: async () => false });
  const response = await handleVote(post(VOTE), d);
  assert.equal(response.status, 429);
  assert.equal(await codeOf(response), 'too_many');
  assert.equal(response.headers.get('retry-after'), '60');
  assert.deepEqual(d.seen.tokens, []);
});

test('over the account limit: 429 too_many, once the token is good, and nothing cast', async () => {
  const d = deps({ isAccountAllowed: async () => false });
  const response = await handleVote(post(VOTE), d);
  assert.equal(response.status, 429);
  assert.equal(await codeOf(response), 'too_many');
  assert.deepEqual(d.seen.tokens, ['token-1']);
  assert.deepEqual(d.seen.cast, []);
});

test('a limiter that throws is 503 unavailable, never a pass', async (t) => {
  t.mock.method(console, 'error', () => {});
  const failing = async () => Promise.reject(new Error('limiter down'));
  for (const d of [deps({ isAllowed: failing }), deps({ isAccountAllowed: failing })]) {
    const response = await handleVote(post(VOTE), d);
    assert.equal(response.status, 503);
    assert.equal(await codeOf(response), 'unavailable');
    assert.deepEqual(d.seen.cast, []);
  }
});

test('no bearer token: 401 not_signed_in', async () => {
  for (const authorization of ['', 'Basic abc', 'Bearer ']) {
    const d = deps();
    const response = await handleVote(post(VOTE, { authorization }), d);
    assert.equal(response.status, 401, authorization);
    assert.equal(await codeOf(response), 'not_signed_in');
    assert.deepEqual(d.seen.tokens, []);
  }
});

test('a body too large, not JSON or not a vote never reaches the token check', async () => {
  const d = deps();
  const large = await handleVote(post({ ...VOTE, pad: 'x'.repeat(MAX_VOTE_BYTES) }), d);
  assert.equal(large.status, 413);
  assert.equal(large.headers.get('cache-control'), 'no-store');
  for (const body of [
    '{',
    { routeId: ROUTE },
    { ...VOTE, answer: 'sure' },
    { ...VOTE, routeId: 'r1' },
  ]) {
    const response = await handleVote(post(body), d);
    assert.equal(response.status, 400, JSON.stringify(body));
    assert.equal(await codeOf(response), 'bad_request');
  }
  assert.deepEqual(d.seen.tokens, []);
});

test('an expired token is 401 session_expired, an anonymous one session_anonymous', async () => {
  for (const [refused, code] of [
    ['expired', 'session_expired'],
    ['anonymous', 'session_anonymous'],
    ['not_signed_in', 'not_signed_in'],
  ]) {
    const d = deps({ checkToken: async () => ({ refused }) });
    const response = await handleVote(post(VOTE), d);
    assert.equal(response.status, 401);
    assert.equal(await codeOf(response), code);
    assert.deepEqual(d.seen.cast, []);
  }
});

test("the database's answers keep their codes, with their statuses", async () => {
  for (const [answer, status] of [
    ['bad_answer', 422],
    ['unknown_route', 422],
    ['not_signed_in', 401],
    ['slow_down', 429],
    ['busy', 429],
    ['full', 503],
  ]) {
    const response = await handleVote(post(VOTE), deps({ cast: async () => answer }));
    assert.equal(response.status, status, answer);
    assert.equal(await codeOf(response), answer);
  }
});

test('keys or database out of reach: 503 unavailable, and the line logged names neither', async (t) => {
  const logged = [];
  t.mock.method(console, 'error', (...args) => logged.push(args.join(' ')));
  const keysDown = deps({ checkToken: async () => Promise.reject(new Error(`token-1 ${ROUTE}`)) });
  const dbDown = deps({ cast: async () => Promise.reject(new Error(`maybe ${ROUTE}`)) });
  for (const d of [keysDown, dbDown]) {
    const response = await handleVote(post(VOTE), d);
    assert.equal(response.status, 503);
    assert.equal(await codeOf(response), 'unavailable');
  }
  assert.equal(logged.length, 2);
  for (const line of logged) assert.ok(!line.includes(ROUTE) && !line.includes('token-1'), line);
});

const serve = (path, env) =>
  site.fetch(
    new Request(`https://www.para-commute.org${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer token-1' },
      body: JSON.stringify(VOTE),
    }),
    env,
    { waitUntil: () => {} },
  );

test('the Worker answers votes and refreshes 503 unavailable until it is set up, as on a Preview', async () => {
  const env = { ASSETS: { fetch: async () => new Response('built') } };
  for (const path of ['/api/vote', '/api/session/refresh']) {
    const response = await serve(path, env);
    assert.equal(response.status, 503, path);
    assert.equal(await codeOf(response), 'unavailable');
  }
  const unknown = await serve('/api/votes', env);
  assert.equal(unknown.status, 404);
});

test("the Worker's project address and publishable key are .env.production's", () => {
  const env = readFileSync(new URL('../../.env.production', import.meta.url), 'utf8');
  const wrangler = readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8');
  for (const [name, envName] of [
    ['SUPABASE_URL', 'VITE_SUPABASE_URL'],
    ['SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_PUBLISHABLE_KEY'],
  ]) {
    const fromEnv = new RegExp(`^${envName}=(\\S+)$`, 'm').exec(env)?.[1];
    const fromWrangler = new RegExp(`"${name}": "([^"]+)"`).exec(wrangler)?.[1];
    assert.ok(fromEnv, envName);
    assert.equal(fromWrangler, fromEnv, name);
  }
});
