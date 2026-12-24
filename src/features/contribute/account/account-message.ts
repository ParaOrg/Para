import { AccountError, type AccountProblem } from '../api/account-problem';

/** The one line the person reads for each problem: what happened, and what to do. */
export const ACCOUNT_MESSAGES: Record<AccountProblem, string> = {
  'wrong-credentials': 'Wrong email or password',
  'wrong-current-password': 'That’s not your current password',
  'needs-recent-sign-in': 'For your safety, log out and log in again, then change your password.',
  'email-taken': 'That email already has an account',
  'weak-password': 'Use at least 8 characters, with letters and numbers',
  offline: "No signal — try again when you're online",
  'check-failed': 'The check that you are a person did not pass. Try again.',
  'profile-not-saved': "Your account is made, but your name and number didn't save. Try again.",
  'code-rejected': 'That code is wrong or has expired. Check it, or send a new code.',
  'email-not-confirmed':
    'Your email isn’t confirmed yet. Enter the code from the email, or open its link.',
  'same-password': "That's already your password. Choose a new one.",
  'rate-limited': 'Too many tries. Wait a few minutes, then try again.',
  'emails-too-soon': 'Too many emails just now. Try again in a minute.',
  'google-taken':
    'That Google account has a Para account. Tap Continue with Google again to log in.',
  'google-not-finished': "Google sign-in didn't finish. Try again, or use your email.",
  'not-deletable': "This account can't be deleted here. Ask Para's team to remove it.",
  unavailable: 'Accounts are not available on this page.',
  'not-accepting': "Para can't take this right now. Try again later.",
};

/** The one line to show for a failed request; one the page does not know is Para not accepting it. */
export function messageOf(error: Error | null): string | null {
  if (!error) return null;
  if (error instanceof AccountError) return ACCOUNT_MESSAGES[error.problem];
  console.error('An account request failed.', error);
  return ACCOUNT_MESSAGES['not-accepting'];
}
