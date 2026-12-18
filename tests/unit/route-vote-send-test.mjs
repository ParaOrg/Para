// A vote from the public map (ADR 0017): read the contributor page's stored session, renew it
// through /api/session/refresh when it is expiring or the Worker says so (once, under this page's
// lock, written back in the client's form only over the session it renewed, reusing another tab's
// renewal, retrying a 503 or an unreadable answer once with the same token), then send it to
// /api/vote. Every way it ends is a result, never a throw.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/route-vote-send-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { sendVote } from '../../src/features/routes/votes/send-vote.ts';
import { parseStoredSession } from '../../src/features/routes/votes/stored-session.ts';

const NOW = 1_800_000_000_000;
const VOTE = { routeId: '7e7e7e86-0000-4000-8000-0000000000c1', answer: 'yes' };

const session = (over = {}) => ({
  access_token: 'access-1',
  refresh_token: 'refresh-1',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: NOW / 1000 + 1800,
  user: { id: 'account-1', is_anonymous: false, email: 'a@example.com' },
  ...over,
});

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/**
 * A browser for the flow: `stored` is the session's text, `answers[path]` the Worker's answers in
 * turn (a function is called with the request; a thrown error is no answer).
 */
function browser({ stored = JSON.stringify(session()), answers = {}, online = true } = {}) {
  const asked = [];
  const deps = {
    stored,
    locks: 0,
    fetch: async (path, init) => {
      const body = JSON.parse(init.body);
      asked.push({ path, body, authorization: init.headers.authorization });
      const next = (answers[path] ?? []).shift();
      if (!next) throw new TypeError('Failed to fetch');
      return typeof next === 'function' ? next(body) : next;
    },
    readSession: () => deps.stored,
    writeSession: (text) => {
      deps.stored = text;
    },
    withSessionLock: async (task) => {
      deps.locks += 1;
      return task();
    },
    now: () => NOW,
    isOnline: () => online,
  };
  return { deps, asked };
}

const renewed = (over = {}) => ({
  access_token: 'access-2',
  refresh_token: 'refresh-2',
  token_type: 'bearer',
  expires_in: 3600,
  user: { id: 'account-1', is_anonymous: false, email: 'a@example.com' },
  ...over,
});

test('a current session votes with its token, and nothing is renewed', async () => {
  const { deps, asked } = browser({ answers: { '/api/vote': [json(200, { code: 'saved' })] } });
  assert.equal(await sendVote(VOTE, deps), 'saved');
  assert.deepEqual(asked, [{ path: '/api/vote', body: VOTE, authorization: 'Bearer access-1' }]);
  assert.equal(deps.locks, 0);
});

test('no session, an unreadable one, or an anonymous phone: signed out, nothing sent', async () => {
  for (const stored of [
    null,
    '{not json',
    JSON.stringify({ access_token: 'x' }),
    JSON.stringify(session({ user: { id: 'phone', is_anonymous: true } })),
  ]) {
    const { deps, asked } = browser({ stored });
    assert.equal(await sendVote(VOTE, deps), 'signed_out');
    assert.equal(asked.length, 0);
  }
});

test('offline: said so, nothing sent', async () => {
  const { deps, asked } = browser({ online: false });
  assert.equal(await sendVote(VOTE, deps), 'offline');
  assert.equal(asked.length, 0);
});

test('an expiring token is renewed first, under the lock, and stored in the client form', async () => {
  const { deps, asked } = browser({
    stored: JSON.stringify(session({ expires_at: NOW / 1000 + 30 })),
    answers: {
      '/api/session/refresh': [json(200, { code: 'refreshed', session: renewed() })],
      '/api/vote': [json(200, { code: 'saved' })],
    },
  });
  assert.equal(await sendVote(VOTE, deps), 'saved');
  assert.deepEqual(asked[0].body, { refreshToken: 'refresh-1' });
  assert.equal(asked[1].authorization, 'Bearer access-2');
  assert.equal(deps.locks, 1);
  const stored = parseStoredSession(deps.stored);
  assert.equal(stored.refresh_token, 'refresh-2');
  // Worked out from expires_in, as supabase-js does when the answer has no expires_at.
  assert.equal(stored.expires_at, NOW / 1000 + 3600);
  assert.equal(stored.user.email, 'a@example.com');
});

