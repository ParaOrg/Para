import { useMutation } from '@tanstack/react-query';

import { accountKeys } from './account-keys';
import { useSentRidesGone } from './use-sent-rides-gone';
import { deleteSentRides } from '../consent/change-consent';

/** Deletes every ride `accountId` sent from Para; the phone keeps its copies. */
export function useDeleteSentRidesMutation(accountId: string) {
  return useMutation({
    mutationKey: accountKeys.withdrawal(),
    mutationFn: () => deleteSentRides(accountId),
    onSuccess: useSentRidesGone(),
    networkMode: 'always',
  });
}
