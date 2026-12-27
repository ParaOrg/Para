import { useState } from 'react';

import type { AuthProblem } from './auth-problem';
import { setPasswordOf } from './password-recovery';
import { meetsPasswordRule, PASSWORD_RULE_ERROR, setPasswordProblem } from './password-rule';
import { ResetPasswordCard, type ResetError } from './reset-password-card';
import { getSupabase, supabaseConfigError } from '../data/supabase';

interface ResetPasswordProps {
  /** The account the link signed in: the only one the password is set for. */
  accountId: string;
  onDone: () => void;
  /** Arrived from an invite: the account's first password, so nothing to skip to. */
  isInvite?: boolean;
}

/**
 * Shown after the user lands from a password-reset link or an invite, once
 * supabase-js has turned that link into a session. Sets the password of that
 * session's account, and no other's.
 *
 * An invite's account has no password yet, so its card has no Skip: an
 * editor who closed it could not sign in again without "Forgot password".
 */
export function ResetPassword({ accountId, onDone, isInvite = false }: ResetPasswordProps) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<ResetError | null>(null);
  const [problem, setProblem] = useState<AuthProblem | null>(null);

  async function submit() {
    setError(null);
    setProblem(null);

    if (!meetsPasswordRule(password)) {
      setError({ field: 'password', message: PASSWORD_RULE_ERROR });
      return;
    }
    if (password !== confirm) {
      setError({ field: 'confirm', message: 'The two passwords do not match.' });
      return;
    }

    const supabase = getSupabase();
    if (!supabase) {
      setProblem(supabaseConfigError ? { kind: 'other', message: supabaseConfigError } : null);
      return;
    }

    setIsBusy(true);
    const failure = await setPasswordOf(supabase, accountId, password);
    if (failure) {
      const refusal = setPasswordProblem(failure);
      if (refusal.kind === 'refused') setError({ field: 'password', message: refusal.message });
      else setProblem(refusal);
      setIsBusy(false);
      return;
    }
    onDone();
  }

  return (
    <ResetPasswordCard
      isInvite={isInvite}
      password={password}
      confirm={confirm}
      isBusy={isBusy}
      error={error}
      problem={problem}
      onPasswordChange={setPassword}
      onConfirmChange={setConfirm}
      onSubmit={submit}
      onSkip={onDone}
    />
  );
}
