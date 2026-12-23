import { useMutation, useQueryClient } from '@tanstack/react-query';

import { accountKeys } from './account-keys';
import type { ConsentChoices } from '../consent/agreement';
import { changeChoices } from '../consent/change-consent';

/** Saves `accountId`'s two free choices. Para's answer is the account's record from then on. */
export function useConsentChoicesMutation(accountId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (choices: ConsentChoices) => changeChoices(accountId, choices),
    onSuccess: (record) => queryClient.setQueryData(accountKeys.consent(accountId), record),
    onError: () => queryClient.invalidateQueries({ queryKey: accountKeys.consent(accountId) }),
    networkMode: 'always',
  });
}
