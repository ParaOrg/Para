import {
  emptyAnswer,
  jsonAnswer,
  limiterVerdict,
  readJsonBody,
  refuseUnlessJsonPost,
} from './json-request';
import {
  refreshedSessionSchema,
  sessionRefreshSchema,
  type RefreshedSession,
} from '../../../src/features/routes/model/voter-session-schema';

/**
 * POST /api/session/refresh: renews the contributor page's session for the public map, which
 * carries no Supabase client and may not ask supabase.co itself (ADR 0001, ADR 0017). The page
 * sends the stored refresh token; the Worker asks Supabase Auth for a new session and hands it
 * back whole, for the page to store where the contributor page's client keeps it. Supabase spends
 * a refresh token once it is used, so the new session must reach that storage, or the contributor
 * page would next try a spent token and be signed out. Nothing here logs a token.
 */

export type RefreshOutcome =
  { session: RefreshedSession } | { refused: 'not_signed_in' | 'too_many' };

export interface RefreshDeps {
  /** Whether this sender may refresh now (the Workers Rate Limiting binding). */
  isAllowed: () => Promise<boolean>;
  /** Asks Supabase Auth. Throws when it does not answer, or answers something else. */
  refresh: (refreshToken: string) => Promise<RefreshOutcome>;
}

/** The body holds one short token; anything far larger is not one. */
export const MAX_REFRESH_BYTES = 1024;

export async function handleSessionRefresh(request: Request, deps: RefreshDeps): Promise<Response> {
  const refusal = refuseUnlessJsonPost(request);
  if (refusal) return refusal;
  const isAllowed = await limiterVerdict(deps.isAllowed);
  if (isAllowed === null) return jsonAnswer(503, { code: 'unavailable' });
  if (!isAllowed) return jsonAnswer(429, { code: 'too_many' }, { 'retry-after': '60' });
  const read = await readJsonBody(request, MAX_REFRESH_BYTES);
  if ('refused' in read) {
    return read.refused === 'too_large'
      ? emptyAnswer(413)
      : jsonAnswer(400, { code: 'bad_request' });
  }
  const asked = sessionRefreshSchema.safeParse(read.body);
  if (!asked.success) return jsonAnswer(400, { code: 'bad_request' });

  let outcome: RefreshOutcome;
  try {
    outcome = await deps.refresh(asked.data.refreshToken);
  } catch {
    console.error('session refresh: Supabase Auth did not answer as expected');
    return jsonAnswer(503, { code: 'unavailable' });
  }
  if ('session' in outcome) return jsonAnswer(200, { code: 'refreshed', session: outcome.session });
  return outcome.refused === 'too_many'
    ? jsonAnswer(429, { code: 'too_many' }, { 'retry-after': '60' })
    : jsonAnswer(401, { code: 'not_signed_in' });
}

const TIMEOUT_MS = 8_000;

/**
 * Supabase Auth's refresh, with the publishable key as any client sends it. A token it no longer
 * knows (signed out, spent, the account gone) is `not_signed_in`. A 200 has spent the old token,
 * so its body is handed on as Supabase wrote it, asked only for its two tokens: whatever account
 * the session is, an anonymous phone's too, it is the only session the phone has left.
 */
export async function refreshAtSupabase(
  supabaseUrl: string,
  publishableKey: string,
  refreshToken: string,
  fetcher: typeof fetch = fetch,
): Promise<RefreshOutcome> {
  const response = await fetcher(`${supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: { apikey: publishableKey, 'content-type': 'application/json' },
    body: JSON.stringify({ refresh_token: refreshToken }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 429) return { refused: 'too_many' };
  if ([400, 401, 403, 404].includes(response.status)) return { refused: 'not_signed_in' };
  if (!response.ok) throw new Error(`session refresh: HTTP ${response.status}`);
  const session = refreshedSessionSchema.safeParse(await response.json());
  if (!session.success) throw new Error('session refresh: no tokens in the answer');
  return { session: session.data };
}
