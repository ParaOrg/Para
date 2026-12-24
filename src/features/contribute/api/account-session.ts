import { accountErrorOf } from './account-errors';
import { AccountError } from './account-problem';
import type { ContributeClient } from './contribute-client';
import { requireClient } from './require-client';
import { UploadError, signInProblemOf } from './upload-problem';

/**
 * One account's session, taken once. A call made with its token is that account's, even when
 * another person signs in on the phone (another tab, a slow line) before it leaves. The token goes
 * into requests and nowhere else: never kept, never logged.
 */
export interface AccountSession {
  client: ContributeClient;
  accountId: string;
  accessToken: string;
}

/**
 * The session on this phone now, renewed first if it ran out, or null when no one is signed in. One
 * that could not be renewed for want of signal is no answer, not no session: that throws as offline
 * (UploadError), so a send waits for the signal rather than saying the account is signed out.
 */
export async function currentSession(): Promise<AccountSession | null> {
  const client = await requireClient();
  const { data, error } = await client.auth.getSession();
  if (error && signInProblemOf(error) === 'offline') {
    throw new UploadError('offline', `The session could not be renewed: ${error.message}`);
  }
  const { session } = data;
  return session && { client, accountId: session.user.id, accessToken: session.access_token };
}

/**
 * `accountId`'s session, for what is done in that person's name. Throws AccountError when another
 * account is signed in by now, or none: one person's answer must never be stored as another's.
 */
export async function sessionOf(accountId: string | null): Promise<AccountSession> {
  let session: AccountSession | null;
  try {
    session = await currentSession();
  } catch (error) {
    throw accountErrorOf(error);
  }
  if (session?.accountId !== accountId || !session) {
    throw new AccountError('not-accepting', 'Another account is signed in now, or none.');
  }
  return session;
}
