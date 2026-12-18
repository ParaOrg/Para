import { useEffect } from 'react';

import { isGoogleSignInOn } from '@/shared/config/env';

import { clearGoogleProblem } from '../api/google-return';
import { useGoogleProblem } from '../api/use-google-problem';
import { useGoogleSignInMutation } from '../api/use-google-sign-in-mutation';
import { isNativeApp } from '../native-bridge/native-app';

interface GoogleSignIn {
  /**
   * Whether the page offers it: a build with the flag, on the web. The Android app cannot take
   * Google's answer back, which goes to the site's address (.scratch/google-sign-in).
   */
  isOffered: boolean;
  /** On the way to Google: the request has gone, or the page is leaving. */
  isOpening: boolean;
  /** Why the last try failed, on the way there or back; null when it did not. */
  error: Error | null;
  start: () => void;
  /** Forgets the last try's error: a new try of another kind, or another page. */
  clear: () => void;
}

/** Continue with Google, for the pages a phone with no account sees. */
export function useGoogleSignIn(): GoogleSignIn {
  const google = useGoogleSignInMutation();
  const returnProblem = useGoogleProblem();
  const { reset } = google;
  // Back from Google's page can bring this page back as it was left, its button still "Opening".
  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) reset();
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, [reset]);
  const clear = () => {
    google.reset();
    clearGoogleProblem();
  };
  return {
    isOffered: isGoogleSignInOn && !isNativeApp(),
    isOpening: google.isPending || google.isSuccess,
    error: google.error ?? returnProblem,
    start: () => {
      clear();
      google.mutate();
    },
    clear,
  };
}
