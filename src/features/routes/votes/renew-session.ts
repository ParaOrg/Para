import * as z from 'zod/mini';

import { isExpiring, parseStoredSession, storedFormOf } from './stored-session';
import type { VoteDeps, VoteResult } from './vote-deps';
import { refreshedSessionSchema } from '../model/voter-session-schema';

/**
 * Renews the contributor page's session through the site Worker, /api/session/refresh (ADR 0017),
 * by its three rules for this page: under the contributor client's own lock for the whole
 * renewal; the stored session read again inside it, and used as it is when another tab has
 * renewed it already; and on a 503 or no answer, one retry straight away with the same token,
 * inside Supabase's reuse window, rather than leave a spent token in storage.
 */

/** A renewed access token, or why there is none. */
export type Renewal = { accessToken: string } | { result: VoteResult };

const refreshAnswerSchema = z.object({ code: z.literal('refreshed'), session: z.unknown() });

/** One ask of the Worker: the new session, what it refused, or null for a 503 or no answer. */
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
  // A 200 has spent the old token: only one that holds no session at all is not stored.
  if (!session.success) return { result: 'unavailable' };
  deps.writeSession(storedFormOf(session.data, deps.now()));
  return { accessToken: session.data.access_token };
}

/**
 * A fresh access token for the stored session, which held `spentToken` as its refresh token when
 * the vote read it. Never throws.
 */
export async function renewSession(deps: VoteDeps, spentToken: string): Promise<Renewal> {
  try {
    return await deps.withSessionLock(async () => {
      const stored = parseStoredSession(deps.readSession());
      if (!stored) return { result: 'signed_out' };
      // Another tab, or the contributor page, renewed it while this one waited for the lock.
      if (stored.refresh_token !== spentToken && !isExpiring(stored, deps.now())) {
        return { accessToken: stored.access_token };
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
