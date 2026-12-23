import { useMutation, useQueryClient } from '@tanstack/react-query';

import { accountKeys } from './account-keys';
import type { ConsentChoices } from '../consent/agreement';
import { changeChoices } from '../consent/change-consent';

type Change = Partial<ConsentChoices>;

/**
 * Saves the free choices of `accountId` it is given, and no other. Para's answer is the account's
 * record from then on. With none, nobody can say whether it was taken: Para is asked where the
 * account stands, and `onLost` is told, with when Para had last answered (0 for never).
 */
export function useConsentChoicesMutation(
  accountId: string,
  onLost?: (change: Change, lastAnsweredAt: number) => void,
) {
  const queryClient = useQueryClient();
  return useMutation({
    // Whose answer it is, kept from the tap: by the time it comes, another person may be signed in.
    onMutate: () => accountId,
    mutationFn: (change: Change) => changeChoices(accountId, change),
    onSuccess: (record, _change, askedFor) =>
      queryClient.setQueryData(accountKeys.consent(askedFor), record),
    onError: (_error, change, askedFor = accountId) => {
      const queryKey = accountKeys.consent(askedFor);
      onLost?.(change, queryClient.getQueryState(queryKey)?.dataUpdatedAt ?? 0);
      // Not waited for: the screen says at once that there was no answer.
      void queryClient.invalidateQueries({ queryKey });
    },
    networkMode: 'always',
  });
}
