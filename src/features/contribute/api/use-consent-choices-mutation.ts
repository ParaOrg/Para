import { useMutation, useQueryClient } from '@tanstack/react-query';

import { accountKeys } from './account-keys';
import type { ConsentChoices } from '../consent/agreement';
import { changeChoices } from '../consent/change-consent';

/**
 * Saves the free choices of `accountId` it is given, and no other. Para's answer is the account's
 * record from then on.
 */
export function useConsentChoicesMutation(accountId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    // Whose answer it is, kept from the tap: by the time it comes, another person may be signed in.
    onMutate: () => accountId,
    mutationFn: (change: Partial<ConsentChoices>) => changeChoices(accountId, change),
    onSuccess: (record, _change, askedFor) =>
      queryClient.setQueryData(accountKeys.consent(askedFor), record),
    onError: (_error, _change, askedFor = accountId) =>
      queryClient.invalidateQueries({ queryKey: accountKeys.consent(askedFor) }),
    networkMode: 'always',
  });
}