test('session_expired or session_anonymous: renewed once, sent once more', async () => {
  for (const code of ['session_expired', 'session_anonymous']) {
    const { deps, asked } = browser({
      answers: {
        '/api/vote': [json(401, { code }), json(200, { code: 'saved' })],
        '/api/session/refresh': [json(200, { code: 'refreshed', session: renewed() })],
      },
    });
    assert.equal(await sendVote(VOTE, deps), 'saved');
    assert.deepEqual(
      asked.map((a) => a.path),
      ['/api/vote', '/api/session/refresh', '/api/vote'],
    );
  }
});

test('still anonymous after a renewal: signed out, not renewed again', async () => {
  const { deps, asked } = browser({
    answers: {
      '/api/vote': [
        json(401, { code: 'session_anonymous' }),
        json(401, { code: 'session_anonymous' }),
      ],
      '/api/session/refresh': [json(200, { code: 'refreshed', session: renewed() })],
    },
  });
  assert.equal(await sendVote(VOTE, deps), 'signed_out');
  assert.equal(asked.filter((a) => a.path === '/api/session/refresh').length, 1);
});

test("another tab's renewal is used as it is, without asking the Worker", async () => {
  const { deps, asked } = browser({
    stored: JSON.stringify(session({ expires_at: NOW / 1000 + 30 })),
    answers: { '/api/vote': [json(200, { code: 'saved' })] },
  });
  // The other tab stores its renewal while this one waits for the lock.
  const withLock = deps.withSessionLock;
  deps.withSessionLock = (task) => {
    deps.stored = JSON.stringify(
      session({ access_token: 'other-tab', refresh_token: 'refresh-9' }),
    );
    return withLock(task);
  };
  assert.equal(await sendVote(VOTE, deps), 'saved');
  assert.deepEqual(
    asked.map((a) => a.authorization),
    ['Bearer other-tab'],
  );
});

test('a 503 or no answer from the refresh is asked once more with the same token', async () => {
  const { deps, asked } = browser({
    stored: JSON.stringify(session({ expires_at: NOW / 1000 - 10 })),
    answers: {
      '/api/session/refresh': [
        json(503, { code: 'unavailable' }),
        json(200, { code: 'refreshed', session: renewed() }),
      ],
      '/api/vote': [json(200, { code: 'saved' })],
    },
  });
  assert.equal(await sendVote(VOTE, deps), 'saved');
  const refreshes = asked.filter((a) => a.path === '/api/session/refresh');
  assert.deepEqual(
    refreshes.map((a) => a.body.refreshToken),
    ['refresh-1', 'refresh-1'],
  );

  const twice = browser({
    stored: JSON.stringify(session({ expires_at: NOW / 1000 - 10 })),
    answers: { '/api/session/refresh': [json(503, { code: 'unavailable' })] },
  });
  assert.equal(await sendVote(VOTE, twice.deps), 'unavailable');
  assert.equal(twice.asked.length, 2);
});

test('a 200 the page cannot read is asked once more with the same token', async () => {
  const { deps, asked } = browser({
    stored: JSON.stringify(session({ expires_at: NOW / 1000 - 10 })),
    answers: {
      '/api/session/refresh': [
        new Response('{"code":"refre', { status: 200 }),
        json(200, { code: 'refreshed', session: renewed() }),
      ],
      '/api/vote': [json(200, { code: 'saved' })],
    },
  });
  assert.equal(await sendVote(VOTE, deps), 'saved');
  assert.deepEqual(
    asked.filter((a) => a.path === '/api/session/refresh').map((a) => a.body.refreshToken),
    ['refresh-1', 'refresh-1'],
  );
  assert.equal(parseStoredSession(deps.stored).refresh_token, 'refresh-2');
});

