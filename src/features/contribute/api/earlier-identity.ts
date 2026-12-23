import * as z from 'zod/mini';

import { AccountError } from './account-problem';
import { callRpc } from './call-rpc';
import { claimFailureOutcome, type ClaimOutcome } from './claim-outcome';
import {
  dropPendingClaim,
  keepPendingClaim,
  readPendingClaim,
  type PendingClaim,
} from './claim-token';
import type { ContributeClient } from './contribute-client';

const tokenSchema = z.uuid();
const movedSchema = z.int();

/**
 * Whether the phone's session is its own anonymous user, with uploads of its own that signing in
 * would leave behind. A session read from storage is enough: no signal is needed to know it.
 */
async function isAnonymous(client: ContributeClient): Promise<boolean> {
  const { data } = await client.auth.getSession();
  return data.session?.user.is_anonymous === true;
}

/**
 * One-time token for this anonymous identity's claim; it is good for 10 minutes. Null when the
 * database says the phone is not anonymous after all (a stale session): there is nothing to claim.
 */
export async function beginClaim(client: ContributeClient): Promise<string | null> {
  const result = await callRpc(client, 'begin_claim');
  if (result.kind === 'failure') {
    if (result.isOffline) throw new AccountError('offline', result.message);
    if (result.code === '42501') {
      console.warn(`Para did not begin a claim (${result.message}); signing in without one.`);
      return null;
    }
    console.warn(`Para did not begin the claim (HTTP ${result.status}):`, result.message);
    throw new AccountError('not-accepting', result.message);
  }
  const token = tokenSchema.safeParse(result.data);
  if (!token.success) {
    console.warn('Para gave an unexpected answer to begin_claim:', result.data);
    throw new AccountError('not-accepting', 'begin_claim answered with no token');
  }
  return token.data;
}

async function finishClaim(
  client: ContributeClient,
  claim: PendingClaim,
  accessToken: string,
): Promise<ClaimOutcome> {
  // Kept as tried before the request goes: the answer may be lost after the server acted.
  keepPendingClaim({ ...claim, wasTried: true });
  const result = await callRpc(client, 'finish_claim', { token: claim.token }, { accessToken });
  if (result.kind === 'failure') return claimFailureOutcome(result, result.status, claim.wasTried);
  const moved = movedSchema.safeParse(result.data);
  if (!moved.success) {
    console.warn('Para gave an unexpected answer to finish_claim:', result.data);
    return { kind: 'retry' };
  }
  return { kind: 'done', moved: moved.data };
}

let finishing: Promise<number> | null = null;

/**
 * Finishes the claim this phone kept, if any, as the account it is bound to. Another account
 * signed in leaves it alone, and no account leaves it for later. Never throws: a claim that
 * cannot finish now stays for the next start. Answers how many uploads moved.
 */
export function finishPendingClaim(client: ContributeClient): Promise<number> {
  finishing ??= (async () => {
    const claim = readPendingClaim();
    if (!claim) return 0;
    const { data } = await client.auth.getSession();
    const { session } = data;
    if (!session || session.user.is_anonymous) return 0;
    if (claim.accountId === null) {
      // The sign-in answered but the phone never learned who it was: it cannot say whose this is.
      console.warn('The pending claim has no account; dropping it.');
      dropPendingClaim();
      return 0;
    }
    if (claim.accountId !== session.user.id) return 0;
    const outcome = await finishClaim(client, claim, session.access_token);
    if (outcome.kind === 'retry') return 0;
    dropPendingClaim();
    return outcome.kind === 'done' ? outcome.moved : 0;
  })()
    .catch((error: unknown) => {
      console.warn('The claim of earlier uploads did not finish.', error);
      return 0;
    })
    .finally(() => {
      finishing = null;
    });
  return finishing;
}

/** A sign-in's answer, after finishing a claim an earlier sign-in left for this account. */
async function finishedAfter<T extends { error: unknown }>(
  client: ContributeClient,
  result: T,
): Promise<T> {
  if (!result.error) await finishPendingClaim(client);
  return result;
}

/**
 * Runs a password sign-in around the phone's own anonymous identity, if it has one: while the
 * phone is still anonymous it asks `begin_claim()` for a token and keeps it, signs in, binds the
 * token to the account that signed in and calls `finish_claim(token)` as it. A failed sign-in
 * drops the token. A claim that fails after it does not fail the sign-in; the token stays and
 * is finished later. A sign-in on a phone with no anonymous identity finishes only a claim kept for that account.
 */
export async function aroundEarlierIdentity<T extends { error: unknown }>(
  client: ContributeClient,
  signIn: () => Promise<T>,
): Promise<T> {
  const token = (await isAnonymous(client)) ? await beginClaim(client) : null;
  if (!token) return finishedAfter(client, await signIn());
  keepPendingClaim({ token, wasTried: false, accountId: null });
  let result: T;
  try {
    result = await signIn();
  } catch (error) {
    dropPendingClaim();
    throw error;
  }
  const { data } = await client.auth.getSession();
  if (result.error || !data.session) {
    dropPendingClaim();
    return result;
  }
  keepPendingClaim({ token, wasTried: false, accountId: data.session.user.id });
  await finishPendingClaim(client);
  return result;
}
