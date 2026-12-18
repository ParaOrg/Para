import {
  voterSessionSchema,
  type RefreshedSession,
  type VoterSession,
} from '../model/voter-session-schema';

/**
 * The contributor page's session as this page reads and writes it (ADR 0017): the text its
 * Supabase client keeps under VOTER_SESSION_KEY. Plain functions of that text, so the vote's flow
 * (send-vote.ts) is checked without a browser.
 */

/** The stored session, or null when there is none or it is not one this page can read. */
export function parseStoredSession(text: string | null): VoterSession | null {
  if (text === null) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const session = voterSessionSchema.safeParse(raw);
  return session.success ? session.data : null;
}

/** An account's session: a phone's anonymous identity, before it has an account, cannot vote. */
export const isAccountSession = (session: VoterSession | null): session is VoterSession =>
  session !== null && session.user.is_anonymous !== true;

/**
 * Renewed a minute early, as the contributor page's client does near the end: a token sent with
 * seconds left can expire on its way.
 */
const EARLY_MS = 60_000;

/** Whether the access token has expired, or is about to. */
export const isExpiring = (session: { expires_at?: unknown }, nowMs: number): boolean =>
  typeof session.expires_at !== 'number' || session.expires_at * 1000 - nowMs < EARLY_MS;

/**
 * A renewed session as the contributor page's client stores one: as Supabase Auth answered it,
 * with `expires_at` worked out from `expires_in` when the answer had none, as that client does.
 */
export function storedFormOf(session: RefreshedSession, nowMs: number): string {
  const { expires_at: expiresAt, expires_in: expiresIn } = session;
  if (typeof expiresAt === 'number' || typeof expiresIn !== 'number') {
    return JSON.stringify(session);
  }
  return JSON.stringify({ ...session, expires_at: Math.round(nowMs / 1000) + expiresIn });
}
