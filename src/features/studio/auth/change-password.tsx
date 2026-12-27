import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';
import { PasswordField } from '@/design-system/primitives/password-field';

import { AuthCard } from './auth-card';
import { AuthSubmit } from './auth-submit';
import { PASSWORD_MIN_LENGTH } from './password-rule';
import { PasswordRuleLine } from './password-rule-line';
import { ProblemNotice } from './problem-notice';
import { useChangePassword } from './use-change-password';

interface ChangePasswordProps {
  /** The signed-in account's. */
  email: string;
  onDone: () => void;
}

/**
 * Change password, for a signed-in editor (Figma 63:873): the current one first, then the new one
 * twice, each wrong one said under its own field. Then it says the change is made.
 */
export function ChangePassword({ email, onDone }: ChangePasswordProps) {
  const hintId = useId();
  const { typed, setPassword, errorUnder, isBusy, problem, isSaved, captcha, submit } =
    useChangePassword(email);

  if (isSaved) {
    return (
      <AuthCard
        title="Password changed"
        detail="Use the new one next time you sign in."
        onDismiss={onDone}
        onSubmit={onDone}
        actions={<Button type="submit" variant="primary" label="Done" />}
      />
    );
  }

  return (
    <AuthCard
      title="Change password"
      onDismiss={onDone}
      fields={
        <>
          {/* Present but hidden so password managers attach the new password to the right account. */}
          <input type="email" autoComplete="username" value={email} readOnly hidden />
          <PasswordField
            label="Current password"
            required
            autoComplete="current-password"
            value={typed.current}
            onChange={(event) => setPassword('current', event.target.value)}
            placeholder="Current password"
            error={errorUnder('current')}
          />
          <PasswordField
            label="New password"
            aria-describedby={hintId}
            required
            minLength={PASSWORD_MIN_LENGTH}
            autoComplete="new-password"
            value={typed.next}
            onChange={(event) => setPassword('next', event.target.value)}
            placeholder="New password"
            error={errorUnder('next')}
          />
          <PasswordField
            label="Confirm new password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            autoComplete="new-password"
            value={typed.confirm}
            onChange={(event) => setPassword('confirm', event.target.value)}
            placeholder="Confirm new password"
            error={errorUnder('confirm')}
          />
          <PasswordRuleLine id={hintId} />
        </>
      }
      notice={<ProblemNotice problem={problem} />}
      captcha={captcha}
      onSubmit={submit}
      actions={
        <>
          <AuthSubmit
            isBusy={isBusy}
            isReady={captcha.isReady}
            label="Save password"
            busyLabel="Saving…"
          />
          <Button variant="secondary" label="Cancel" onClick={onDone} />
        </>
      }
    />
  );
}
