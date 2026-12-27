import { SCREENS } from './screen-routes';

/**
 * The hashes of the screens that can open now, space-separated (OPENABLE_SCREENS_ATTR). A move to
 * any other draws nothing to wait for (tab-motion.ts).
 */
export const openableScreensOf = (isSignedIn: boolean, hasAccount: boolean): string =>
  [
    isSignedIn && SCREENS.history.hash,
    isSignedIn && SCREENS.ride.hash,
    hasAccount && SCREENS.profile.hash,
    hasAccount && SCREENS.accountSettings.hash,
    hasAccount && SCREENS.changePassword.hash,
    hasAccount && SCREENS.deleteAccount.hash,
  ]
    .filter(Boolean)
    .join(' ');
