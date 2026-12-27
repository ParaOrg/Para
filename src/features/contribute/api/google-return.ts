import { AccountError, accountProblemOf } from './account-problem';
import { keepPendingClaim } from './claim-token';
import type { ContributeClient } from './contribute-client';
import {
  dropGoogleAttemptBefore,
  rememberLinkRefused,
  takeGoogleAttempt,
  type GoogleAttempt,
} from './google-attempt';
import { loadEarlierIdentity } from './load-earlier-identity';
import { takeOAuthReturn } from './oauth-return';
import { keepPendingEmail } from './pending-sign-up';

/** Supabase's answers for a Google account that is already another user's. */
const TAKEN_CODES = new Set(['identity_already_exists', 'email_exists', 'user_already_exists']);

let problem: AccountError | null = null;
const listeners = new Set<() => void>();

function setProblem(next: AccountError | null): void {
  problem = next;
  for (const listener of listeners) listener();
}

/** Calls `listener` whenever googleProblem changes; answers the way to stop. */
export function subscribeGoogleProblem(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Why the last Google sign-in came back without one, for the Sign in page; null when none did. */
export function googleProblem(): AccountError | null {
  return problem;
}

/** The problem has been read and acted on: a new try, or another page. */
export function clearGoogleProblem(): void {
  if (problem) setProblem(null);
}

/**
 * The problem for a refused answer. A join that failed is not tried again on this page: the next
 * try signs in instead, which is what a Google account already another account's needs.
 */
function refusalOf(errorCode: string | null, attempt: GoogleAttempt): AccountError {
  if (attempt.kind === 'link') rememberLinkRefused();
  const isTaken = errorCode !== null && TAKEN_CODES.has(errorCode);
  return new AccountError(isTaken ? 'google-taken' : 'google-not-finished', errorCode ?? '');
}

/** The anonymous user's uploads, claimed by the account that signed in; a failure waits for the next start. */
async function claimFor(client: ContributeClient, token: string, accountId: string): Promise<void> {
  keepPendingClaim({ token, accountId, wasTried: false });
  try {
    await (await loadEarlierIdentity()).finishPendingClaim(client);
  } catch (error) {
    console.warn('The claim code did not load; the next start finishes the claim.', error);
  }
}

async function finish(client: ContributeClient): Promise<void> {
  const answer = takeOAuthReturn();
  if (!answer) {
    // Done here, not as the page opens, to keep the mark's code out of the page's opening chunk:
    // every flow that could use or replace a mark asks for the client, and so this, first.
    dropGoogleAttemptBefore(performance.timeOrigin);
    return;
  }
  const attempt = takeGoogleAttempt();
  // An email link's answer, or a Google sign-in given up on: the page never signs in from those.
  if (!attempt) return;
  if (answer.kind === 'refused') {
    setProblem(refusalOf(answer.errorCode, attempt));
    return;
  }
  const { data, error } = await client.auth.exchangeCodeForSession(answer.code);
  if (error) {
    const isOffline = accountProblemOf(error) === 'offline';
    setProblem(
      isOffline
        ? new AccountError('offline', error.message)
        : refusalOf(error.code ?? null, attempt),
    );
    return;
  }
  // Signed in to an account: no sign-up by email waits on this phone any more.
  keepPendingEmail(null);
  if (attempt.claimToken) await claimFor(client, attempt.claimToken, data.user.id);
}

let finishing: Promise<void> | null = null;

/**
 * Finishes the Google sign-in this phone left for and came back from: its code turned into the
 * session, and an anonymous user's uploads claimed by the account. Callers meanwhile wait for the
 * same one; later ones find the answer spent and nothing to do. Never throws: what went wrong
 * waits for the Sign in page (googleProblem).
 */
export function finishGoogleReturn(client: ContributeClient): Promise<void> {
  finishing ??= finish(client)
    .catch((error: unknown) => {
      console.warn('The Google sign-in did not finish.', error);
      setProblem(new AccountError('google-not-finished', String(error)));
    })
    .finally(() => {
      finishing = null;
    });
  return finishing;
}
