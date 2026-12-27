import { useSyncExternalStore } from 'react';

import { googleProblem, subscribeGoogleProblem } from './google-return';

/**
 * Why the Google sign-in this page came back from did not finish, or null. It may be known only
 * after the Sign in page is up: the return finishes with the first call for the client.
 */
export function useGoogleProblem() {
  return useSyncExternalStore(subscribeGoogleProblem, googleProblem);
}
