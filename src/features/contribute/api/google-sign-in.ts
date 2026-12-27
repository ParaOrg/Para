import { accountErrorOf, authError } from './account-errors';
import type { ContributeClient } from './contribute-client';
import { dropGoogleAttempt, keepGoogleAttempt, wasLinkRefused } from './google-attempt';
import { loadEarlierIdentity } from './load-earlier-identity';
import { requireClient } from './require-client';

/** Where Google's answer lands: this page, which finishes the sign-in (google-return.ts). */
const landing = (): string => `${window.location.origin}/contribute/`;

/**
 * Joins Google to the phone's anonymous user, which then is the account under the same id, so
 * every upload it sent is already the account's. False when the project does not allow joining
 * ("Manual linking" off): the caller signs in with a claim instead.
 */
async function link(client: ContributeClient): Promise<boolean> {
  keepGoogleAttempt({ kind: 'link', claimToken: null, startedAt: Date.now() });
  const { error } = await client.auth.linkIdentity({
    provider: 'google',
    options: { redirectTo: landing() },
  });
  if (!error) return true;
  dropGoogleAttempt();
  if (error.code === 'manual_linking_disabled') return false;
  throw authError(error);
}

/**
 * Signs in to the Google account's own user: a new account, or the Para account that already has
 * that Google account (or its email). A phone with an anonymous user of its own first takes a claim
 * on that user's uploads, which the return finishes as the account (google-return.ts).
 */
async function signInWithGoogle(client: ContributeClient, isAnonymous: boolean): Promise<void> {
  const claimToken = isAnonymous ? await (await loadEarlierIdentity()).beginClaim(client) : null;
  keepGoogleAttempt({ kind: 'sign-in', claimToken, startedAt: Date.now() });
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: landing() },
  });
  if (!error) return;
  dropGoogleAttempt();
  throw authError(error);
}

/**
 * Leaves for Google's sign-in; this page opens again on its answer. An anonymous phone joins
 * Google to its own user, unless that already failed on this page; a phone with no user signs in.
 */
export async function startGoogleSignIn(): Promise<void> {
  try {
    const client = await requireClient();
    const { data } = await client.auth.getSession();
    const isAnonymous = data.session?.user.is_anonymous === true;
    if (isAnonymous && !wasLinkRefused() && (await link(client))) return;
    await signInWithGoogle(client, isAnonymous);
  } catch (error) {
    throw accountErrorOf(error);
  }
}
