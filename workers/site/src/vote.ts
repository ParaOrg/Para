import type { TokenCheck, Voter } from './access-token';
import { bearerTokenOf, jsonAnswer, readJsonBody, refuseUnlessJsonPost } from './json-request';
import {
  routeVoteSchema,
  type RouteVote,
} from '../../../src/features/routes/model/route-vote-schema';

/**
 * POST /api/vote: a signed-in commuter's answer to "Is this route right?" (ADR 0017).
 * Checked in order, cheapest first: the method and type, the sender's rate limit, a bearer token
 * at all, the size, the shape (the schema the page uses), the token's signature and claims, then
 * the database's own checks and caps through vote.cast_route_vote. Nothing here logs the body,
 * the token, who sent it or the database's error.
 */

/** What vote.cast_route_vote answers (supabase/migrations/20261217090000_route_vote.sql). */
export type CastAnswer =
  'saved' | 'bad_answer' | 'unknown_route' | 'not_signed_in' | 'slow_down' | 'busy' | 'full';

/** What the page is told: the database's answer, or why it never got that far. */
export type VoteCode = CastAnswer | 'bad_request' | 'session_expired' | 'too_many' | 'unavailable';

/** A vote as it goes to the database: the page's vote and who the token says sent it. */
export interface VoteToCast extends RouteVote, Voter {}

export interface VoteDeps {
  /** Whether this sender may send now (the Workers Rate Limiting binding). */
  isAllowed: () => Promise<boolean>;
  /** The token's verdict. Throws when the project's signing keys cannot be read. */
  checkToken: (token: string) => Promise<TokenCheck>;
  /** Calls cast_route_vote as vote_sender. Throws when the database does not answer. */
  cast: (vote: VoteToCast) => Promise<CastAnswer>;
}

/** A vote is under a hundred bytes; anything far larger is not one. */
export const MAX_VOTE_BYTES = 1024;

const STATUS: Record<VoteCode, number> = {
  saved: 200,
  bad_request: 400,
  not_signed_in: 401,
  session_expired: 401,
  bad_answer: 422,
  unknown_route: 422,
  too_many: 429,
  slow_down: 429,
  busy: 429,
  full: 503,
  unavailable: 503,
};

const answer = (code: VoteCode, headers: Record<string, string> = {}): Response =>
  jsonAnswer(STATUS[code], { code }, headers);

export async function handleVote(request: Request, deps: VoteDeps): Promise<Response> {
  const refusal = refuseUnlessJsonPost(request);
  if (refusal) return refusal;
  if (!(await deps.isAllowed())) return answer('too_many', { 'retry-after': '60' });
  const token = bearerTokenOf(request);
  if (!token) return answer('not_signed_in');

  const read = await readJsonBody(request, MAX_VOTE_BYTES);
  if ('refused' in read) {
    return read.refused === 'too_large'
      ? new Response(null, { status: 413 })
      : answer('bad_request');
  }
  const vote = routeVoteSchema.safeParse(read.body);
  if (!vote.success) return answer('bad_request');

  let check: TokenCheck;
  try {
    check = await deps.checkToken(token);
  } catch {
    console.error('vote: the project signing keys could not be read');
    return answer('unavailable');
  }
  if ('refused' in check) {
    return answer(check.refused === 'expired' ? 'session_expired' : 'not_signed_in');
  }

  try {
    return answer(await deps.cast({ ...vote.data, ...check.voter }));
  } catch {
    // A fixed line: the database's error can carry the vote's values, so it is not logged.
    console.error('vote: the database did not take the vote');
    return answer('unavailable');
  }
}
