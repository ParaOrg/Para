import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';
import { PasswordField } from '@/design-system/primitives/password-field';

import { AuthCard } from './auth-card';
import type { AuthProblem } from './auth-problem';
import { AuthSubmit } from './auth-submit';
import { PASSWORD_MIN_LENGTH } from './password-rule';
import { PasswordRuleLine } from './password-rule-line';
import { ProblemNotice } from './problem-notice';

/** Which field a message belongs under: what the new password is, or that the two differ. */
export interface ResetError {
  field: 'password' | 'confirm';
  message: string;
}

interface ResetPasswordCardProps {
  /** Arrived from an invite: the account's first password, so nothing to skip to. */
  isInvite: boolean;
  password: string;
  confirm: string;
  isBusy: boolean;
  error: ResetError | null;
  /** What stopped the last try, when it was not what was typed. */
  problem: AuthProblem | null;
  onPasswordChange: (password: string) => void;
  onConfirmChange: (confirm: string) => void;
  onSubmit: () => void;
  /** Skip for now: keep the old password. */
  onSkip: () => void;
}

/**
 * The new password, after a reset link or an invite, in the sign-in's card
 * (Figma 63:686): the two fields with the rule under them, Save password, and
 * Skip for now unless it is an invite.
 */
export function ResetPasswordCard({
  isInvite,
  password,
  confirm,
  isBusy,
  error,
  problem,
  onPasswordChange,
  onConfirmChange,
  onSubmit,
  onSkip,
}: ResetPasswordCardProps) {
  const hintId = useId();
  const errorUnder = (field: ResetError['field']) =>
    error?.field === field ? error.message : undefined;

  return (
    <AuthCard
      title={isInvite ? 'Set your password' : 'Choose a new password'}
      isDoor
      detail={
        isInvite
          ? 'Welcome to Para Studio. You are signed in from your invite. Choose a password to sign in with next time.'
          : 'You are signed in from your reset link. Set a password to finish.'
      }
      fields={
        <>
          <PasswordField
            label="New password"
            aria-describedby={hintId}
            required
            minLength={PASSWORD_MIN_LENGTH}
            autoComplete="new-password"
            value={password}
            onChange={(event) => onPasswordChange(event.target.value)}
            error={errorUnder('password')}
          />
          <PasswordField
            label="Confirm new password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => onConfirmChange(event.target.value)}
            error={errorUnder('confirm')}
          />
          <PasswordRuleLine id={hintId} />
        </>
      }
      notice={<ProblemNotice problem={problem} />}
      onSubmit={onSubmit}
      actions={
        <>
          <AuthSubmit isBusy={isBusy} label="Save password" busyLabel="Saving…" />
          {!isInvite && (
            <Button
              variant="plain"
              label="Skip for now"
              title="Stay signed in with your old password"
              onClick={onSkip}
            />
          )}
        </>
      }
    />
  );
}
