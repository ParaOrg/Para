import type { Account } from './account';
import { accountErrorOf, authError } from './account-errors';
import { AccountError } from './account-problem';
import type { ContributeClient } from './contribute-client';
import { requireClient } from './require-client';
import { completeAccount, isEmailOf, setSignUpPassword, type SignUpInput } from './sign-up';

/**
 * A sign-up waiting for its email to be confirmed: the form as it was sent, held by the page in
 * memory only, never stored, until the account is finished with it.
 */
export type PendingSignUp = Omit<SignUpInput, 'captchaToken'>;

export interface ConfirmSignUpInput {
  pending: PendingSignUp;
  /** The 6 digits from the email; left out when the person says they opened its link instead. */
  code?: string;
}

/**
 * Whether the email is the account's now, as Para says with a renewed token, which also carries
 * the account's claims for the profile that follows.
 */
async function isConfirmed(client: ContributeClient, email: string): Promise<boolean> {
  const { data, error } = await client.auth.refreshSession();
  if (error) throw authError(error);
  return !data.user?.is_anonymous && isEmailOf(data.user, email);
}

/** The email confirmed: the password, where it is not set yet, then the name and number. */
async function finish(client: ContributeClient, pending: PendingSignUp): Promise<Account> {
  await setSignUpPassword(client, pending.password);
  return await completeAccount(client, pending);
}

/**
 * Finishes a sign-up whose email had to be confirmed, by the emailed code, or by its link opened
 * elsewhere (this page, or another browser). The link spends the code: a code refused after it is
 * still a confirmed email, so the account goes on all the same.
 */
export async function confirmSignUp({ pending, code }: ConfirmSignUpInput): Promise<Account> {
  try {
    const client = await requireClient();
    if (code === undefined) {
      if (await isConfirmed(client, pending.email)) return await finish(client, pending);
      throw new AccountError('email-not-confirmed', 'The email is not confirmed yet.');
    }
    const { data, error } = await client.auth.verifyOtp({
      email: pending.email,
      token: code,
      type: 'email_change',
    });
    if (error) {
      if (error.code === 'otp_expired' && (await isConfirmed(client, pending.email))) {
        return await finish(client, pending);
      }
      throw authError(error);
    }
    // An answer with no session leaves the old, anonymous token: a renewed one says account.
    if (!data.session && !(await isConfirmed(client, pending.email))) {
      throw new AccountError('email-not-confirmed', 'The code was taken, but the email is not.');
    }
    return await finish(client, pending);
  } catch (error) {
    throw accountErrorOf(error);
  }
}

export interface ResendSignUpCodeInput {
  email: string;
  captchaToken?: string;
}

/** Sends the sign-up's email again, with a new code and link. */
export async function resendSignUpCode(input: ResendSignUpCodeInput): Promise<void> {
  try {
    const client = await requireClient();
    const { error } = await client.auth.resend({
      type: 'email_change',
      email: input.email,
      options: { captchaToken: input.captchaToken },
    });
    if (error) throw authError(error);
  } catch (error) {
    throw accountErrorOf(error);
  }
}
