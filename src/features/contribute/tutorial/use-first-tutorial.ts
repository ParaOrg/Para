import { useEffect, useState } from 'react';

import { loadTutorial } from './load-tutorial';
import type { AccountAgreement } from '../consent/use-agreement';
import type { RecordingState } from '../recorder/recording-state';

interface FirstTutorialOptions {
  agreement: Pick<AccountAgreement, 'state' | 'record' | 'agree'>;
  recording: Pick<RecordingState, 'phase' | 'saved'>;
  /** Ready with no screen of its own over it (page-layout.ts). */
  isReadyClear: boolean;
  /** Opens the tutorial. A stable reference. */
  open: () => void;
}

/**
 * Agree, after which the tutorial opens by itself for a person's first yes, and for no other: one
 * whose account ever answered Para, or who has rides on this phone from before Para kept answers,
 * agreed before. It opens once Record is clear (the app asks its permissions first) and its code is
 * here: not fetched, or a ride begun meanwhile, there is still Record's ?.
 */
export function useFirstTutorial({
  agreement,
  recording,
  isReadyClear,
  open,
}: FirstTutorialOptions): AccountAgreement['agree'] {
  const [isDue, setIsDue] = useState(false);
  // Set while rendering, as React allows: it is never kept for the end of a ride, or the next person.
  if (isDue && (recording.phase !== 'ready' || agreement.state !== 'agreed')) setIsDue(false);
  useEffect(() => {
    if (!isDue || !isReadyClear) return;
    let isGone = false;
    const openNow = () => {
      if (isGone) return;
      setIsDue(false);
      open();
    };
    loadTutorial().then(openNow, (error: unknown) => {
      console.warn('The tutorial could not be fetched, so it did not open by itself.', error);
      if (!isGone) setIsDue(false);
    });
    return () => {
      isGone = true;
    };
  }, [isDue, isReadyClear, open]);
  return (choices) => {
    // Undefined is no answer from Para: nobody can say this is the first.
    const isFirstYes = agreement.record === null && recording.saved.length === 0;
    agreement.agree(choices);
    if (isFirstYes) setIsDue(true);
  };
}
