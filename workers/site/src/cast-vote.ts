import postgres from 'postgres';

import type { CastAnswer, VoteToCast } from './vote';

const ANSWERS: readonly CastAnswer[] = [
  'saved',
  'bad_answer',
  'unknown_route',
  'not_signed_in',
  'slow_down',
  'busy',
  'full',
];

const isAnswer = (value: unknown): value is CastAnswer => ANSWERS.some((known) => known === value);

/**
 * Sends one vote to vote.cast_route_vote, connected as vote_sender through Hyperdrive, never to
 * Supabase directly. A Worker checks every certificate against the public authorities and Supabase's
 * are signed by its own, so a direct connection could only be unencrypted; Hyperdrive holds the
 * encrypted, verified one (verify-full against Supabase's root certificate, set on the Hyperdrive
 * configuration), and the Worker reaches Hyperdrive inside Cloudflare. One connection per vote,
 * closed once answered, with statements not prepared. Throws when the database does not answer or
 * answers something else, and the caller says only that it is unavailable.
 */
export async function castRouteVote(
  connectionString: string,
  vote: VoteToCast,
  waitUntil: (promise: Promise<unknown>) => void,
): Promise<CastAnswer> {
  const sql = postgres(connectionString, {
    max: 1,
    prepare: false,
    fetch_types: false,
    connect_timeout: 5,
    idle_timeout: 5,
  });
  try {
    const rows = await sql`
      select vote.cast_route_vote(
        ${vote.userId}::uuid, ${vote.sessionId}::uuid, ${vote.routeId}::uuid, ${vote.answer}
      ) as answer`;
    const answer: unknown = rows[0]?.answer;
    if (!isAnswer(answer)) throw new Error('vote: an answer the Worker does not know');
    return answer;
  } finally {
    waitUntil(sql.end({ timeout: 5 }));
  }
}
