import { Suspense, useLayoutEffect } from 'react';

import type { AccountGateState } from './account/use-account-gate';
import { AccountGate } from './lazy-screens';

interface AccountGateSlotProps {
  gate: AccountGateState;
  /** Told once the gate is drawn, its code fetched. A stable reference. */
  onUp: () => void;
}

/** Beside the gate in its Suspense, so it is mounted only with it. */
function GateIsUp({ onUp }: Pick<AccountGateSlotProps, 'onUp'>) {
  useLayoutEffect(onUp, [onUp]);
  return null;
}

/** Sign-in, sign-up or the profile step over the page, once its code is here. */
export function AccountGateSlot({ gate, onUp }: AccountGateSlotProps) {
  return (
    <Suspense fallback={null}>
      <AccountGate needsProfile={gate === 'needs-profile'} />
      <GateIsUp onUp={onUp} />
    </Suspense>
  );
}
