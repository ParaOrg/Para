// The route votes' two ways to the database are encrypted (ADR 0017). The publish asks the postgres
// driver for TLS itself. The site Worker cannot: a Worker checks every certificate against the
// public authorities, and Supabase signs its own, so the Worker reaches the database only through
// Hyperdrive, which holds the encrypted, verified connection; never through a connection string of
// its own, which could only be unencrypted.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/vote-database-tls-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { VOTE_COUNTS_CONNECTION } from '../../scripts/publish/read-route-votes.mjs';
import site from '../../workers/site/src/index.ts';

const source = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

/** Every `postgres(` call in a file, with what it is handed. */
const postgresCalls = (text) => [...text.matchAll(/postgres\(([^)]*)\)/g)].map((m) => m[1]);

test('the publish asks for TLS on every connection, which no sslmode in the secret can undo', () => {
  assert.ok(
    ['require', 'verify-ca', 'verify-full'].includes(VOTE_COUNTS_CONNECTION.ssl),
    `ssl is ${VOTE_COUNTS_CONNECTION.ssl}`,
  );
  const calls = postgresCalls(source('scripts/publish/read-route-votes.mjs'));
  assert.ok(calls.length > 0);
  for (const args of calls) assert.match(args, /\.\.\.VOTE_COUNTS_CONNECTION/, args);
});

test('the Worker casts votes only through the Hyperdrive binding, never a connection string of its own', () => {
  assert.doesNotMatch(source('workers/site/src/index.ts'), /VOTE_DATABASE_URL/);
  assert.match(source('workers/site/src/index.ts'), /castRouteVote\(\s*database\.connectionString/);
  const calls = postgresCalls(source('workers/site/src/cast-vote.ts'));
  assert.equal(calls.length, 1);
  assert.match(calls[0], /^connectionString, \{/);
});

test('with a connection string but no Hyperdrive binding, votes are unavailable', async () => {
  const limit = { limit: async () => ({ success: true }) };
  const env = {
    ASSETS: { fetch: async () => new Response('built') },
    VOTE_LIMIT: limit,
    VOTE_ACCOUNT_LIMIT: limit,
    SUPABASE_URL: 'https://project.supabase.example',
    VOTE_DATABASE_URL: 'postgresql://vote_sender.ref:secret@pooler.example:6543/postgres',
  };
  const response = await site.fetch(
    new Request('https://www.para-commute.org/api/vote', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer token-1' },
      body: JSON.stringify({ routeId: '7e7e7e86-0000-4000-8000-0000000000c1', answer: 'yes' }),
    }),
    env,
    { waitUntil: () => {} },
  );
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, 'unavailable');
});
