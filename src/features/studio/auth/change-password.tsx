import { useId, useState } from 'react';

import { Button } from '@/design-system/primitives/button';
import { FieldError } from '@/design-system/primitives/field-error';
import { PasswordField } from '@/design-system/primitives/password-field';
import { coarse } from '@/features/routes/map/map-view';
import { Turnstile } from '@/shared/ui/turnstile';

import { AuthDialog } from './auth-dialog';
import { authErrorMessage } from './auth-error-message';
import { AuthHeading } from './auth-heading';
import { AuthSubmit } from './auth-submit';
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_RULE_ERROR,
  PASSWORD_RULE_HINT,
  meetsPasswordRule,
  setPasswordErrorMessage,
} from './password-rule';
import { useCaptcha } from './use-captcha';
import { getSupabase, supabaseConfigError } from '../data/supabase';

/**
 * Change password for a signed-in user. No email involved.
 *
 * Supabase's updateUser only checks the current password server-side when the
 * project has that option on, so it is verified here by signing in with it
 * first. That re-sign-in replaces the session with an equivalent one, which
 * is harmless.
 */
export function ChangePassword({ email, onDone }: { email: string; onDone: () => void }) {
  const headingId = useId();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const hintId = useId();
  const errorId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const captcha = useCaptcha();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!meetsPasswordRule(next)) {
      setError(PASSWORD_RULE_ERROR);
      return;
    }
    if (next !== confirm) {
      setError('The two new passwords do not match.');
      return;
    }
    if (next === current) {
      setError('The new password is the same as the current one.');
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      setError(supabaseConfigError);
      return;
    }

    setBusy(true);

    const check = await supabase.auth.signInWithPassword({
      email,
      password: current,
      options: captcha.takeToken(),
    });
    if (check.error) {
      setError(authErrorMessage(check.error, 'That is not your current password.'));
      setBusy(false);
      return;
    }

    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) {
      setError(setPasswordErrorMessage(error));
      setBusy(false);
      return;
    }
    setSaved(true);
  }

  return (
    <AuthDialog labelledBy={headingId} onDismiss={onDone}>
      {saved ? (
        <>
          <AuthHeading id={headingId} title="Password changed">
            Use the new one next time you sign in.
          </AuthHeading>
          <div className="mt-5 flex flex-col">
            <Button variant="primary" label="Done" onClick={onDone} />
          </div>
        </>
      ) : (
        <form onSubmit={submit}>
          <AuthHeading id={headingId} title="Change password">
            Signed in as {email}.
          </AuthHeading>

          {/* Present but hidden so password managers attach the new password to the right account. */}
          <input type="email" autoComplete="username" value={email} readOnly hidden />

          <div className="mt-4">
            <PasswordField
              label="Current password"
              required
              // eslint-disable-next-line jsx-a11y/no-autofocus -- this overlay opens for typing, so its first field takes focus; not on touch, where it would open the keyboard unasked
              autoFocus={!coarse}
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              placeholder="Current password"
            />
          </div>
          <div className="mt-2">
            <PasswordField
              label="New password"
              aria-describedby={hintId}
              required
              minLength={PASSWORD_MIN_LENGTH}
              autoComplete="new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              placeholder="New password"
            />
            <p id={hintId} className="mt-1 text-xs text-para-text-secondary">
              {PASSWORD_RULE_HINT}
            </p>
          </div>
          <div className="mt-2">
            <PasswordField
              label="Confirm new password"
              required
              minLength={PASSWORD_MIN_LENGTH}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Confirm new password"
            />
          </div>

          {error && (
            <div className="mt-2">
              <FieldError id={errorId} message={error} />
            </div>
          )}

          {captcha.siteKey && (
            <div className="mt-4">
              <Turnstile key={captcha.round} siteKey={captcha.siteKey} onToken={captcha.setToken} />
            </div>
          )}

          <div className="mt-5 flex gap-2 *:flex-1">
            <Button variant="secondary" label="Cancel" onClick={onDone} />
            <AuthSubmit
              isBusy={busy}
              isReady={captcha.isReady}
              label="Save password"
              busyLabel="Saving…"
            />
          </div>
        </form>
      )}
    </AuthDialog>
  );
}
