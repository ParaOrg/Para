import { PUBLISHED_ALREADY, PublishUnansweredError } from './not-published';
import { RecordingsUnreadError } from '../data/draft-recordings';
import { SAVE_BUSY } from '../data/draft-words';

/** What the note of a failed save offers: the same press again, or a new look at the map. */
export type WayOn = 'try-again' | 'check-map';

/** Why a form's save did nothing, or may have, as its note says it (SaveNote). */
export interface SaveFailure {
  text: string;
  tone: 'problem' | 'warning' | 'info' | 'offline';
  wayOn: WayOn | null;
}

const OFFLINE =
  'Nothing was saved. Check your connection and try again. Your drawing is still here.';
const NO_ANSWER =
  'Para did not answer, so your draft may not be saved. Try again: your drawing is still here.';

/** What each browser says of a request that never got an answer, the draft's own calls named first. */
const NO_CONNECTION =
  /^((claim|save)_draft: )?(\w*Error: )?(failed to fetch|networkerror[^:]*|load failed)( \(.*\))?\.?$/i;

/** Less the browser's own reason, in brackets. */
const withoutCause = (text: string): string => text.replace(/ \(.*\)(?=[.,] )/, '');
/** Less the words its button says. */
const withoutRetry = (text: string): string => text.replace(/ Try again\.$/, '');

/** Whether the device has no connection, as far as the browser knows. */
export const isOffline = (): boolean =>
  typeof navigator !== 'undefined' && navigator.onLine === false;

/**
 * A save's error in the editor's words, with what to press next. Only one pressed with no connection
 * (`wasOffline`) is told that nothing was saved: a request that left may have been answered since.
 */
export function saveFailure(reason: unknown, wasOffline = false): SaveFailure {
  const text = reason instanceof Error ? reason.message : String(reason);
  if (reason instanceof PublishUnansweredError)
    return { text: withoutCause(text), tone: 'warning', wayOn: 'check-map' };
  if (reason instanceof Error && reason.cause instanceof RecordingsUnreadError)
    return { text: withoutRetry(withoutCause(text)), tone: 'warning', wayOn: 'try-again' };
  if (text === PUBLISHED_ALREADY) return { text, tone: 'info', wayOn: null };
  if (text === SAVE_BUSY) return { text: withoutRetry(text), tone: 'warning', wayOn: 'try-again' };
  if (NO_CONNECTION.test(text))
    return wasOffline
      ? { text: OFFLINE, tone: 'offline', wayOn: 'try-again' }
      : { text: NO_ANSWER, tone: 'warning', wayOn: 'try-again' };
  return { text, tone: 'problem', wayOn: null };
}
