import { notifyManager, useMutation, useQueryClient } from '@tanstack/react-query';

import { accountKeys } from './account-keys';
import type { ConsentChoices } from '../consent/agreement';
import { changeChoices } from '../consent/change-consent';

type Change = Partial<ConsentChoices>;

/**
 * Saves the free choices of `accountId` it is given, and no other. Para's answer is the account's
 * record from then on; with none, Para is asked where the account stands, and `onAskedAgain` is
 * told once that is known, or could not be.
 */
export function useConsentChoicesMutation(
  accountId: string,
  onAskedAgain?: (change: Change) => void,
) {
  const queryClient = useQueryClient();
  return useMutation({
    // Whose answer it is, kept from the tap: by the time it comes, another person may be signed in.
    onMutate: () => accountId,
    mutationFn: (change: Change) => changeChoices(accountId, change),
    onSuccess: (record, _change, askedFor) =>
      queryClient.setQueryData(accountKeys.consent(askedFor), record),
    onError: (_error, change, askedFor = accountId) => {
      // Not waited for: the screen says at once that there was no answer.
      void queryClient
        .invalidateQueries({ queryKey: accountKeys.consent(askedFor) })
        // After the answer itself, which the screen hears of on the same schedule.
        .then(() => notifyManager.schedule(() => onAskedAgain?.(change)));
    },
    networkMode: 'always',
  });
}
