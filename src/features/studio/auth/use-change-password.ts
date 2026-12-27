import { useState } from 'react';

import { authProblem, type AuthProblem } from './auth-problem';
import { PASSWORD_RULE_ERROR, meetsPasswordRule, setPasswordProblem } from './password-rule';
import { useCaptcha } from './use-captcha';
import { getSupabase, supabaseConfigError } from '../data/supabase';

type PasswordInput = 'current' | 'next' | 'confirm';

/** What is wrong with what was typed, and the field it is said under. */
interface PasswordInputError {
  field: PasswordInput;
  message: string;
}

/**
 * Change password's state and its two Auth requests. No email involved.
 *
 * Supabase's updateUser only checks the current password server-side when the
 * project has that option on, so it is verified here by signing in with it
 * first. That re-sign-in replaces the session with an equivalent one, which
 * is harmless.
 */
export function useChangePassword(email: string) {
  const [typed, setTyped] = useState<Record<PasswordInput, string>>({
    current: '',
    next: '',
    confirm: '',
  });
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<PasswordInputError | null>(null);
  const [problem, setProblem] = useState<AuthProblem | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const captcha = useCaptcha();

  /** A failed request, under `field` when it is about what was typed there. */
  const stopOn = (failure: AuthProblem, field: PasswordInput) => {
    if (failure.kind === 'refused') setError({ field, message: failure.message });
    else setProblem(failure);
    setIsBusy(false);
  };

  async function submit() {
    const { current, next, confirm } = typed;
    setError(null);
    setProblem(null);

    if (!meetsPasswordRule(next)) {
      setError({ field: 'next', message: PASSWORD_RULE_ERROR });
      return;
    }
    if (next !== confirm) {
      setError({ field: 'confirm', message: 'The two new passwords do not match.' });
      return;
    }
    if (next === current) {
      setError({ field: 'next', message: 'The new password is the same as the current one.' });
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      if (supabaseConfigError) setProblem({ kind: 'other', message: supabaseConfigError });
      return;
    }

    setIsBusy(true);

    const check = await supabase.auth.signInWithPassword({
      email,
      password: current,
      options: captcha.takeToken(),
    });
    if (check.error) {
      stopOn(authProblem(check.error, 'That is not your current password.'), 'current');
      return;
    }

    const { error: refusal } = await supabase.auth.updateUser({ password: next });
    if (refusal) {
      stopOn(setPasswordProblem(refusal), 'next');
      return;
    }
    setIsSaved(true);
  }

  return {
    typed,
    setPassword: (field: PasswordInput, value: string) =>
      setTyped((was) => ({ ...was, [field]: value })),
    /** What to say under a field, if it is the one that is wrong. */
    errorUnder: (field: PasswordInput) => (error?.field === field ? error.message : undefined),
    isBusy,
    problem,
    isSaved,
    captcha,
    submit,
  };
}
