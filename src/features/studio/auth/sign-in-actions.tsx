import { Button } from '@/design-system/primitives/button';
import { ButtonLink } from '@/design-system/primitives/button-link';

import { AuthSubmit } from './auth-submit';
import type { SignInMode } from './use-sign-in';

interface SignInActionsProps {
  mode: SignInMode;
  isBusy: boolean;
  /** Whether the bot check has passed, for a build that has one. */
  isReady: boolean;
  onModeChange: (mode: SignInMode) => void;
  /** Cancel; without it the way out is a link to the public map. */
  onDismiss?: () => void;
}

/** The sign-in card's buttons: send, leave, and over to Forgot password or back. */
export function SignInActions({
  mode,
  isBusy,
  isReady,
  onModeChange,
  onDismiss,
}: SignInActionsProps) {
  const isForgot = mode === 'forgot';
  return (
    <>
      <AuthSubmit
        isBusy={isBusy}
        isReady={isReady}
        label={isForgot ? 'Send reset link' : 'Sign in'}
        busyLabel={isForgot ? 'Sending…' : 'Signing in…'}
      />
      {onDismiss ? (
        <Button variant="secondary" label="Cancel" onClick={onDismiss} />
      ) : (
        <ButtonLink variant="secondary" label="Public map" href="/" />
      )}
      <Button
        variant="plain"
        label={isForgot ? 'Back to sign in' : 'Forgot password'}
        onClick={() => onModeChange(isForgot ? 'signin' : 'forgot')}
      />
    </>
  );
}
