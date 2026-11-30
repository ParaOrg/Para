/** What /studio/ shows: nothing yet, its front door, or the workshop. */
export type StudioScreen = 'loading' | 'door' | 'workshop';

/**
 * Which screen, from the editor's session (undefined while it is restored or checked against
 * the editor list, null when there is none) and whether this page is already through the door.
 * Once through, the workshop stays whatever the session does next: unmounting it, even for the
 * moment a sign-in from Done is checked, would throw away the drawing's Undo history with it.
 * A page that skips the door for tests (skipSignInForTests) is through it from the start.
 */
export function studioScreenOf(
  session: object | null | undefined,
  isAdmitted: boolean,
): StudioScreen {
  if (isAdmitted || session) return 'workshop';
  return session === undefined ? 'loading' : 'door';
}
