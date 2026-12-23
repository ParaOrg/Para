import { isNoAnswer } from './upload-problem';

/**
 * Why signing up or signing in did not go through.
 * - `wrong-credentials`: the email and password do not match an account.
 * - `wrong-current-password`: changing the password, the current one given is not the account's.
 * - `needs-recent-sign-in`: Para wants a recent sign-in before the password changes.
 * - `email-taken`: that email already has an account.
 * - `weak-password`: the project turned the password away: too short, or without a letter and a digit.
 * - `offline`: no answer; the same request can be sent again.
 * - `check-failed`: the bot check was not passed.
 * - `profile-not-saved`: the account was made but its name and number were not stored.
 * - `code-rejected`: the 6-digit code is wrong or has expired; the project answers both the same.
 * - `email-not-confirmed`: a sign-up's email is not confirmed yet, by its code or its link.
 * - `same-password`: the new password is the one the account already has.
 * - `rate-limited`: too many emails or tries; waiting is the only fix.
 * - `emails-too-soon`: a sign-up's email sent again within the project's cool-down, to another address.
 * - `google-taken`: that Google account is already another Para account's; signing in to it is next.
 * - `google-not-finished`: Google's sign-in came back without one: cancelled, expired, or refused.
 * - `not-deletable`: the account cannot be deleted from this page (an editor's, or one that still
 *   owns part of the map); Para's team removes it.
 * - `unavailable`: this build has no database to sign in to.
 * - `not-accepting`: Para answered, but not in a way the page knows; most likely its settings.
 */
export type AccountProblem =
  | 'wrong-credentials'
  | 'wrong-current-password'
  | 'needs-recent-sign-in'
  | 'email-taken'
  | 'weak-password'
  | 'offline'
  | 'check-failed'
  | 'profile-not-saved'
  | 'code-rejected'
  | 'email-not-confirmed'
  | 'same-password'
  | 'rate-limited'
  | 'emails-too-soon'
  | 'google-taken'
  | 'google-not-finished'
  | 'not-deletable'
  | 'unavailable'
  | 'not-accepting';

export class AccountError extends Error {
  readonly problem: AccountProblem;
  constructor(problem: AccountProblem, detail: string) {
    super(detail);
    this.name = 'AccountError';
    this.problem = problem;
  }
}

interface AuthFailure {
  name: string;
  message: string;
  status?: number;
  code?: string;
}

const EMAIL_TAKEN_CODES = new Set([
  'email_exists',
  'user_already_exists',
  'identity_already_exists',
]);

const RATE_LIMIT_CODES = new Set(['over_email_send_rate_limit', 'over_request_rate_limit']);

/**
 * Sorts a failed Auth call. No answer (the fetch itself failed) is no signal; any
 * other answer the page does not know is Para not accepting the request.
 */
export function accountProblemOf(error: AuthFailure): AccountProblem {
  if (error.code === 'invalid_credentials') return 'wrong-credentials';
  if (error.code && EMAIL_TAKEN_CODES.has(error.code)) return 'email-taken';
  if (error.code === 'weak_password') return 'weak-password';
  if (error.code === 'otp_expired') return 'code-rejected';
  if (error.code === 'same_password') return 'same-password';
  if (error.code === 'reauthentication_needed') return 'needs-recent-sign-in';
  if (error.code && RATE_LIMIT_CODES.has(error.code)) return 'rate-limited';
  if (error.code === 'captcha_failed' || /captcha/i.test(error.message)) return 'check-failed';
  return isNoAnswer(error) ? 'offline' : 'not-accepting';
}
