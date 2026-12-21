/** What /studio/ shows: nothing yet, its front door, or the workshop. */
export type StudioScreen = 'loading' | 'door' | 'workshop';

/**
 * Whether a page is through the door before any session is known: only one that skips the door
 * for tests (skipSignInForTests). It then signs in from inside the workshop, from Done, and the
 * workshop must stay through that sign-in's check (studioScreenOf).
 */
export function isAdmittedAtStart(skipsDoor: boolean): boolean {
  return skipsDoor;
}

/** Whether a page is through the door now: once it is, or once an editor's session has come. */
export function isAdmittedAfter(wasAdmitted: boolean, session: object | null | undefined): boolean {
  return wasAdmitted || !!session;
}

/**
 * Which screen, from the editor's session (undefined while it is restored or checked against
 * the editor list, null when there is none) and whether this page is already through the door.
 * Once through, the workshop stays whatever the session does next: unmounting it, even for the
 * moment a sign-in is checked, would throw away the drawing's Undo history with it.
 */
export function studioScreenOf(
  session: object | null | undefined,
  isAdmitted: boolean,
): StudioScreen {
  if (isAdmitted || session) return 'workshop';
  return session === undefined ? 'loading' : 'door';
}
