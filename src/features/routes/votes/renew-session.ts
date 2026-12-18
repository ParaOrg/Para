import * as z from 'zod/mini';

import { isAccountSession, isExpiring, parseStoredSession, storedFormOf } from './stored-session';
import type { VoteDeps, VoteResult } from './vote-deps';
import {
  refreshedSessionSchema,
  type RefreshedSession,
  type VoterSession,
} from '../model/voter-session-schema';

/**
 * Renews the contributor page's session through the site Worker, /api/session/refresh (ADR 0017).
 * This page's tabs renew one at a time, under one lock, and each reads the stored session again
 * inside it, using it as it is when another tab has renewed it already. The contributor page's
 * client takes no lock (auth-js coordinates without one), so storage is read once more just
 * before a renewed session is written: it is written only over the session it renewed. On a 503,
 * no answer or an unreadable one, the same token is sent once more straight away, inside
 * Supabase's reuse window, rather than leave a spent token in storage.
 */

/** A renewed access token, or why there is none. */
export type Renewal = { accessToken: string } | { result: VoteResult };

const refreshAnswerSchema = z.object({ code: z.literal('refreshed'), session: z.unknown() });

/** What the stored session gives a vote: its account's token, or signed out. */
const renewalOf = (stored: VoterSession | null): Renewal =>
  isAccountSession(stored) ? { accessToken: stored.access_token } : { result: 'signed_out' };

/**
 * Stores the renewed session, unless storage moved on while it was asked for: the contributor
 * page may have signed out (a new anonymous identity) or renewed it itself. Written over, either
 * would bring back a session that is revoked or spent, so what is stored is used instead.
 */
function keepRenewed(deps: VoteDeps, sentToken: string, renewed: RefreshedSession): Renewal {
  const stored = parseStoredSession(deps.readSession());
  if (stored?.refresh_token !== sentToken) return renewalOf(stored);
  deps.writeSession(storedFormOf(renewed, deps.now()));
  return { accessToken: renewed.access_token };
}

/** One ask of the Worker: the new session, what it refused, or null to ask once more. */
async function askRefresh(deps: VoteDeps, refreshToken: string): Promise<Renewal | null> {
  let response: Response;
  try {
    response = await deps.fetch('/api/session/refresh', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
  } catch {
    return null;
  }
  if (response.status === 503) return null;
  if (response.status === 401) return { result: 'signed_out' };
  if (response.status === 429) return { result: 'slow_down' };
  if (!response.ok) return { result: 'unavailable' };
  const answer = refreshAnswerSchema.safeParse(await response.json().catch(() => null));
  const session = refreshedSessionSchema.safeParse(answer.success ? answer.data.session : null);
  // A 200 has spent the token even when its body is cut short: asked again, Auth gives it back.
  if (!session.success) return null;
  return keepRenewed(deps, refreshToken, session.data);
}

/**
 * A fresh access token for the stored session, which held `spentToken` as its refresh token when
 * the vote read it. Never throws.
 */
export async function renewSession(deps: VoteDeps, spentToken: string): Promise<Renewal> {
  try {
    return await deps.withSessionLock(async () => {
      const stored = parseStoredSession(deps.readSession());
      if (!isAccountSession(stored)) return { result: 'signed_out' };
      // Another tab, or the contributor page, renewed it while this one waited for the lock.
      if (stored.refresh_token !== spentToken && !isExpiring(stored, deps.now())) {
        return renewalOf(stored);
      }
      const asked =
        (await askRefresh(deps, stored.refresh_token)) ??
        (await askRefresh(deps, stored.refresh_token));
      return asked ?? { result: deps.isOnline() ? 'unavailable' : 'offline' };
    });
  } catch {
    // The lock was not had in time (another tab holds it), or storage refused the write.
    return { result: 'unavailable' };
  }
}
