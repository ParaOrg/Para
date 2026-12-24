import { useEffect, type RefObject } from 'react';

import { withinRideLimit } from './ride-limit';
import type { Recording } from '../storage/recording-schema';

/**
 * Logs the page hidden as a gap while recording: the phone may stop locating
 * while another app is in front. `keep` writes the recording with the gap.
 */
export function useHiddenGaps(
  isRecording: boolean,
  currentRef: RefObject<Recording | null>,
  keep: (recording: Recording) => void,
): void {
  useEffect(() => {
    if (!isRecording) return;
    let hiddenAt: number | null = null;
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        return;
      }
      const from = hiddenAt;
      const recording = currentRef.current;
      hiddenAt = null;
      if (from === null || !recording) return;
      const gaps = [...recording.gaps, { from, to: Date.now(), reasons: ['hidden' as const] }];
      // A page that slept past the ride's limit logs the gap up to it, where the ride ends.
      keep(withinRideLimit({ ...recording, gaps }));
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [isRecording, currentRef, keep]);
}
