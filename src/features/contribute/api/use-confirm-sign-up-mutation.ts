import { useMutation } from '@tanstack/react-query';

import { storedAccount } from './account';
import { confirmSignUp } from './confirm-sign-up';
import { keepPendingEmail } from './pending-sign-up';
import { accountAfterFailedSignUp } from './sign-up';
import { useSessionWriter } from './use-session-writer';

/**
 * Finishes a sign-up by its emailed code, or its link. As with the sign-up, its answer is written
 * to the session only on Thank you's Continue; an account made whose profile then failed is
 * written now, so the page moves on to finishing it (useSignUpMutation).
 */
export function useConfirmSignUpMutation() {
  const write = useSessionWriter();
  return useMutation({
    mutationFn: confirmSignUp,
    onSuccess: () => keepPendingEmail(null),
    onError: (_error, { pending }) => {
      const account = accountAfterFailedSignUp(storedAccount(), pending.email);
      if (account) write(account);
    },
    networkMode: 'always',
  });
}
