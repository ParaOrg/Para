import { useMutation, useQueryClient } from '@tanstack/react-query';

import { accountKeys } from './account-keys';
import { useSentRidesGone } from './use-sent-rides-gone';
import { ConsentNotAskedError, withdrawConsent } from '../consent/change-consent';

/**
 * Withdraws `accountId`'s consent, the rides it sent deleted too if asked (`true`). Para's answer is
 * the account's record from then on; with none, Para is asked where the account and its rides stand.
 */
export function useWithdrawConsentMutation(accountId: string) {
  const queryClient = useQueryClient();
  const handleRidesGone = useSentRidesGone();
  return useMutation({
    mutationKey: accountKeys.withdrawal(),
    // Whose answer it is, kept from the tap: by the time it comes, another person may be signed in.
    onMutate: () => accountId,
    mutationFn: (shouldDeleteRides: boolean) => withdrawConsent(accountId, shouldDeleteRides),
    onSuccess: (record, shouldDeleteRides, askedFor) => {
      queryClient.setQueryData(accountKeys.consent(askedFor), record);
      if (shouldDeleteRides) handleRidesGone();
    },
    onError: (error, shouldDeleteRides, askedFor = accountId) => {
      // Asked and unanswered, they may be gone all the same.
      if (shouldDeleteRides && !(error instanceof ConsentNotAskedError)) handleRidesGone();
      // Not waited for: the screen says at once that there was no answer.
      void queryClient.invalidateQueries({ queryKey: accountKeys.consent(askedFor) });
    },
    networkMode: 'always',
  });
}
