import * as z from 'zod/mini';

/*
 * The email a sign-up waits to have confirmed, kept on the phone so that a page closed meanwhile
 * (Android often closes the app while the person reads the email) asks for the code again when it
 * opens. The email alone: the password and the rest of the form are never stored.
 */

const PENDING_KEY = 'para.pending-sign-up';

const pendingSchema = z.object({ email: z.string() });

/** The email a sign-up on this phone waits to have confirmed, or null. */
export function readPendingEmail(): string | null {
  try {
    const raw = window.localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = pendingSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data.email : null;
  } catch {
    // Unreadable or refused storage: no sign-up waiting, as on a phone that never kept one.
    return null;
  }
}

/** Keeps the email a sign-up now waits on; null forgets it (finished, or given up). */
export function keepPendingEmail(email: string | null): void {
  try {
    if (email === null) window.localStorage.removeItem(PENDING_KEY);
    else window.localStorage.setItem(PENDING_KEY, JSON.stringify({ email }));
  } catch (error) {
    // Refused storage (a private window): the code is asked for while the page stays open.
    console.warn('The phone could not keep the sign-up waiting on its email.', error);
  }
}
