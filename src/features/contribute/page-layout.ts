import type { AccountGateState } from './account/use-account-gate';
import type { ConsentView } from './consent/use-consent-view';
import { openableScreens } from './navigation/openable-screens';
import type { Phase } from './recorder/recording-state';
import type { ScreenTab } from './toolbar/toolbar-tabs';
import type { TutorialDemo } from './tutorial/tutorial-steps';

/*
 * What the contributor page shows, worked out from its state during render: which screen is over
 * the map, what covers it, what is out of reach under them, and which tab is marked. No React and
 * no DOM, so a unit check can walk its cases (tests/unit/page-layout-test.mjs).
 */

export interface PageScreensState {
  phase: Phase;
  accountGate: AccountGateState;
  /** Whether this build has accounts: Account is a tab, and its screens can open. */
  hasAccount: boolean;
  /** What stands in Start's place until the account agrees to be recorded, or null once it has. */
  consent: ConsentView | null;
  /** The Android app's permissions screen, once per phone, not yet done. */
  isPermissionsPending: boolean;
  /** Each screen a hash opens (useScreenView). */
  isHistoryOpen: boolean;
  /** A ride's screen, inside History (useRideView). */
  isRideDetailOpen: boolean;
  isProfileOpen: boolean;
  isAccountSettingsOpen: boolean;
  isChangePasswordOpen: boolean;
  isDeleteAccountOpen: boolean;
}

export interface PageScreens {
  /** Account settings or a screen inside it, which Account shows in its place, with no toolbar. */
  isInsideAccount: boolean;
  /** Sign-in, sign-up or the profile step. */
  isAccountGateShown: boolean;
  isPermissionsShown: boolean;
  /** The consent step, on Record in Start's place. */
  consentShown: ConsentView | null;
  /** The locator, which can ask where the phone is: not before consent, but for a ride left open. */
  hasLocator: boolean;
  isHistoryShown: boolean;
  /** A ride's screen: over the map, which stays live under it, with no toolbar. */
  isRideDetailShown: boolean;
  /** Account, or a screen inside it. */
  isProfileShown: boolean;
  /** Ready with no screen of its own over it: Start, or the tutorial over Start. */
  isReadyClear: boolean;
  /** The recording screen, running or paused. */
  isRecordingShown: boolean;
  /** The recording screen, or the card of one left open: each has the credits' ⓘ. */
  isRideScreenShown: boolean;
  isFormShown: boolean;
  openableScreens: string;
}

/** The screens over the map: the one the phase and the URL's hash call for, if it may show. */
export function pageScreens(state: PageScreensState): PageScreens {
  const { phase, accountGate, hasAccount } = state;
  const isSignedIn = accountGate === 'ready';
  const isInsideAccount =
    state.isAccountSettingsOpen || state.isChangePasswordOpen || state.isDeleteAccountOpen;
  const isReady = isSignedIn && phase === 'ready';
  const isAgreed = state.consent === null;
  // Once per phone, after consent: the screen itself closes at once if every permission is granted.
  const isPermissionsShown = state.isPermissionsPending && isReady && isAgreed;
  const isHistoryShown = isReady && state.isHistoryOpen && !isPermissionsShown;
  const isRideDetailShown = isReady && state.isRideDetailOpen && !isPermissionsShown;
  const isProfileShown =
    isReady && hasAccount && (state.isProfileOpen || isInsideAccount) && !isPermissionsShown;
  const isRecordClear =
    isReady && !isHistoryShown && !isRideDetailShown && !isProfileShown && !isPermissionsShown;
  const isRecordingShown = phase === 'recording' || phase === 'paused';
  return {
    isInsideAccount,
    isAccountGateShown: accountGate === 'needs-account' || accountGate === 'needs-profile',
    isPermissionsShown,
    consentShown: isRecordClear ? state.consent : null,
    hasLocator: isAgreed || !isSignedIn || (phase !== 'loading' && phase !== 'ready'),
    isHistoryShown,
    isRideDetailShown,
    isProfileShown,
    isReadyClear: isRecordClear && isAgreed,
    isRecordingShown,
    isRideScreenShown: isSignedIn && (isRecordingShown || phase === 'unfinished'),
    isFormShown: phase === 'form',
    openableScreens: openableScreens(isSignedIn, hasAccount),
  };
}

/** What is drawn over the screens: the tutorial, the map's credits and ✕'s question. */
export interface PageOverlays {
  /** The recording's time and distance are here: the recording screens wait for them. */
  hasFigures: boolean;
  isTutorialOpen: boolean;
  /** The tutorial's demo recording, drawn in Start's place under its later steps. */
  tutorialDemo: TutorialDemo;
  isCreditsOpen: boolean;
  /** Closed and sliding down: still drawn, the page under it live again. */
  isCreditsLeaving: boolean;
  isStopShown: boolean;
}

export interface PageLayout extends PageScreens {
  isStartShown: boolean;
  /** The recording screen's ⓘ is there once the screen is, with the figures it waits for. */
  hasCreditsButton: boolean;
  isCreditsShown: boolean;
  isCreditsDrawn: boolean;
  /** Every screen drawn over the whole map, and the questions that must be answered first. */
  isMapCovered: boolean;
  /** Start and the toolbar: inert under the credits and the tutorial, as the map is. */
  isStartOutOfReach: boolean;
  /** The recording screen: inert under the credits and ✕'s question. */
  isRecordingOutOfReach: boolean;
  /** The tab the page's one toolbar marks, or null when it is not drawn. */
  toolbarTab: ScreenTab | null;
}

/** The whole page's layout: its screens, with what is drawn over them. */
export function pageLayout(screens: PageScreens, overlays: PageOverlays): PageLayout {
  const isStartShown = screens.isReadyClear && overlays.tutorialDemo === null;
  const hasCreditsButton = isStartShown || (screens.isRideScreenShown && overlays.hasFigures);
  const isCreditsShown = hasCreditsButton && overlays.isCreditsOpen;
  const isConsentTextShown = screens.consentShown === 'text';
  let toolbarTab: ScreenTab | null = null;
  if (screens.isHistoryShown) toolbarTab = 'history';
  else if (screens.isProfileShown && !screens.isInsideAccount) toolbarTab = 'account';
  else if (isStartShown || (screens.consentShown && !isConsentTextShown)) toolbarTab = 'record';
  return {
    ...screens,
    isStartShown,
    hasCreditsButton,
    isCreditsShown,
    isCreditsDrawn: hasCreditsButton && (overlays.isCreditsOpen || overlays.isCreditsLeaving),
    // Unfinished is not one: its card leaves the map and its buttons in sight, and in use.
    isMapCovered:
      screens.isAccountGateShown ||
      screens.isHistoryShown ||
      screens.isProfileShown ||
      screens.isPermissionsShown ||
      isConsentTextShown ||
      isCreditsShown ||
      overlays.isTutorialOpen ||
      overlays.isStopShown ||
      screens.isFormShown,
    isStartOutOfReach: isCreditsShown || overlays.isTutorialOpen,
    isRecordingOutOfReach: isCreditsShown || overlays.isStopShown,
    toolbarTab,
  };
}
