/*
 * An email's link from Para's sign-up lands on this page with its answer in the address: the
 * tokens of a confirmed email (or a one-time code), or why it was refused (an expired link). The
 * page never signs in from an email's address (its client reads no session from the URL): the
 * phone that asked for the code finishes the account, by the code or by its "opened the link"
 * line. Google's sign-in comes back the same way, with a code or an error, which the page keeps
 * first (oauth-return.ts). The answer is taken out of the address before the page reads its
 * screen from it, so no token or code stays in the history.
 */

/** What an auth answer in an address carries, any one of which marks it. */
const AUTH_KEYS = [
  'access_token',
  'refresh_token',
  'token_hash',
  'code',
  'error',
  'error_code',
  'error_description',
];

const carriesAuth = (params: URLSearchParams): boolean =>
  AUTH_KEYS.some((key) => params.has(key)) || params.get('type') === 'email_change';

/** The address with an email link's answer taken out, or null when it carries none. */
export function addressWithoutAuthResult(
  location: Pick<Location, 'pathname' | 'search' | 'hash'>,
): string | null {
  const query = new URLSearchParams(location.search);
  const fragment = new URLSearchParams(location.hash.replace(/^#/, ''));
  if (!carriesAuth(query) && !carriesAuth(fragment)) return null;
  return location.pathname;
}

/** Takes an email link's answer out of this page's address, before anything reads it. */
export function clearAuthResultFromAddress(): void {
  const clean = addressWithoutAuthResult(window.location);
  if (clean !== null) window.history.replaceState(window.history.state, '', clean);
}
