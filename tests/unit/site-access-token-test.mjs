// The site Worker's check of a Supabase access token (ADR 0017) and its copy of the project's
// signing keys, with tokens signed here by a key made for the test and the key set stood in for.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/site-access-token-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { checkAccessToken } from '../../workers/site/src/access-token.ts';
import { signingKeys } from '../../workers/site/src/signing-keys.ts';

const ISSUER = 'https://project.supabase.example/auth/v1';
const USER = '7e7e7e86-0000-4000-8000-0000000000a1';
const SESSION = '7e7e7e86-0000-4000-8000-0000000000b1';
const NOW = Date.UTC(2026, 11, 17, 9, 0, 0);

const b64url = (bytes) => Buffer.from(bytes).toString('base64url');
const part = (value) => b64url(JSON.stringify(value));

const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
  'sign',
  'verify',
]);
const other = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
  'sign',
  'verify',
]);
const publicJwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'key-1' };

const CLAIMS = {
  iss: ISSUER,
  sub: USER,
  aud: 'authenticated',
  role: 'authenticated',
  exp: NOW / 1000 + 3600,
  session_id: SESSION,
  is_anonymous: false,
};

async function tokenOf(claims = {}, header = {}, key = pair.privateKey) {
  const head = part({ alg: 'ES256', kid: 'key-1', typ: 'JWT', ...header });
  const body = part({ ...CLAIMS, ...claims });
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    new TextEncoder().encode(`${head}.${body}`),
  );
  return `${head}.${body}.${b64url(new Uint8Array(signature))}`;
}

const rules = {
  issuer: ISSUER,
  keys: { find: async (kid) => (kid === 'key-1' ? publicJwk : null) },
  now: () => NOW,
};

test('a good token names its account and its sign-in', async () => {
  assert.deepEqual(await checkAccessToken(await tokenOf(), rules), {
    voter: { userId: USER, sessionId: SESSION },
  });
  const listed = await tokenOf({ aud: ['authenticated', 'other'] });
  assert.ok('voter' in (await checkAccessToken(listed, rules)));
});

test('a good token past its time is expired, which a refresh renews', async () => {
  const late = await tokenOf({ exp: NOW / 1000 - 1 });
  assert.deepEqual(await checkAccessToken(late, rules), { refused: 'expired' });
});

test('a good, current token of an anonymous phone is anonymous; once expired, expired first', async () => {
  const anonymous = await tokenOf({ is_anonymous: true });
  assert.deepEqual(await checkAccessToken(anonymous, rules), { refused: 'anonymous' });
  const late = await tokenOf({ is_anonymous: true, exp: NOW / 1000 - 1 });
  assert.deepEqual(await checkAccessToken(late, rules), { refused: 'expired' });
});

test('a token of another project, role or audience is not signed in', async () => {
  for (const claims of [
    { iss: 'https://elsewhere.supabase.example/auth/v1' },
    { role: 'anon' },
    { role: 'service_role' },
    { aud: 'other' },
    { sub: 'not-a-uuid' },
    { session_id: undefined },
  ]) {
    const result = await checkAccessToken(await tokenOf(claims), rules);
    assert.deepEqual(result, { refused: 'not_signed_in' }, JSON.stringify(claims));
  }
});

test('a token signed by another key, an unknown key, HS256 or none is refused, expired or not', async () => {
  const cases = [
    await tokenOf({}, {}, other.privateKey),
    await tokenOf({ exp: NOW / 1000 - 1 }, {}, other.privateKey),
    await tokenOf({}, { kid: 'key-2' }),
    await tokenOf({}, { alg: 'HS256' }),
    `${part({ alg: 'none', kid: 'key-1' })}.${part(CLAIMS)}.`,
  ];
  for (const token of cases) {
    assert.deepEqual(await checkAccessToken(token, rules), { refused: 'not_signed_in' });
  }
});

test('a changed claim breaks the signature', async () => {
  const [head, , signature] = (await tokenOf()).split('.');
  const forged = `${head}.${part({ ...CLAIMS, sub: '7e7e7e86-0000-4000-8000-0000000000a2' })}.${signature}`;
  assert.deepEqual(await checkAccessToken(forged, rules), { refused: 'not_signed_in' });
});

test('what is no token at all is refused without asking for keys', async () => {
  let asked = 0;
  const counting = { ...rules, keys: { find: async () => (asked++, publicJwk) } };
  for (const token of [
    '',
    'a.b',
    'a.b.c.d',
    '%%%.%%%.%%%',
    'x'.repeat(20_000),
    `a.${'x'.repeat(20_000)}.c`,
  ]) {
    assert.deepEqual(await checkAccessToken(token, counting), { refused: 'not_signed_in' });
  }
  assert.equal(asked, 0);
});

test('the key set is read once, kept ten minutes, and asked again for a new key at most once a minute', async () => {
  let now = NOW;
  let reads = 0;
  let served = [publicJwk];
  const fetcher = async () => (reads++, Response.json({ keys: served }));
  const keys = signingKeys('https://project.supabase.example/jwks', fetcher, () => now);
  assert.equal((await keys.find('key-1'))?.kid, 'key-1');
  assert.equal((await keys.find('key-1'))?.kid, 'key-1');
  assert.equal(reads, 1);
  assert.equal(await keys.find('key-9'), null);
  assert.equal(reads, 1, 'a made-up key within the minute asks nothing');
  now += 61_000;
  served = [publicJwk, { ...publicJwk, kid: 'key-9' }];
  assert.equal((await keys.find('key-9'))?.kid, 'key-9');
  assert.equal(reads, 2);
  now += 10 * 60_000;
  await keys.find('key-1');
  assert.equal(reads, 3, 'read again once ten minutes have passed');
});

test('an unreadable key set throws, so the vote is unavailable rather than refused', async () => {
  const down = signingKeys('https://x/jwks', async () => new Response('', { status: 500 }));
  await assert.rejects(down.find('key-1'));
  const odd = signingKeys('https://x/jwks', async () => Response.json({ nope: true }));
  await assert.rejects(odd.find('key-1'));
});

test('a set that cannot be read again: the last one read serves up to an hour, asked again once a minute', async () => {
  let now = NOW;
  let reads = 0;
  let isDown = false;
  const fetcher = async () => {
    reads++;
    return isDown ? new Response('', { status: 503 }) : Response.json({ keys: [publicJwk] });
  };
  const keys = signingKeys('https://x/jwks', fetcher, () => now);
  await keys.find('key-1');
  isDown = true;
  now += 11 * 60_000;
  assert.equal((await keys.find('key-1'))?.kid, 'key-1', 'the held set, past its ten minutes');
  assert.equal(reads, 2);
  assert.equal((await keys.find('key-1'))?.kid, 'key-1');
  assert.equal(reads, 2, 'not asked again within the minute');
  now += 50 * 60_000;
  await assert.rejects(keys.find('key-1'), 'past the hour, nothing to fall back on');
});

test('requests that need the set at once share one read', async () => {
  let reads = 0;
  let release = () => {};
  const gate = new Promise((resolve) => (release = resolve));
  const fetcher = async () => (reads++, await gate, Response.json({ keys: [publicJwk] }));
  const keys = signingKeys('https://x/jwks', fetcher, () => NOW);
  const finding = [keys.find('key-1'), keys.find('key-1'), keys.find('key-1')];
  release();
  for (const found of await Promise.all(finding)) assert.equal(found?.kid, 'key-1');
  assert.equal(reads, 1);
});
