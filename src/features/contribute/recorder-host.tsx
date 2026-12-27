import type { ReactNode } from 'react';

import {
  RideSecondsContext,
  RideStateContext,
  rideSecondsOf,
  rideStateOf,
} from './recorder/ride-status';
import { RecorderHostContext, useRecorderHostState } from './use-recorder-host';

interface RecorderHostProps {
  /** The screens. They may come and go: the ride, its uploads and the account stay. */
  children: ReactNode;
}

/**
 * Holds the recorder above the screens, so a ride goes on whichever of them shows. Mounted once and
 * kept: taking it away ends the GPS watch and lets the screen sleep, and so does hiding it in an
 * <Activity>, which stops its effects. The ride itself stays on the phone, to be resumed.
 */
export function RecorderHost({ children }: RecorderHostProps) {
  const host = useRecorderHostState();
  return (
    <RideStateContext value={rideStateOf(host.recording.phase)}>
      <RideSecondsContext value={rideSecondsOf(host.recording)}>
        <RecorderHostContext value={host}>{children}</RecorderHostContext>
      </RideSecondsContext>
    </RideStateContext>
  );
}
