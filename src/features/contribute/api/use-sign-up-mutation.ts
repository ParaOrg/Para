import { useMutation } from '@tanstack/react-query';

import { storedAccount } from './account';
import { dropGoogleAttempt } from './google-attempt';
import { keepPendingEmail } from './pending-sign-up';
import { isEmailOf, signUp } from './sign-up';
import { useSessionWriter } from './use-session-writer';

/**
 * Makes the account. Its answer is not written to the session on success: the page shows Thank
 * you first, and writes it on Continue (useSessionWriter), which lets the page through.
 */
export function useSignUpMutation() {
  const write = useSessionWriter();
  return useMutation({
    // The sign-up emails a link: no mark of an earlier trip to Google may take its code for
    // Google's (dropGoogleAttempt). Here, not in signUp: sign-up.ts is also the Account tab's, and
    // the mark's code in that chunk too would put the page's opening over its budget (check-build).
    onMutate: () => dropGoogleAttempt(),
    mutationFn: signUp,
    // An email to confirm: kept, so the code is asked for again if the page closes meanwhile.
    onSuccess: (result, input) => {
      if (result.kind === 'confirm-email') keepPendingEmail(input.email);
    },
    // The account may exist even though the request failed (only the profile did): then the
    // page moves on to finishing it, with the email already set. Another account, signed in from
    // another tab, is shown as it is: this form's name and number are not for it.
    onError: (_error, input) => {
      const stored = storedAccount();
      if (!stored) return;
      write(isEmailOf(stored, input.email) ? { ...stored, hasProfile: false } : stored);
    },
    // Without this, TanStack pauses a mutation while the browser is offline, and the
    // button stays on "Creating account…".
    networkMode: 'always',
  });
}