test('signed out on the contributor page while renewing: its new identity is kept', async () => {
  const anonymous = JSON.stringify(
    session({
      access_token: 'phone',
      refresh_token: 'refresh-p',
      user: { id: 'p', is_anonymous: true },
    }),
  );
  const { deps, asked } = browser({
    stored: JSON.stringify(session({ expires_at: NOW / 1000 - 10 })),
    answers: {
      // The contributor page takes no lock: it stores its sign-out while the refresh is out.
      '/api/session/refresh': [
        () => {
          deps.stored = anonymous;
          return json(200, { code: 'refreshed', session: renewed() });
        },
      ],
    },
  });
  assert.equal(await sendVote(VOTE, deps), 'signed_out');
  assert.equal(deps.stored, anonymous);
  assert.equal(asked.filter((a) => a.path === '/api/vote').length, 0);
});

test('renewed on the contributor page while renewing: its session is used, not written over', async () => {
  const theirs = JSON.stringify(session({ access_token: 'access-c', refresh_token: 'refresh-c' }));
  const { deps, asked } = browser({
    stored: JSON.stringify(session({ expires_at: NOW / 1000 - 10 })),
    answers: {
      '/api/session/refresh': [
        () => {
          deps.stored = theirs;
          return json(200, { code: 'refreshed', session: renewed() });
        },
      ],
      '/api/vote': [json(200, { code: 'saved' })],
    },
  });
  assert.equal(await sendVote(VOTE, deps), 'saved');
  assert.equal(deps.stored, theirs);
  assert.equal(asked.at(-1).authorization, 'Bearer access-c');
});

test("the refresh's refusals: signed out, slow down; the session is left as it was", async () => {
  for (const [status, code, result] of [
    [401, 'not_signed_in', 'signed_out'],
    [429, 'too_many', 'slow_down'],
  ]) {
    const stored = JSON.stringify(session({ expires_at: NOW / 1000 - 10 }));
    const { deps } = browser({
      stored,
      answers: { '/api/session/refresh': [json(status, { code })] },
    });
    assert.equal(await sendVote(VOTE, deps), result);
    assert.equal(deps.stored, stored);
  }
});

test("the Worker's codes as the row says them", async () => {
  for (const [status, code, result] of [
    [401, 'not_signed_in', 'signed_out'],
    [429, 'too_many', 'slow_down'],
    [429, 'slow_down', 'slow_down'],
    [429, 'busy', 'busy'],
    [503, 'full', 'busy'],
    [422, 'unknown_route', 'unknown_route'],
    [400, 'bad_request', 'unavailable'],
    [503, 'unavailable', 'unavailable'],
  ]) {
    const { deps } = browser({ answers: { '/api/vote': [json(status, { code })] } });
    assert.equal(await sendVote(VOTE, deps), result, code);
  }
  const { deps } = browser({ answers: { '/api/vote': [new Response('<html>', { status: 502 })] } });
  assert.equal(await sendVote(VOTE, deps), 'unavailable');
});

test('no answer at all: unavailable online, offline once the phone says so', async () => {
  const { deps } = browser();
  assert.equal(await sendVote(VOTE, deps), 'unavailable');
  let online = true;
  const dropped = browser();
  dropped.deps.isOnline = () => online;
  dropped.deps.fetch = async () => {
    online = false;
    throw new TypeError('Failed to fetch');
  };
  assert.equal(await sendVote(VOTE, dropped.deps), 'offline');
});

test('a lock never had in time is unavailable, not a throw', async () => {
  const { deps } = browser({ stored: JSON.stringify(session({ expires_at: NOW / 1000 - 10 })) });
  deps.withSessionLock = async () => {
    throw Object.assign(new Error('timed out'), { name: 'TimeoutError' });
  };
  assert.equal(await sendVote(VOTE, deps), 'unavailable');
});
