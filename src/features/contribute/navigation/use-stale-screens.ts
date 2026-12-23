import { useEffect } from 'react';

import type { HashView, RideView } from './hash-view';
import { SCREENS } from './screen-routes';
import type { AccountGateState } from '../account/use-account-gate';
import type { Phase } from '../recorder/recording-state';

interface StaleScreensOptions {
  accountGate: AccountGateState;
  phase: Phase;
  history: HashView;
  ride: RideView;
  /** Account and the screens inside it. */
  account: readonly HashView[];
}

/**
 * Closes a screen the address still names once it cannot show: a reload during a recording, before
 * signing in, or after signing out. Left there, it would open by itself later, when a save returns
 * to Record or an account signs in. The account is unknown until it has loaded; closing then would
 * shut the screen on every reload.
 */
export function useStaleScreens({
  accountGate,
  phase,
  history,
  ride,
  account,
}: StaleScreensOptions): void {
  const canShow = accountGate === 'ready' && (phase === 'loading' || phase === 'ready');
  const isStale = accountGate !== 'loading' && !canShow;
  useEffect(() => {
    if (!isStale) return;
    if (history.isOpen) history.close();
    if (ride.rideId !== null) ride.replaceWith(SCREENS.record.hash);
    for (const screen of account) if (screen.isOpen) screen.close();
  }, [isStale, history, ride, account]);
}
