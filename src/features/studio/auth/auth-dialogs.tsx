import { ChangePassword } from './change-password';
import { ResetPassword } from './reset-password';
import { SignIn } from './sign-in';

interface AuthDialogsProps {
  isSigningIn: boolean;
  /** Someone was signed in on this page before: the sign-in says it asks again. */
  wasSignedIn?: boolean;
  /** A line is being drawn behind the sign-in, which says it stays. */
  isDrawing?: boolean;
  onSignInDismiss: () => void;
  /** The account a reset link or an invite signed in, while its password is being set. */
  resettingFor: string | null;
  /** The link being finished was an invite: the account's first password. */
  isInvite?: boolean;
  onResetDone: () => void;
  /** The signed-in email while its password is being changed; null otherwise. */
  changingPasswordFor: string | null;
  onPasswordDone: () => void;
}

/**
 * The account's dialogs over the workshop: sign-in, from the bar's Sign in
 * or asked for at Done when signed out; setting a new password, back from a
 * reset link, or a first one, back from an invite; changing it, from the menu.
 * Each shows on its own flag; the workshop keeps them apart (a password
 * change waits while a reset is up).
 */
export function AuthDialogs({
  isSigningIn,
  wasSignedIn = false,
  isDrawing = false,
  onSignInDismiss,
  resettingFor,
  isInvite = false,
  onResetDone,
  changingPasswordFor,
  onPasswordDone,
}: AuthDialogsProps) {
  // Only over a drawing: someone who signed out themselves knows it.
  const isAskedAgain = wasSignedIn && isDrawing;
  const drawingKept = isAskedAgain
    ? 'Sign in again to save. Your drawing is still here.'
    : 'Your drawing stays open behind this. Nothing is lost.';
  return (
    <>
      {isSigningIn && (
        <SignIn
          title={isAskedAgain ? 'You were signed out' : 'Sign in to save'}
          detail={isDrawing ? drawingKept : undefined}
          onDismiss={onSignInDismiss}
        />
      )}

      {resettingFor && (
        <ResetPassword accountId={resettingFor} onDone={onResetDone} isInvite={isInvite} />
      )}

      {changingPasswordFor && (
        <ChangePassword email={changingPasswordFor} onDone={onPasswordDone} />
      )}
    </>
  );
}
