import { useQueryClient } from '@tanstack/react-query';

import { accountKeys } from './account-keys';

/** Tells what Para lists of the account's rides, and works out from them, that they are deleted. */
export function useSentRidesGone(): () => void {
  const queryClient = useQueryClient();
  return () => {
    for (const queryKey of [accountKeys.uploads(), accountKeys.stats(), accountKeys.uses()]) {
      void queryClient.resetQueries({ queryKey });
    }
  };
}
