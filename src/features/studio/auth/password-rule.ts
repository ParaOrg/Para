import { authProblem, type AuthProblem } from './auth-problem';

/** The shortest password the project takes (Supabase Auth, "Minimum password length"). */
export const PASSWORD_MIN_LENGTH = 8;

/** Said under a new-password field. */
export const PASSWORD_RULE_HINT = 'At least 8 characters, with letters and numbers';

/** Said when a new password breaks the rule, before sending or as Supabase's `weak_password`. */
export const PASSWORD_RULE_ERROR = 'Use at least 8 characters, with letters and numbers';

/** The code of a reset whose link's account is not the one signed in any more (setPasswordOf). */
export const LINK_ACCOUNT_GONE = 'link_account_gone';

/**
 * Whether a new password meets the project's rule (Supabase Auth's "Letters
 * and digits", minimum 8): checked before sending, so the editor hears it in
 * plain words rather than as Supabase's. Letters are a to z, either case, as
 * Supabase counts them.
 */
export function meetsPasswordRule(password: string): boolean {
  return (
    password.length >= PASSWORD_MIN_LENGTH && /[A-Za-z]/.test(password) && /[0-9]/.test(password)
  );
}

/** What an error Supabase gave on setting a password is about: the rule for `weak_password`. */
export function setPasswordProblem(error: {
  name?: string;
  code?: string;
  message: string;
  status?: number;
}): AuthProblem {
  if (error.code === 'weak_password') return { kind: 'refused', message: PASSWORD_RULE_ERROR };
  if (error.code === 'same_password')
    return { kind: 'refused', message: 'The new password is the same as the current one.' };
  if (error.code === LINK_ACCOUNT_GONE) return { kind: 'link', message: error.message };
  return authProblem(error, 'That password was not accepted. Try again.');
}
