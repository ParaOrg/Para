import * as z from 'zod/mini';

/** Its own key, apart from the session's, which the sign-in this marks replaces. */
export const GOOGLE_ATTEMPT_KEY = 'para.contributor-google';

/**
 * How long an answer from Google is taken as this phone's own: the claim token's 10 minutes. An
 * older mark is a sign-in given up on, and a code arriving after it is not trusted.
 */
export const GOOGLE_ATTEMPT_MS = 10 * 60 * 1000;

const attemptSchema = z.object({
  /** `link`: Google joins the phone's anonymous user. `sign-in`: Google's own account signs in. */
  kind: z.enum(['link', 'sign-in']),
  /** The anonymous user's claim, for a sign-in from a phone with uploads of its own; else null. */
  claimToken: z.nullable(z.uuid()),
  startedAt: z.number(),
});

/** A Google sign-in this phone left for, kept across the trip to Google and back. */
export type GoogleAttempt = z.infer<typeof attemptSchema>;

/** Marks the sign-in about to leave for Google; refused storage leaves its answer unused. */
export function keepGoogleAttempt(attempt: GoogleAttempt): void {
  try {
    localStorage.setItem(GOOGLE_ATTEMPT_KEY, JSON.stringify(attempt));
  } catch (error) {
    console.warn('The phone could not mark its Google sign-in.', error);
  }
}

/**
 * Drops the mark: the sign-in never left, its answer has been used, or it was given up on. A
 * sign-up's email, sent or sent again, calls this as it starts: under PKCE its link's code comes
 * back to this page like Google's, and a mark still kept would have it exchanged as Google's.
 */
export function dropGoogleAttempt(): void {
  try {
    localStorage.removeItem(GOOGLE_ATTEMPT_KEY);
  } catch (error) {
    console.warn('The phone could not drop its Google sign-in mark.', error);
  }
}

/** The mark as kept, or null: none, or unreadable, which is then dropped. */
function readGoogleAttempt(): GoogleAttempt | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(GOOGLE_ATTEMPT_KEY);
  } catch (error) {
    console.warn('The phone could not read its Google sign-in mark.', error);
  }
  if (raw === null) return null;
  try {
    const parsed = attemptSchema.safeParse(JSON.parse(raw));
    if (parsed.success) return parsed.data;
  } catch {
    // Not JSON: no mark this page wrote, dropped below like any other it cannot read.
  }
  dropGoogleAttempt();
  return null;
}

/**
 * The Google sign-in this phone left for, taken (it is used once), or null: none, unreadable, or
 * older than GOOGLE_ATTEMPT_MS.
 */
export function takeGoogleAttempt(now: number = Date.now()): GoogleAttempt | null {
  const attempt = readGoogleAttempt();
  dropGoogleAttempt();
  return attempt && now - attempt.startedAt <= GOOGLE_ATTEMPT_MS ? attempt : null;
}

/**
 * Drops a mark made before `pageOpenedAt`, for a page that opened with no answer from Google: that
 * trip was given up on (Back from Google's page). A trip this page started is left alone.
 */
export function dropGoogleAttemptBefore(pageOpenedAt: number): void {
  const attempt = readGoogleAttempt();
  if (attempt && attempt.startedAt < pageOpenedAt) dropGoogleAttempt();
}

let isLinkRefused = false;

/**
 * Remembers, for this page, that joining Google to the anonymous user failed (that Google account
 * is already another account's, most likely): the next try signs in to it, claiming the uploads.
 */
export function rememberLinkRefused(): void {
  isLinkRefused = true;
}

/** Whether joining Google to the anonymous user already failed on this page. */
export function wasLinkRefused(): boolean {
  return isLinkRefused;
}
