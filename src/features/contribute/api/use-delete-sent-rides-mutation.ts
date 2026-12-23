import { useMutation } from '@tanstack/react-query';

import { accountKeys } from './account-keys';
import { useSentRidesGone } from './use-sent-rides-gone';
import { ConsentNotAskedError, deleteSentRides } from '../consent/change-consent';

/** Deletes every ride `accountId` sent from Para; the phone keeps its copies. */
export function useDeleteSentRidesMutation(accountId: string) {
  const handleRidesGone = useSentRidesGone();
  return useMutation({
    mutationKey: accountKeys.withdrawal(),
    mutationFn: () => deleteSentRides(accountId),
    onSuccess: handleRidesGone,
    onError: (error) => {
      // Asked and unanswered, they may be gone all the same.
      if (!(error instanceof ConsentNotAskedError)) handleRidesGone();
    },
    networkMode: 'always',
  });
}
