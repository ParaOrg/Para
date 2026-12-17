// The routes' votes as the publish reads and writes them (scripts/publish/route-votes.mjs, ADR
// 0017): counts only, from 5 votes, for the routes on the map, the same order every run; and a
// change in them is a change of the map's published_at. A read that fails keeps the last file's
// votes, never none, and so never moves published_at.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/publish-route-votes-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  keptRouteVotes,
  RouteVotesError,
  routeVotesOf,
  routeVotesOrKept,
} from '../../scripts/publish/route-votes.mjs';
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

test('a row that is not counts is refused', () => {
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

const LAST = {
  published_at: '2026-12-01T00:00:00Z',
  route_votes: {
    r1: { yes: 5, maybe: 0, no: 0 },
    gone: { yes: 9, maybe: 0, no: 0 },
    bad: { yes: -1 },
  },
};

/** routeVotesOrKept against LAST, with the warnings and notes it gives recorded. */
async function votesWith(read) {
  const said = { warn: [], note: [] };
  const votes = await routeVotesOrKept({
    read,
    previousIndex: LAST,
    routeIds: new Set(['r1', 'r2', 'bad']),
    warn: (message) => said.warn.push(message),
    note: (message) => said.note.push(message),
  });
  return { votes, said };
}

test('a good read publishes what it read, and says nothing', async () => {
  const { votes, said } = await votesWith(async () => [row('r2', 3, 1, 1)]);
  assert.deepEqual(votes, { r2: { yes: 3, maybe: 1, no: 1 } });
  assert.deepEqual(said, { warn: [], note: [] });
});

test('a failed or malformed read keeps the last votes of routes still on the map, and warns', async () => {
  const secret = 'postgresql://vote_counter.ref:hunter2@pooler';
  const failure = Object.assign(new Error(`connect ${secret}`), { code: 'ECONNREFUSED' });
  for (const read of [async () => Promise.reject(failure), async () => [row('r1', '5', 0, 0)]]) {
    const { votes, said } = await votesWith(read);
    assert.deepEqual(votes, { r1: { yes: 5, maybe: 0, no: 0 } });
    assert.equal(said.warn.length, 1);
    assert.ok(!said.warn[0].includes('hunter2'), said.warn[0]);
  }
});

test('a run with no way to read the votes keeps the last ones, with a note and no warning', async () => {
  const { votes, said } = await votesWith(async () => null);
  assert.deepEqual(votes, { r1: { yes: 5, maybe: 0, no: 0 } });
  assert.deepEqual(said.warn, []);
  assert.equal(said.note.length, 1);
});

test('a failed read never moves published_at, as an empty block would', async () => {
  const rows = { variants: [], stops: [], links: [] };
  const kept = { r1: LAST.route_votes.r1 };
  const prior = { ...rows, published_at: LAST.published_at, route_votes: kept };
  const routeVotes = await routeVotesOrKept({
    read: async () => Promise.reject(new Error('down')),
    previousIndex: prior,
    routeIds: new Set(['r1']),
    warn: () => {},
    note: () => {},
  });
  const now = new Date('2026-12-17T09:00:00Z');
  assert.equal(publishedAtOf({ prior, rows, routeVotes, now }), LAST.published_at);
  assert.notEqual(publishedAtOf({ prior, rows, routeVotes: null, now }), LAST.published_at);
});

test('with no last file, or none with votes, nothing is kept', () => {
  assert.equal(keptRouteVotes(undefined, new Set(['r1'])), null);
  assert.equal(keptRouteVotes({ published_at: 'x' }, new Set(['r1'])), null);
});
