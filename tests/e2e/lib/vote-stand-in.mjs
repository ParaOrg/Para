// Stands in for the site Worker's /api/vote and /api/session/refresh on a suite's browser context
// (ADR 0017, workers/site/src/vote.ts and session-refresh.ts), answering with their codes, so no
// suite reaches Supabase Auth or the database. Plain JavaScript: the suites run on Node without
// the TypeScript hook the Worker's own handlers need (tests/unit/site-vote-test.mjs checks those).
//
//   - A stored session (storedSession) holds ACCESS_TOKEN and REFRESH_TOKEN. The Worker takes
//     ACCESS_TOKEN, and RENEWED.access_token once the refresh has handed it out; any other token
//     is `session_expired`.
//   - /api/session/refresh takes REFRESH_TOKEN once (Supabase spends it) and answers RENEWED.
//   - Each vote taken is kept in `votes`, answered `answer(vote)`: `saved` unless a test says.

/** The voter's account, as the contributor page's client stores it. */
export const VOTER_ID = '0b0b0b0b-0000-4000-8000-000000000001';
export const ACCESS_TOKEN = 'stand-in-access-1';
export const REFRESH_TOKEN = 'stand-in-refresh-1';

const user = {
  id: VOTER_ID,
  aud: 'authenticated',
  email: 'voter@example.com',
  is_anonymous: false,
};

/** A session renewed by the stand-in's refresh, as Supabase Auth answers one. */
export const RENEWED = {
  access_token: 'stand-in-access-2',
  refresh_token: 'stand-in-refresh-2',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user,
};

/**
 * The contributor page's stored session, as text: its access token good for `seconds` more (none
 * left, and the page renews it before voting).
 */
export const storedSession = ({ seconds = 3600 } = {}) =>
  JSON.stringify({
    access_token: ACCESS_TOKEN,
    refresh_token: REFRESH_TOKEN,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + seconds,
    user,
  });

const reply = (route, status, body) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    headers: { 'cache-control': 'no-store' },
    body: JSON.stringify(body),
  });

const STATUS = { saved: 200, unavailable: 503, slow_down: 429, busy: 429, unknown_route: 422 };

/** Starts the stand-in on `context`. Resolves to the votes and refreshes it took. */
export async function standInVotes(context, { answer = () => 'saved' } = {}) {
  const votes = [];
  const refreshes = [];
  let spent = false;
  const good = new Set([ACCESS_TOKEN]);
  await context.route('**/api/vote', (route) => {
    const request = route.request();
    const token = /^Bearer (.+)$/.exec(request.headers().authorization ?? '')?.[1];
    if (!token) return reply(route, 401, { code: 'not_signed_in' });
    if (!good.has(token)) return reply(route, 401, { code: 'session_expired' });
    const vote = { ...request.postDataJSON(), token };
    const code = answer(vote);
    if (code === 'saved') votes.push(vote);
    return reply(route, STATUS[code] ?? 503, { code });
  });
  await context.route('**/api/session/refresh', (route) => {
    const { refreshToken } = route.request().postDataJSON();
    refreshes.push(refreshToken);
    if (refreshToken !== REFRESH_TOKEN || spent)
      return reply(route, 401, { code: 'not_signed_in' });
    spent = true;
    good.add(RENEWED.access_token);
    return reply(route, 200, { code: 'refreshed', session: RENEWED });
  });
  return { votes, refreshes };
}
