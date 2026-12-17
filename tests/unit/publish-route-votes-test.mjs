// The routes' votes as the publish reads and writes them (scripts/publish/route-votes.mjs, ADR
// 0017): counts only, from 5 votes, for the routes on the map, the same order every run; and a
// change in them is a change of the map's published_at.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/publish-route-votes-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { RouteVotesError, routeVotesOf } from '../../scripts/publish/route-votes.mjs';
import { publishedAtOf } from '../../scripts/publish/assemble.mjs';

const row = (route_id, yes_count, maybe_count, no_count) => ({
  route_id,
  yes_count,
  maybe_count,
  no_count,
});

test('each route on the map with 5 votes or more, keyed in id order', () => {
  const block = routeVotesOf(
    [row('r3', 5, 0, 0), row('r1', 1, 2, 2), row('r2', 2, 1, 1), row('gone', 9, 9, 9)],
    new Set(['r1', 'r2', 'r3']),
  );
  assert.deepEqual(block, { r1: { yes: 1, maybe: 2, no: 2 }, r3: { yes: 5, maybe: 0, no: 0 } });
  assert.deepEqual(Object.keys(block), ['r1', 'r3']);
});

test('no route with enough votes leaves the key out of the file', () => {
  assert.equal(routeVotesOf([], new Set(['r1'])), null);
  assert.equal(routeVotesOf([row('r1', 1, 1, 1)], new Set(['r1'])), null);
});

test('a row that is not counts stops the publish', () => {
  for (const bad of [
    row('r1', -1, 3, 3),
    row('r1', 1.5, 3, 3),
    row('r1', '5', 0, 0),
    row(7, 5, 0, 0),
  ]) {
    assert.throws(() => routeVotesOf([bad], new Set(['r1'])), RouteVotesError);
  }
});

test('a change in the votes moves published_at; the same votes keep it', () => {
  const rows = { variants: [], stops: [], links: [] };
  const votes = { r1: { yes: 5, maybe: 0, no: 0 } };
  const prior = { ...rows, published_at: '2026-12-01T00:00:00Z', route_votes: votes };
  const now = new Date('2026-12-17T09:00:00Z');
  assert.equal(publishedAtOf({ prior, rows, routeVotes: votes, now }), '2026-12-01T00:00:00Z');
  const more = { r1: { yes: 6, maybe: 0, no: 0 } };
  assert.equal(publishedAtOf({ prior, rows, routeVotes: more, now }), '2026-12-17T09:00:00Z');
  assert.equal(publishedAtOf({ prior, rows, routeVotes: null, now }), '2026-12-17T09:00:00Z');
  const before = { ...rows, published_at: '2026-12-01T00:00:00Z' };
  assert.equal(
    publishedAtOf({ prior: before, rows, routeVotes: null, now }),
    '2026-12-01T00:00:00Z',
  );
});
