import { signedInAccount, type Account } from './account';
import { accountErrorOf, authError } from './account-errors';
import { AccountError } from './account-problem';
import { sessionOf } from './account-session';
import { callRpc } from './call-rpc';
import type { ContributeClient } from './contribute-client';
import { requireClient } from './require-client';
import { ensureSignedIn } from './upload-contribution';
import { PUBLIC_SITE } from '../common/public-site';
import { isNativeApp } from '../native-bridge/native-app';

export interface SignUpInput {
  name: string;
  email: string;
  /** Already in the form the database stores: +639XXXXXXXXX, or null for none. */
  phone: string | null;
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
export function confirmedLanding(): string {
  return `${isNativeApp() ? PUBLIC_SITE : window.location.origin}/contribute/`;
}

/** Whether `email` is the user's own now, rather than waiting to be confirmed. */
export function isEmailOf(user: { email?: string } | null, email: string): boolean {
  return user?.email?.toLowerCase() === email.toLowerCase();
}

/**
 * The account the page goes on with after the sign-up of `email` failed, from the one stored on the
 * phone: the sign-up's own is made all the same and still to finish, its name and number asked for
 * next. Another, signed in from another tab, stays as it is: this form's are not for it.
 */
export function accountAfterFailedSignUp(stored: Account | null, email: string): Account | null {
  return stored && isEmailOf(stored, email) ? { ...stored, hasProfile: false } : stored;
}

/** Whether the user's email waiting to be confirmed is `email`: a code for it is on its way. */
async function isWaitingFor(client: ContributeClient, email: string): Promise<boolean> {
  const { data, error } = await client.auth.getUser();
  return !error && isEmailOf({ email: data.user.new_email }, email);
}

/**
 * Stops a sign-up's request once the phone is signed in to an account (from another tab, while the
 * form was open): its email and password would become that account's.
 */
export async function stopIfSignedIn(client: ContributeClient): Promise<void> {
  const { data, error } = await client.auth.getSession();
  if (error) throw authError(error);
  if (data.session && !data.session.user.is_anonymous) {
    throw new AccountError('not-accepting', 'The phone is signed in to an account now.');
  }
}

/**
 * Gives the phone's anonymous user the email and the password in one request: Supabase takes a
 * password for an anonymous user given an email with it. True when the email is the account's at
 * once ("Confirm email" off), false when it waits for the emailed code. Within the project's
 * cool-down no email goes: the code already on its way still finishes the account if it was for
 * this address, and for another (a typo put right) the person waits.
 */
async function giveEmail(client: ContributeClient, input: SignUpInput): Promise<boolean> {
  await stopIfSignedIn(client);
  const { data, error } = await client.auth.updateUser(
    { email: input.email, password: input.password },
    { emailRedirectTo: confirmedLanding() },
  );
  if (!error) return isEmailOf(data.user, input.email);
  if (error.code !== 'over_email_send_rate_limit') throw authError(error);
  if (await isWaitingFor(client, input.email)) return false;
  throw new AccountError('emails-too-soon', error.message);
}

export type ProfileInput = Pick<SignUpInput, 'name' | 'phone'>;

/** `accountId`'s name and number, stored on its contributor row. A number left out is taken off it. */
async function sendProfile(accountId: string | null, { name, phone }: ProfileInput): Promise<void> {
  const { client, accessToken } = await sessionOf(accountId);
  const stored = { name, phone: phone ?? undefined };
  const result = await callRpc(client, 'set_profile', stored, { accessToken });
  if (result.kind === 'failure') {
    if (result.isOffline) throw new AccountError('offline', result.message);
    console.warn(`Para did not take the profile (HTTP ${result.status}):`, result.message);
    throw new AccountError('profile-not-saved', result.message);
  }
}

/**
 * The account's password, once its email is confirmed: the one typed last, should a sign-up sent
 * again within the cool-down have set none. The same password again is already set.
 */
export async function setSignUpPassword(client: ContributeClient, password: string): Promise<void> {
  const { error } = await client.auth.updateUser({ password });
  if (error && error.code !== 'same_password') throw authError(error);
}

/** The last step of every sign-up, its email `accountId`'s: the name and number stored. */
export async function completeAccount(
  client: ContributeClient,
  accountId: string | null,
  input: ProfileInput,
): Promise<Account> {
  await sendProfile(accountId, input);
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
    const accountId = await ensureSignedIn(input.captchaToken);
    const client = await requireClient();
    if (!(await giveEmail(client, input))) return { kind: 'confirm-email' };
    return { kind: 'made', account: await completeAccount(client, accountId, input) };
  } catch (error) {
    throw accountErrorOf(error);
  }
}

/** Stores the name and number of `accountId`, the account the form was shown for. */
export async function saveProfile(accountId: string | null, input: ProfileInput): Promise<Account> {
  try {
    const client = await requireClient();
    return await completeAccount(client, accountId, input);
  } catch (error) {
    throw accountErrorOf(error);
  }
}
