/** A failed Supabase Auth call, as supabase-js reports it. */
interface AuthFailure {
  name?: string;
  message: string;
  status?: number;
  code?: string;
}

/**
 * What a failed Auth call is about: what was typed (`refused`), which turns its field red, or
 * something else, which the card says on a line of its own (AuthNotice).
 */
export type AuthProblemKind = 'refused' | 'busy' | 'bot' | 'offline' | 'link' | 'other';

export interface AuthProblem {
  kind: AuthProblemKind;
  message: string;
}

const RATE_LIMIT_CODES = new Set(['over_email_send_rate_limit', 'over_request_rate_limit']);

/**
 * What the studio's sign-in screens say for a failed Auth call: what happened
 * and what to do, never Supabase's own sentence. `wrongCredentials` is the
 * screen's own words for a password that does not match. Anything else is a
 * plain sentence, and Supabase's goes to the console for whoever debugs it.
 */
export function authProblem(error: AuthFailure, wrongCredentials: string): AuthProblem {
  if (error.code === 'invalid_credentials' || error.message === 'Invalid login credentials')
    return { kind: 'refused', message: wrongCredentials };
  if (error.code && RATE_LIMIT_CODES.has(error.code))
    return {
      kind: 'busy',
      message: 'Too many tries for now. Wait a few minutes, then try again.',
    };
  if (error.code === 'captcha_failed' || /captcha/i.test(error.message))
    return {
      kind: 'bot',
      message: 'The check that you are not a bot did not go through. Try again.',
    };
  // No answer at all: supabase-js names a failed fetch, with no status.
  if (error.name === 'AuthRetryableFetchError' || error.status === 0)
    return {
      kind: 'offline',
      message: 'No connection to Para. Check your internet, then try again.',
    };
  console.warn(`Auth refused: ${error.code ?? error.status ?? ''} ${error.message}`);
  return { kind: 'other', message: 'That did not go through. Try again in a moment.' };
}
