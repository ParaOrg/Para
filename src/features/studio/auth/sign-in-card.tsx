import { PasswordField } from '@/design-system/primitives/password-field';

import { AuthCard } from './auth-card';
import { AuthNotice } from './auth-notice';
import type { AuthProblem } from './auth-problem';
import { CheckEmailCard } from './check-email-card';
import { EmailField } from './email-field';
import { ProblemNotice } from './problem-notice';
import { SignInActions } from './sign-in-actions';
import type { Captcha } from './use-captcha';
import type { SignInMode } from './use-sign-in';

/** A reason written to follow a colon, as the workshop's toast says it, on a line of its own. */
const asSentence = (reason: string) => reason.charAt(0).toUpperCase() + reason.slice(1);

interface SignInCardProps {
  /** Heading while signing in. */
  title: string;
  /** The line under it. */
  detail?: string;
  mode: SignInMode;
  email: string;
  password: string;
  isBusy: boolean;
  /** The reset link went: the card says to check the email. */
  isSent: boolean;
  /** What stopped the last try, or null. */
  problem: AuthProblem | null;
  /** Why a reset link was refused, said as the card opens: a new one is a press away. */
  linkProblem?: string | null;
  captcha: Captcha;
  onEmailChange: (email: string) => void;
  onPasswordChange: (password: string) => void;
  onModeChange: (mode: SignInMode) => void;
  onSubmit: () => void;
  /** Done, after "Check your email". */
  onSentDone: () => void;
  /**
   * Closes the card. Without it the card is the studio's front door: there is
   * nothing behind it to go back to, so its secondary button is a link to the
   * public map instead of Cancel.
   */
  onDismiss?: () => void;
}

/**
 * The sign-in card (Figma 63:6 and 63:223, its states 63:132): email and password, the bot check,
 * Sign in, the way out and Forgot password. Its Forgot password asks for the email a reset link
 * goes to (63:530), then says to check it. Only a problem about what was typed turns a field red;
 * any other has a line of its own.
 */
export function SignInCard({
  title,
  detail,
  mode,
  email,
  password,
  isBusy,
  isSent,
  problem,
  linkProblem = null,
  captcha,
  onEmailChange,
  onPasswordChange,
  onModeChange,
  onSubmit,
  onSentDone,
  onDismiss,
}: SignInCardProps) {
  if (isSent) return <CheckEmailCard email={email} onDone={onSentDone} onDismiss={onDismiss} />;

  const isForgot = mode === 'forgot';
  const refused = problem?.kind === 'refused' ? problem.message : undefined;
  const isLinkRefused = !isForgot && !!linkProblem && !problem;

  // One card for both, so that the bot check already passed serves whichever is sent.
  return (
    <AuthCard
      title={isForgot ? 'Forgot password' : title}
      detail={isForgot ? 'We’ll email you a link to choose a new one.' : detail}
      isDoor={!onDismiss}
      onDismiss={onDismiss}
      fields={
        <>
          {/* Signing in, a refusal is about the pair: both turn red, the message under Password. */}
          <EmailField
            value={email}
            onChange={onEmailChange}
            isInvalid={!!refused}
            error={isForgot ? refused : undefined}
          />
          {!isForgot && (
            <PasswordField
              label="Password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(event) => onPasswordChange(event.target.value)}
              error={refused}
            />
          )}
        </>
      }
      notice={
        isLinkRefused ? (
          <AuthNotice
            sign="clock"
            title="Reset link problem"
            message={asSentence(linkProblem)}
            action={{ label: 'Forgot password', onPress: () => onModeChange('forgot') }}
          />
        ) : (
          <ProblemNotice problem={problem} />
        )
      }
      captcha={captcha}
      onSubmit={onSubmit}
      actions={
        <SignInActions
          mode={mode}
          isBusy={isBusy}
          isReady={captcha.isReady}
          onModeChange={onModeChange}
          onDismiss={onDismiss}
        />
      }
    />
  );
}
