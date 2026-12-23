import { SCREENS } from './screen-routes';

/**
 * The hashes of the toolbar's screens that can open now, space-separated (OPENABLE_SCREENS_ATTR).
 * A move to any other screen draws nothing to wait for (tab-motion.ts).
 */
export function openableScreens(isSignedIn: boolean, hasAccount: boolean): string {
  return [
    isSignedIn && SCREENS.history.hash,
    isSignedIn && SCREENS.ride.hash,
    hasAccount && SCREENS.profile.hash,
    hasAccount && SCREENS.accountSettings.hash,
    hasAccount && SCREENS.agreement.hash,
    hasAccount && SCREENS.changePassword.hash,
    hasAccount && SCREENS.deleteAccount.hash,
  ]
    .filter(Boolean)
    .join(' ');
}
