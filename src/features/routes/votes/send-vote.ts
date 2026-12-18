import * as z from 'zod/mini';

import { renewSession } from './renew-session';
import { isAccountSession, isExpiring, parseStoredSession } from './stored-session';
import type { VoteDeps, VoteResult } from './vote-deps';
import type { RouteVote } from '../model/route-vote-schema';

/**
 * A signed-in commuter's vote, sent to the site Worker's /api/vote with the contributor page's
 * access token (ADR 0017). An expiring token is renewed first; a token the Worker says has expired,
 * or still says anonymous (an account made since it was issued), is renewed once and the vote sent
 * once more. Never throws: every way it can end is a VoteResult.
 */

/** The Worker's codes the page acts on itself; any other is mapped by RESULT_OF. */
type Retry = 'session_expired' | 'session_anonymous';

const RESULT_OF: Record<string, VoteResult> = {
  saved: 'saved',
  not_signed_in: 'signed_out',
  session_expired: 'signed_out',
  session_anonymous: 'signed_out',
  too_many: 'slow_down',
  slow_down: 'slow_down',
  busy: 'busy',
  full: 'busy',
  unknown_route: 'unknown_route',
};

const answerSchema = z.object({ code: z.string() });

/** One ask of the Worker: its code, or null for no answer at all. */
async function post(deps: VoteDeps, vote: RouteVote, accessToken: string): Promise<string | null> {
  let response: Response;
  try {
    response = await deps.fetch('/api/vote', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(vote),
    });
  } catch {
    return null;
  }
  const answer = answerSchema.safeParse(await response.json().catch(() => null));
  return answer.success ? answer.data.code : 'unavailable';
}

const isRetry = (code: string | null): code is Retry =>
  code === 'session_expired' || code === 'session_anonymous';

function resultOf(code: string | null, deps: VoteDeps): VoteResult {
  if (code === null) return deps.isOnline() ? 'unavailable' : 'offline';
  return RESULT_OF[code] ?? 'unavailable';
}

export async function sendVote(vote: RouteVote, deps: VoteDeps): Promise<VoteResult> {
  if (!deps.isOnline()) return 'offline';
  const session = parseStoredSession(deps.readSession());
  if (!isAccountSession(session)) return 'signed_out';

  const isRenewedFirst = isExpiring(session, deps.now());
  let accessToken = session.access_token;
  if (isRenewedFirst) {
    const renewed = await renewSession(deps, session.refresh_token);
    if ('result' in renewed) return renewed.result;
    accessToken = renewed.accessToken;
  }
  const code = await post(deps, vote, accessToken);
  // Renewed once at most: a fresh token the Worker still refuses means no account to vote with.
  if (!isRetry(code) || isRenewedFirst) return resultOf(code, deps);

  const renewed = await renewSession(deps, session.refresh_token);
  if ('result' in renewed) return renewed.result;
  return resultOf(await post(deps, vote, renewed.accessToken), deps);
}
