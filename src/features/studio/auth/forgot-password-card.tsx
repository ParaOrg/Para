import type { ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';

import { AuthCard } from './auth-card';
import type { AuthProblem } from './auth-problem';
import { AuthSubmit } from './auth-submit';
import { EmailField } from './email-field';
import { ProblemNotice } from './problem-notice';
import type { Captcha } from './use-captcha';

interface ForgotPasswordCardProps {
  email: string;
  isBusy: boolean;
  /** What stopped the last try, or null. */
  problem: AuthProblem | null;
  captcha: Captcha;
  /** The sign-in card's way out: Cancel, or the public map at the front door. */
  leave: ReactNode;
  onEmailChange: (email: string) => void;
  /** Back to signing in, the email kept. */
  onBack: () => void;
  onSubmit: () => void;
  /** Closes the card; without it the card is the studio's front door. */
  onDismiss?: () => void;
}

/** Forgot password (Figma 63:530): the email a reset link goes to. */
export function ForgotPasswordCard({
  email,
  isBusy,
  problem,
  captcha,
  leave,
  onEmailChange,
  onBack,
  onSubmit,
  onDismiss,
}: ForgotPasswordCardProps) {
  return (
    <AuthCard
      title="Forgot password"
      detail="We’ll email you a link to choose a new one."
      isDoor={!onDismiss}
      onDismiss={onDismiss}
      fields={
        <EmailField
          value={email}
          onChange={onEmailChange}
          error={problem?.kind === 'refused' ? problem.message : undefined}
        />
      }
      notice={<ProblemNotice problem={problem} />}
      captcha={captcha}
      onSubmit={onSubmit}
      actions={
        <>
          <AuthSubmit
            isBusy={isBusy}
            isReady={captcha.isReady}
            label="Send reset link"
            busyLabel="Sending…"
          />
          {leave}
          <Button variant="plain" label="Back to sign in" onClick={onBack} />
        </>
      }
    />
  );
}
