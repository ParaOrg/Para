import { useMutation, useQueryClient } from '@tanstack/react-query';

import { accountKeys } from './account-keys';
import { accountShown } from './account-shown';
import { deleteAccount } from './delete-account';
import { useSessionWriter } from './use-session-writer';

/**
 * Deletes the account the page shows, in Para and on this phone; nothing of it stays to show: the
 * session writer drops everything kept for it as the session goes. Delete account calls it, after
 * its question.
 */
export function useDeleteAccountMutation() {
  const write = useSessionWriter();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: accountKeys.deleteAccount(),
    mutationFn: () => deleteAccount(accountShown(queryClient)?.id ?? null),
    onSuccess: () => write(null),
    networkMode: 'always',
  });
}
