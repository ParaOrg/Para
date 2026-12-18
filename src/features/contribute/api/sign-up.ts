import { signedInAccount, type Account } from './account';
import { accountErrorOf, authError } from './account-errors';
import { AccountError } from './account-problem';
import { callRpc } from './call-rpc';
import type { ContributeClient } from './contribute-client';
import { requireClient } from './require-client';
import { ensureSignedIn } from './upload-contribution';
import { PUBLIC_SITE } from '../common/public-site';
import { isNativeApp } from '../native-bridge/native-app';

export interface SignUpInput {
  name: string;
  email: string;
  /** Already in the form the database stores: +639XXXXXXXXX. */
  phone: string;
  password: string;
  captchaToken?: string;
}

/**
 * A sign-up's answer: the account, made at once; or, where the project asks for the email to be
 * confirmed ("Confirm email" on), a code sent to it, which finishes the account (confirm-sign-up.ts).
 */
export type SignUpResult = { kind: 'made'; account: Account } | { kind: 'confirm-email' };

/**
 * Where the email's link lands, beside its code: this page. The Android app's own address is the
 * phone's, which no email can reach, so its link goes to the site's.
 */
function confirmedLanding(): string {
  return `${isNativeApp() ? PUBLIC_SITE : window.location.origin}/contribute/`;
}

/** Whether `email` is the user's own now, rather than waiting to be confirmed. */
export function isEmailOf(user: { email?: string } | null, email: string): boolean {
  return user?.email?.toLowerCase() === email.toLowerCase();
}

interface EmailAnswer {
  /** The email is the account's now: the project does not ask for it to be confirmed. */
  isConfirmed: boolean;
  isPasswordSet: boolean;
}

/**
 * Gives the phone's anonymous user the email and the password in one request. A project that
 * takes no password before the email is confirmed refuses both: the email goes alone then, and
 * the password follows once it is confirmed. An email already sent a code moments ago is not sent
 * another (the project's cool-down): the code on its way still finishes the account.
 */
async function giveEmail(client: ContributeClient, input: SignUpInput): Promise<EmailAnswer> {
  const options = { emailRedirectTo: confirmedLanding() };
  const both = await client.auth.updateUser(
    { email: input.email, password: input.password },
    options,
  );
  if (!both.error) {
    return { isConfirmed: isEmailOf(both.data.user, input.email), isPasswordSet: true };
  }
  if (both.error.code === 'over_email_send_rate_limit') {
    return { isConfirmed: false, isPasswordSet: false };
  }
  if (both.error.code !== 'validation_failed') throw authError(both.error);
  const alone = await client.auth.updateUser({ email: input.email }, options);
  if (alone.error) throw authError(alone.error);
  return { isConfirmed: isEmailOf(alone.data.user, input.email), isPasswordSet: false };
}

/** The profile's name and number, stored on the contributor row. Needs an account's session. */
async function sendProfile(
  client: ContributeClient,
  { name, phone }: Pick<SignUpInput, 'name' | 'phone'>,
): Promise<void> {
  const result = await callRpc(client, 'set_profile', { name, phone });
  if (result.kind === 'failure') {
    if (result.isOffline) throw new AccountError('offline', result.message);
    console.warn(`Para did not take the profile (HTTP ${result.status}):`, result.message);
    throw new AccountError('profile-not-saved', result.message);
  }
}

/**
 * The account's password, where giving the email could not set it. The same password again is
 * already set: a project that took it with the email answers so.
 */
export async function setSignUpPassword(client: ContributeClient, password: string): Promise<void> {
  const { error } = await client.auth.updateUser({ password });
  if (error && error.code !== 'same_password') throw authError(error);
}

/** The last step of every sign-up, its email the account's: the name and number stored. */
export async function completeAccount(
  client: ContributeClient,
  input: Pick<SignUpInput, 'name' | 'phone'>,
): Promise<Account> {
  await sendProfile(client, input);
  return await signedInAccount(client);
}

/**
 * Makes an account of this phone: its anonymous user becomes a permanent one with the same id, so
 * every upload the phone already sent is the account's at once. If only the profile then fails,
 * the account stays and `saveProfile` finishes it. Where the project asks for the email to be
 * confirmed, the user stays anonymous, recording as before, until the emailed code comes back.
 */
export async function signUp(input: SignUpInput): Promise<SignUpResult> {
  try {
    await ensureSignedIn(input.captchaToken);
    const client = await requireClient();
    const answer = await giveEmail(client, input);
    if (!answer.isConfirmed) return { kind: 'confirm-email' };
    if (!answer.isPasswordSet) await setSignUpPassword(client, input.password);
    return { kind: 'made', account: await completeAccount(client, input) };
  } catch (error) {
    throw accountErrorOf(error);
  }
}

/** Finishes an account that has none: stores the name and number. Its email is already set. */
export async function saveProfile(input: Pick<SignUpInput, 'name' | 'phone'>): Promise<Account> {
  try {
    const client = await requireClient();
    return await completeAccount(client, input);
  } catch (error) {
    throw accountErrorOf(error);
  }
}
