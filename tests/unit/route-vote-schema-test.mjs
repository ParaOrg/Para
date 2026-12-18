// A vote's schema, shared by the public map and the site Worker (ADR 0017), held to the database's
// own rules, and the stored session's key held to the contributor page's.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/route-vote-schema-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  ROUTE_VOTE_ANSWERS,
  ROUTE_VOTES_SHOWN_FROM,
  routeVoteSchema,
} from '../../src/features/routes/model/route-vote-schema.ts';
import {
  VOTER_SESSION_KEY,
  voterSessionSchema,
} from '../../src/features/routes/model/voter-session-schema.ts';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const MIGRATION = read('supabase/migrations/20261217090000_route_vote.sql');
const ROUTE = '7e7e7e86-0000-4000-8000-0000000000c1';

test('a vote is a route and one of yes, maybe or no, and nothing about who sends it', () => {
  for (const answer of ['yes', 'maybe', 'no']) {
    assert.deepEqual(routeVoteSchema.parse({ routeId: ROUTE, answer, userId: 'x' }), {
      routeId: ROUTE,
      answer,
    });
  }
  for (const bad of [
    { routeId: ROUTE },
    { routeId: ROUTE, answer: 'Yes' },
    { routeId: 'r1', answer: 'yes' },
  ]) {
    assert.equal(routeVoteSchema.safeParse(bad).success, false, JSON.stringify(bad));
  }
});

test("the answers are the database's, and so is the number a route shows from", () => {
  assert.match(MIGRATION, /answer in \('yes', 'maybe', 'no'\)/);
  assert.deepEqual([...ROUTE_VOTE_ANSWERS], ['yes', 'maybe', 'no']);
  const shownFrom = [...MIGRATION.matchAll(/having count\(\*\) >= (\d+)/g)].map((m) =>
    Number(m[1]),
  );
  assert.deepEqual(shownFrom, [ROUTE_VOTES_SHOWN_FROM]);
});

test("the session is read where the contributor page's client keeps it", () => {
  const client = read('src/features/contribute/api/contribute-client.ts');
  const key = /export const CONTRIBUTOR_AUTH_KEY = '([^']+)';/.exec(client)?.[1];
  assert.equal(VOTER_SESSION_KEY, key);
});

test('a stored session keeps every field it holds, so writing it back loses nothing', () => {
  const stored = {
    access_token: 'a',
    refresh_token: 'r',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: 1_797_500_000,
    user: { id: 'u1', email: 'a@example.com', user_metadata: {} },
    provider_token: null,
  };
  assert.deepEqual(voterSessionSchema.parse(stored), stored);
  assert.equal(voterSessionSchema.safeParse({ ...stored, refresh_token: '' }).success, false);
});
