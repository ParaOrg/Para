import { createContext, useContext } from 'react';

import type { Phase, RecordingState } from './recording-state';

/**
 * What the ride is doing, for what shows it outside Record: the tab bar's time, the map's sign. A
 * ride on the Save form or found unfinished is idle here, as the app's ride notification has it
 * (notice-phase.ts); `hasOpenRecording` tells of those too.
 */
export type RideState = 'idle' | 'recording' | 'paused';

export const rideStateOf = (phase: Phase): RideState =>
  phase === 'recording' || phase === 'paused' ? phase : 'idle';

export const rideSecondsOf = ({
  phase,
  figures,
}: Pick<RecordingState, 'phase' | 'figures'>): number =>
  rideStateOf(phase) === 'idle' ? 0 : Math.floor(figures?.elapsedSeconds ?? 0);

/**
 * Two contexts of one plain value each, apart from the recorder's own, which changes at every fix:
 * React redraws a reader only when its value changes, so one that asks for the state alone is not
 * redrawn each second. Outside RecorderHost there is no ride.
 */
export const RideStateContext = createContext<RideState>('idle');
export const RideSecondsContext = createContext(0);

/** What the ride is doing. Its reader is redrawn only as that changes. */
export const useRideState = (): RideState => useContext(RideStateContext);

/**
 * Whole seconds recorded so far, pauses left out, as the recording card counts them; 0 when idle.
 * Its reader is redrawn each second of a ride: read it in the smallest part that shows the time.
 */
export const useRideSeconds = (): number => useContext(RideSecondsContext);
