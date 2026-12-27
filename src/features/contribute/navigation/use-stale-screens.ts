import { useEffect } from 'react';

import type { HashView, RideView } from './hash-view';
import { SCREENS } from './screen-routes';
import type { AccountGateState } from '../account/use-account-gate';
import type { Phase } from '../recorder/recording-state';

interface StaleScreensInput {
  phase: Phase;
  accountGate: AccountGateState;
  history: HashView;
  ride: RideView;
  profile: HashView;
  settings: HashView;
  changePassword: HashView;
  deleteAccount: HashView;
}

/** Clears the address of a screen that cannot show now, so it does not open by itself later. */
export function useStaleScreens({
  phase,
  accountGate,
  history,
  ride,
  profile,
  settings,
  changePassword,
  deleteAccount,
}: StaleScreensInput): void {
  const isSignedIn = accountGate === 'ready';

  // A stale #history (a reload mid-recording, or before signing in) must not open History later,
  // when a save returns to Record or the account signs in. The account is unknown until it has
  // loaded; closing then would shut History on every reload.
  useEffect(() => {
    if (accountGate === 'loading') return;
    if (history.isOpen && (!isSignedIn || (phase !== 'loading' && phase !== 'ready'))) {
      history.close();
    }
  }, [accountGate, phase, isSignedIn, history]);

  // A ride's address, as #history's: a stale one must not open the ride later.
  useEffect(() => {
    if (accountGate === 'loading') return;
    if (ride.rideId !== null && (!isSignedIn || (phase !== 'loading' && phase !== 'ready'))) {
      ride.replaceWith(SCREENS.record.hash);
    }
  }, [accountGate, phase, isSignedIn, ride]);

  // Signing out, or leaving Ready, must not leave #profile or a screen inside Account settings to
  // reopen Account after the next sign-in.
  useEffect(() => {
    const isUsable = accountGate === 'ready' && (phase === 'loading' || phase === 'ready');
    if (isUsable || accountGate === 'loading') return;
    if (profile.isOpen) profile.close();
    if (settings.isOpen) settings.close();
    if (changePassword.isOpen) changePassword.close();
    if (deleteAccount.isOpen) deleteAccount.close();
  }, [phase, accountGate, profile, settings, changePassword, deleteAccount]);
}
