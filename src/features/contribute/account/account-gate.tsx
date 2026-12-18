import { useState } from 'react';

import { useBackLayer } from '@/shared/hooks/use-back-layer';

import { messageOf } from './account-message';
import { ConfirmEmailStep } from './confirm-email-step';
import { ContinueWithGoogle } from './continue-with-google';
import { CreateAccountScreen } from './create-account-screen';
import { PasswordResetFlow } from './password-reset-flow';
import { ProfileStepScreen } from './profile-step-screen';
import { SignInScreen } from './sign-in-screen';
import { ThankYouScreen } from './thank-you-screen';
import { useCaptcha } from './use-captcha';
import { useGoogleSignIn } from './use-google-sign-in';
import type { Account } from '../api/account';
import type { PendingSignUp } from '../api/confirm-sign-up';
import { readPendingEmail } from '../api/pending-sign-up';
import { useSaveProfileMutation } from '../api/use-save-profile-mutation';
import { useSessionWriter } from '../api/use-session-writer';
import { useSignInMutation } from '../api/use-sign-in-mutation';
import { useSignUpMutation } from '../api/use-sign-up-mutation';

type Mode = 'sign-in' | 'create-account' | 'forgot-password';

interface AccountGateProps {
  /** The phone is signed in to an account whose name and number are not stored yet. */
  needsProfile: boolean;
}

/**
 * What a phone with no account sees: Sign in, with Create an account and Forgot password beside
 * it. An account whose name and number did not save sees only those two fields. A sign-up ends on
 * Thank you, held until Continue; where the project asks for the email to be confirmed, after its
 * code (ConfirmEmailStep). Continue with Google, where offered, leaves the page; a new Google
 * account comes back without a name and number, and so to the profile step.
 */
export function AccountGate({ needsProfile }: AccountGateProps) {
  const [mode, setMode] = useState<Mode>('sign-in');
  // The account a sign-up just made: the page learns of it only on Thank you's Continue, so the
  // gate stays until then.
  const [madeAccount, setMadeAccount] = useState<Account | null>(null);
  // A sign-up whose email waits to be confirmed: its form, in memory only, to finish it with; the
  // email alone when the page opens again before it was (pending-sign-up.ts).
  const [pendingSignUp, setPendingSignUp] = useState<PendingSignUp | null>(() => {
    const email = readPendingEmail();
    return email === null ? null : { email };
  });
  const captcha = useCaptcha();
  const signIn = useSignInMutation();
  const signUp = useSignUpMutation();
  const saveProfile = useSaveProfileMutation();
  const writeSession = useSessionWriter();
  const google = useGoogleSignIn();

  const switchTo = (next: Mode) => {
    signIn.reset();
    signUp.reset();
    google.clear();
    setMode(next);
  };
  const googleButton = google.isOffered && (
    <ContinueWithGoogle
      isOpening={google.isOpening}
      isDisabled={signIn.isPending || signUp.isPending}
      onClick={google.start}
    />
  );
  // The phone's Back from Create an account or Forgot password returns to Sign in, as their back
  // arrows do; on Sign in it leaves the app.
  useBackLayer(mode !== 'sign-in' && !madeAccount && !needsProfile, () => switchTo('sign-in'));

  // Thank you holds until Continue; an account whose name and number are still to come (a sign-up
  // finished after the page closed and opened again) goes on to them then.
  if (madeAccount && !needsProfile) {
    return <ThankYouScreen onContinue={() => writeSession(madeAccount)} />;
  }

  if (needsProfile) {
    return (
      <ProfileStepScreen
        isBusy={saveProfile.isPending}
        error={messageOf(saveProfile.error ?? signUp.error)}
        onSubmit={(fields) => saveProfile.mutate(fields)}
      />
    );
  }

  if (pendingSignUp) {
    return (
      <ConfirmEmailStep
        pending={pendingSignUp}
        captcha={captcha}
        onMade={setMadeAccount}
        onBack={() => setPendingSignUp(null)}
      />
    );
  }

  return (
    <>
      {mode === 'sign-in' && (
        <SignInScreen
          isBusy={signIn.isPending}
          error={messageOf(signIn.error ?? google.error)}
          captcha={captcha}
          googleButton={googleButton}
          onSubmit={(fields) => {
            google.clear();
            signIn.mutate({ ...fields, captchaToken: captcha.takeToken() });
          }}
          onCreateAccount={() => switchTo('create-account')}
          onForgotPassword={() => switchTo('forgot-password')}
        />
      )}
      {mode === 'create-account' && (
        <CreateAccountScreen
          isBusy={signUp.isPending}
          error={messageOf(signUp.error ?? google.error)}
          captcha={captcha}
          googleButton={googleButton}
          onSubmit={(fields) => {
            google.clear();
            signUp.mutate(
              { ...fields, captchaToken: captcha.takeToken() },
              {
                onSuccess: (result) =>
                  result.kind === 'made'
                    ? setMadeAccount(result.account)
                    : setPendingSignUp(fields),
              },
            );
          }}
          onBack={() => switchTo('sign-in')}
        />
      )}
      {mode === 'forgot-password' && (
        <PasswordResetFlow captcha={captcha} onBack={() => switchTo('sign-in')} />
      )}
    </>
  );
}
