import type { Session } from '@supabase/supabase-js';
import { useState } from 'react';

/**
 * The account dialog an editor opened: sign-in (signed out), or the password
 * change or Settings (signed in). One at a time: any of them makes the map
 * behind it inert, so the others' buttons can't be reached while it is up.
 */
type OpenedAccountDialog = 'sign-in' | 'change-password' | 'settings';

/**
 * The studio's account dialogs, as the workshop opens them: sign-in (asked
 * for at Done, or from the account button), the password change, Settings, and
 * the reset a valid reset link or an invite starts.
 */
export function useAuthFlow(session: Session | null, recovery: { recovering: boolean }) {
  const [opened, setOpened] = useState<OpenedAccountDialog | null>(null);
  const isSignedIn = !!session;
  // Whether someone has been signed in on this page: a sign-in it asks for now says so.
  const [wasSignedIn, setWasSignedIn] = useState(isSignedIn);
  if (isSignedIn && !wasSignedIn) setWasSignedIn(true);

  // Signed in from the dialog Done opened: the dialog hides itself on the
  // session, so it is closed here, during render — left open, it would keep
  // the drawing keys (Ctrl+Z, Enter, F) off for the rest of the visit.
  if (isSignedIn && opened === 'sign-in') setOpened(null);
  // Settings are an account's, and leave with it.
  if (!isSignedIn && opened === 'settings') setOpened(null);

  // Back from a valid reset link or an invite: the link gave us a session,
  // now set the password. It comes from outside the page (a link opened in
  // another tab too), so it can arrive over a save or an opened dialog.
  const isResetting = recovery.recovering && isSignedIn;

  return {
    isSignedIn,
    wasSignedIn,
    isSigningIn: opened === 'sign-in',
    isChangingPassword: opened === 'change-password',
    isSettingsOpen: opened === 'settings',
    isResetting,
    /** Any account dialog is up, so nothing behind it may be reached. */
    isAccountDialogOpen: opened !== null || isResetting,
    openSignIn: () => setOpened('sign-in'),
    openPasswordChange: () => setOpened('change-password'),
    openSettings: () => setOpened('settings'),
    closeAccountDialog: () => setOpened(null),
  };
}
