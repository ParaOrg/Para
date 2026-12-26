import { LINK_ACCOUNT_GONE, type setPasswordProblem } from './password-rule';
import type { StudioClient } from '../data/supabase';

/** Where the page stands with a password-reset link, or an invite (use-password-recovery.ts). */
export interface PasswordRecovery {
  recovering: boolean;
  /** The link was an invite: the account has no password yet. */
  isInvite: boolean;
  error: string | null;
  /** The account the link signed in, the only one the password is for; null until it is known. */
  accountId: string | null;
}

/**
 * The recovery after an auth event for `accountId` (null: signed out). Supabase's PASSWORD_RECOVERY
 * names the link's account. For an invite, or a link used before this page listened, the first
 * account heard of is the link's; one signed in later, from another tab, never replaces it.
 */
export function recoveryAfter(
  recovery: PasswordRecovery,
  event: string,
  accountId: string | null,
): PasswordRecovery {
  if (event === 'PASSWORD_RECOVERY') {
    return { recovering: true, isInvite: false, error: null, accountId };
  }
  if (!recovery.recovering || recovery.accountId !== null || accountId === null) return recovery;
  return { ...recovery, accountId };
}

type SetPasswordFailure = Parameters<typeof setPasswordProblem>[0];

/**
 * Sets `accountId`'s password, or answers why not (setPasswordProblem says it). Supabase sets
 * it for whoever is signed in, so nothing is sent once that is another account, or none.
 */
export async function setPasswordOf(
  client: StudioClient,
  accountId: string,
  password: string,
): Promise<SetPasswordFailure | null> {
  const { data, error: sessionError } = await client.auth.getSession();
  if (sessionError) return sessionError;
  if (data.session?.user.id !== accountId) {
    return {
      code: LINK_ACCOUNT_GONE,
      message: "The link's account is not signed in any more.",
    };
  }
  const { error } = await client.auth.updateUser({ password });
  return error;
}
