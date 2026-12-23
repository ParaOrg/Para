// The route report reaches the database encrypted. A Worker checks every certificate against the
// public authorities, and Supabase signs its own, so the Worker connects only through Hyperdrive,
// which holds the encrypted, verified connection; never through a connection string of its own,
// which could only be unencrypted (workers/site/README.md, The owner's steps).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/report-database-tls-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import site from '../../workers/site/src/index.ts';

const source = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

/** Every `postgres(` call in a file, with what it is handed. */
const postgresCalls = (text) => [...text.matchAll(/postgres\(([^)]*)\)/g)].map((m) => m[1]);

// Read as text: a connection string would work as well in every suite, and go unencrypted.
test('the Worker sends reports only through the Hyperdrive binding, never a connection string of its own', () => {
  const index = source('workers/site/src/index.ts');
  assert.doesNotMatch(index, /REPORT_DATABASE_URL/);
  assert.match(index, /submitRouteReport\(\s*database\.connectionString/);
  const calls = postgresCalls(source('workers/site/src/submit.ts'));
  assert.equal(calls.length, 1);
  assert.match(calls[0], /^connectionString, \{/);
});

test('with a connection string but no Hyperdrive binding, reports are unavailable', async () => {
  const env = {
    ASSETS: { fetch: async () => new Response('built') },
    REPORT_LIMIT: { limit: async () => ({ success: true }) },
    TURNSTILE_SECRET_KEY: 'turnstile-secret',
    REPORT_DATABASE_URL: 'postgresql://report_sender.ref:secret@pooler.example:6543/postgres',
  };
  const response = await site.fetch(
    new Request('https://para.ph/api/report', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    }),
    env,
    { waitUntil: () => {} },
  );
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, 'unavailable');
});
