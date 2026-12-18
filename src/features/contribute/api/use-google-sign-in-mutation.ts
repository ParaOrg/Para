import { useMutation } from '@tanstack/react-query';

import { startGoogleSignIn } from './google-sign-in';

/** Leaves for Google's sign-in. Its success is the page leaving, so it answers nothing to store. */
export function useGoogleSignInMutation() {
  return useMutation({ mutationFn: startGoogleSignIn, networkMode: 'always' });
}
