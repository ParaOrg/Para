/** The parts of the page's address the forward reads: `window.location` has them. */
interface PageAddress {
  pathname: string;
  search: string;
  hash: string;
}

/**
 * Where to send an auth result that arrived on the public map, or null to stay.
 *
 * A contributor's sign-up email whose link was sent to an address Supabase does not list lands
 * on the Site URL, /, with `type=email_change`: the contributor page takes it out of the address.
 * Where that page is off (`isContributorPageOn` false, docs/adr/0019) nothing can finish it, and
 * the Worker's 302 from /contribute/ back to / keeps the fragment, so forwarding there would loop:
 * the map's own address, query and fragment cleared, is the answer instead.
 *
 * A password-reset email sent before /studio/ existed still links to /, an invite links to the
 * project's Site URL (/), and Supabase reports a refused link with `error_code` and
 * `error_description` in the address. Only the studio can finish either, so the query and
 * fragment go there untouched. This page never reads the token itself: it has no Supabase client.
 *
 * Deliberately narrow. A bare `code=` or `error=` could mean anything (a share link carrying a
 * route code, one day), and the studio's client uses the implicit flow, which never sends `code`.
 */
export function addressForAuthResult(
  { pathname, search, hash }: PageAddress,
  isContributorPageOn: boolean,
): string | null {
  // Never forward the studio to itself, should this page ever be served there.
  if (pathname.startsWith('/studio')) return null;
  const carriesAuth = (params: URLSearchParams) =>
    params.get('type') === 'recovery' ||
    params.get('type') === 'invite' ||
    params.has('error_code') ||
    params.has('error_description');
  const query = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.replace(/^#/, ''));
  const isEmailChange = (params: URLSearchParams) => params.get('type') === 'email_change';
  if (isEmailChange(query) || isEmailChange(fragment)) {
    return isContributorPageOn ? `/contribute/${search}${hash}` : pathname;
  }
  return carriesAuth(query) || carriesAuth(fragment) ? `/studio/${search}${hash}` : null;
}
