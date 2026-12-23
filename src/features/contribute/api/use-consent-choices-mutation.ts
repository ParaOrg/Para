import { useMutation, useQueryClient } from '@tanstack/react-query';

import { accountKeys } from './account-keys';
import type { ConsentChoices } from '../consent/agreement';
import { changeChoices } from '../consent/change-consent';

type Change = Partial<ConsentChoices>;

/** Told of a change that got no answer. */
interface LossWatch {
  /** With when Para had last answered, 0 for never. Para is asked again right after. */
  onLost: (change: Change, lastAnsweredAt: number) => void;
  /** That asking is over, answered or not. At once with no signal, when it waits for one. */
  onAskedAgain: (change: Change) => void;
}

/**
 * Saves the free choices of `accountId` it is given, and no other. Para's answer is the account's
 * record from then on. With none, nobody can say whether it was taken: Para is asked where the
 * account stands, and `watch` is told.
 */
export function useConsentChoicesMutation(accountId: string, watch?: LossWatch) {
  const queryClient = useQueryClient();
  return useMutation({
    // Whose answer it is, kept from the tap: by the time it comes, another person may be signed in.
    onMutate: () => accountId,
    mutationFn: (change: Change) => changeChoices(accountId, change),
    onSuccess: (record, _change, askedFor) =>
      queryClient.setQueryData(accountKeys.consent(askedFor), record),
    onError: (_error, change, askedFor = accountId) => {
      const queryKey = accountKeys.consent(askedFor);
      watch?.onLost(change, queryClient.getQueryState(queryKey)?.dataUpdatedAt ?? 0);
      // Not waited for: the screen says at once that there was no answer.
      void queryClient.invalidateQueries({ queryKey }).then(() => watch?.onAskedAgain(change));
    },
    networkMode: 'always',
  });
}
