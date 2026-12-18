/*
 * Google's answer, as Supabase sends the person back to this page: a one-time code in the query,
 * or why it went wrong (in the query and again in the fragment). It is read once, as the feature
 * first loads, before the address is cleared of it (clear-auth-result.ts), and kept here in memory
 * for the first call that needs the client (require-client.ts).
 */

/** What came back: a code to turn into a session, or the error Supabase or Google gave. */
export type OAuthReturn =
  { kind: 'code'; code: string } | { kind: 'refused'; errorCode: string | null };

/** The answer an address carries, or null when it carries none. */
export function oauthReturnOf(location: Pick<Location, 'search' | 'hash'>): OAuthReturn | null {
  const query = new URLSearchParams(location.search);
  const code = query.get('code');
  if (code) return { kind: 'code', code };
  const fragment = new URLSearchParams(location.hash.replace(/^#/, ''));
  for (const params of [query, fragment]) {
    if (params.has('error') || params.has('error_code')) {
      return { kind: 'refused', errorCode: params.get('error_code') ?? params.get('error') };
    }
  }
  return null;
}

let kept: OAuthReturn | null = null;

/** Keeps the answer in this page's address, before anything clears it. */
export function keepOAuthReturn(location: Pick<Location, 'search' | 'hash'>): void {
  kept = oauthReturnOf(location);
}

/** The answer kept, once: reading it spends it, so a code is never sent twice. */
export function takeOAuthReturn(): OAuthReturn | null {
  const answer = kept;
  kept = null;
  return answer;
}
