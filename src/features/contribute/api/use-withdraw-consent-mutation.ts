import { useMutation, useQueryClient } from '@tanstack/react-query';

import { accountKeys } from './account-keys';
import { useSentRidesGone } from './use-sent-rides-gone';
import { withdrawConsent } from '../consent/change-consent';

/**
 * Withdraws `accountId`'s consent, the rides it sent deleted too if asked (`true`). Para's answer is
 * the account's record from then on; with none, Para is asked where the account stands.
 */
export function useWithdrawConsentMutation(accountId: string) {
  const queryClient = useQueryClient();
  const handleRidesGone = useSentRidesGone();
  return useMutation({
    mutationKey: accountKeys.withdrawal(),
    mutationFn: (shouldDeleteRides: boolean) => withdrawConsent(accountId, shouldDeleteRides),
    onSuccess: (record, shouldDeleteRides) => {
      queryClient.setQueryData(accountKeys.consent(accountId), record);
      if (shouldDeleteRides) handleRidesGone();
    },
    onError: () => queryClient.invalidateQueries({ queryKey: accountKeys.consent(accountId) }),
    networkMode: 'always',
  });
}
