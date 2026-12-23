import { AccountError } from '../api/account-problem';
import { ConsentNotAskedError } from '../consent/change-consent';
import { CONSENT_CHANGE_PROBLEMS } from '../consent/withdrawal-words';

/** The one line for a change to the consent that did not go through, or null for none. */
export function consentChangeMessage(error: Error | null): string | null {
  if (error === null) return null;
  if (error instanceof ConsentNotAskedError) return CONSENT_CHANGE_PROBLEMS[error.reason];
  const isUnanswered = error instanceof AccountError && error.problem === 'offline';
  return CONSENT_CHANGE_PROBLEMS[isUnanswered ? 'no-answer' : 'refused'];
}
