import { useMutation } from '@tanstack/react-query';

import { resendSignUpCode } from './confirm-sign-up';

/** Sends a sign-up's email again. */
export function useResendSignUpCodeMutation() {
  return useMutation({ mutationFn: resendSignUpCode, networkMode: 'always' });
}
