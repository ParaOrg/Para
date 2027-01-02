import { FIX_WAIT_MS } from './locator-rules';
import type { Locator } from './use-locator';

/**
 * What the locator has to say when it cannot show where the commuter is, or turn the map the way
 * they face, for the page to say
 * as a problem toast with the location drawing. One id for every kind, the one the contributor
 * page's own location problems use, so a tap again, or one kind turning into another, says it
 * in the same toast and never stacks a second.
 */
export interface LocatorNote {
  id: typeof LOCATOR_NOTE_ID;
  /** One line, about 30 characters on a phone: what happened. */
  title: string;
  /** What to do about it. */
  body: string;
  /** The browser is still looking: a place may yet come, with nothing more asked. */
  isStillLooking?: boolean;
  /** How long asking again after this note may look, before it is said again. */
  looksAgainMs?: number;
  /** Asked for again by a part that says itself they are being found: no toast of it meanwhile. */
  isHushed?: boolean;
}

export const LOCATOR_NOTE_ID = 'location';

const DENIED_NOTE: LocatorNote = {
  id: LOCATOR_NOTE_ID,
  title: 'Location is off for this site',
  body: 'Allow it in your browser settings, then try again.',
};

const UNAVAILABLE_NOTE: LocatorNote = {
  id: LOCATOR_NOTE_ID,
  title: 'Can’t get a location',
  body: 'This browser cannot give one.',
};

/** The contributor app's, when the phone's location is off and stays off after Google's dialog. */
export const LOCATION_OFF_NOTE: LocatorNote = {
  id: LOCATOR_NOTE_ID,
  title: 'Location is off',
  body: 'Turn it on in Quick Settings to see where you are.',
};

/** Safari asks again only once the page is opened anew. */
const TURN_REFUSED_NOTE: LocatorNote = {
  id: LOCATOR_NOTE_ID,
  title: 'Can’t turn the map',
  body: 'Close Para, open it again, then allow motion.',
};

const NO_FIX_NOTE: LocatorNote = {
  id: LOCATOR_NOTE_ID,
  title: 'No fix yet',
  body: 'Try again outdoors, or check that location is on.',
  isStillLooking: true,
  looksAgainMs: FIX_WAIT_MS,
};
const HUSHED_NO_FIX_NOTE: LocatorNote = { ...NO_FIX_NOTE, isHushed: true };

type NoteState = Pick<Locator, 'status' | 'noFix' | 'isHushed' | 'isTurnRefused'>;

/**
 * The note for the locator's state: a note, null once a fix has come (the note is taken back),
 * or undefined while nothing has changed for it: off, or asking, when the last word stands. An
 * iPhone's compass refused is said once, and taken back by the next tap.
 */
export function noteFor({
  status,
  noFix,
  isHushed,
  isTurnRefused,
}: NoteState): LocatorNote | null | undefined {
  if (status === 'denied') return DENIED_NOTE;
  if (status === 'unavailable') return UNAVAILABLE_NOTE;
  if (noFix) return isHushed ? HUSHED_NO_FIX_NOTE : NO_FIX_NOTE;
  if (status === 'on') return isTurnRefused ? TURN_REFUSED_NOTE : null;
  return undefined;
}
