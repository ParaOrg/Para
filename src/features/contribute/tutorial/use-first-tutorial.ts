import { useEffect, useState } from 'react';

import { loadTutorial } from './load-tutorial';
import type { AccountAgreement } from '../consent/use-agreement';
import type { RecordingState } from '../recorder/recording-state';

interface FirstTutorialOptions {
  agreement: Pick<AccountAgreement, 'accountId' | 'state' | 'record' | 'agree'>;
  recording: Pick<RecordingState, 'phase' | 'saved'>;
  /** Ready with no screen of its own over it (page-layout.ts). */
  isReadyClear: boolean;
  /** Open already, from Record's ?. */
  isOpen: boolean;
  /** Opens the tutorial. A stable reference. */
  open: () => void;
}

/**
 * Agree, after which the tutorial opens by itself for a person's first yes, and for no other: one
 * whose account ever answered Para, or who has rides on this phone from before Para kept answers,
 * agreed before. It opens once Record is clear (the app asks its permissions first) and its code is
 * here: not fetched, or a ride begun meanwhile, there is still Record's ?. Opened from there first,
 * it does not open a second time, with a second history entry for Back to close.
 */
export function useFirstTutorial({
  agreement,
  recording,
  isReadyClear,
  isOpen,
  open,
}: FirstTutorialOptions): AccountAgreement['agree'] {
  // Whose first yes it was, until it opens.
  const [dueFor, setDueFor] = useState<string | null>(null);
  const isDue = dueFor !== null;
  const isTheirs = dueFor === agreement.accountId && agreement.state === 'agreed';
  // Set while rendering, as React allows: it is never kept for the end of a ride, or the next person.
  if (isDue && (isOpen || recording.phase !== 'ready' || !isTheirs)) {
    setDueFor(null);
  }
  useEffect(() => {
    if (!isDue || !isReadyClear) return;
    let isGone = false;
    const openNow = () => {
      if (isGone) return;
      setDueFor(null);
      open();
    };
    loadTutorial().then(openNow, (error: unknown) => {
      console.warn('The tutorial could not be fetched, so it did not open by itself.', error);
      if (!isGone) setDueFor(null);
    });
    return () => {
      isGone = true;
    };
  }, [isDue, isReadyClear, open]);
  return (choices) => {
    // Undefined is no answer from Para: nobody can say this is the first.
    const isFirstYes = agreement.record === null && recording.saved.length === 0;
    agreement.agree(choices);
    if (isFirstYes) setDueFor(agreement.accountId);
  };
}
