import { SignInCard } from './sign-in-card';
import { useSignIn } from './use-sign-in';

interface SignInProps {
  /** Heading while signing in. */
  title?: string;
  /** The line under it. */
  detail?: string;
  /** Why a reset link was refused, for the card to open with. */
  linkProblem?: string | null;
  /** Closes the card; without it the card is the studio's front door. */
  onDismiss?: () => void;
}

/**
 * Email and password sign-in: the studio's front door, and the card that opens
 * at Done in a test session.
 *
 * There is no sign-up. Only accounts on the editor list may write (migration
 * 0005), and sign-ups are off in the Supabase dashboard.
 */
export function SignIn({
  title = 'Sign in to save',
  detail,
  linkProblem = null,
  onDismiss,
}: SignInProps) {
  const form = useSignIn(linkProblem);

  return (
    <SignInCard
      title={title}
      detail={detail}
      mode={form.mode}
      email={form.email}
      password={form.password}
      isBusy={form.isBusy}
      isSent={form.isSent}
      problem={form.problem}
      linkProblem={form.linkProblem}
      captcha={form.captcha}
      onEmailChange={form.setEmail}
      onPasswordChange={form.setPassword}
      onModeChange={form.switchMode}
      onSubmit={form.submit}
      // A dialog closes; the front door goes back to sign-in.
      onSentDone={onDismiss ?? form.backToSignIn}
      onDismiss={onDismiss}
    />
  );
}
