import { useQueryClient } from '@tanstack/react-query';

import { accountKeys } from './account-keys';
import { tellSavedRecordingsChanged } from '../storage/saved-recordings-channel';

/**
 * Has everything said of the account's rides on Para asked again, once they are deleted or may be:
 * the lists, what is worked out from them, and the phone's own marks.
 */
export function useSentRidesGone(): () => void {
  const queryClient = useQueryClient();
  return () => {
    // A ride sent on this visit counts as an upload to check once the list is read again.
    tellSavedRecordingsChanged();
    for (const queryKey of [
      accountKeys.uploads(),
      accountKeys.uploadsChecks(),
      accountKeys.stats(),
      accountKeys.uses(),
    ]) {
      void queryClient.resetQueries({ queryKey });
    }
  };
}
