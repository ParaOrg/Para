import { useState } from 'react';

import { authProblem, type AuthProblem } from './auth-problem';
import { useCaptcha } from './use-captcha';
import { getSupabase, supabaseConfigError } from '../data/supabase';

/** Signing in, or asking for a reset link. */
export type SignInMode = 'signin' | 'forgot';

/**
 * The sign-in card's state and its two Auth requests: email and password, and
 * the reset link. Each request spends one Turnstile token.
 *
 * "Forgot password" is the one path that must send mail: the reset link is
 * how ownership of the account is proved. It leads to /studio/, the only page
 * that can finish it; landing there is handled by usePasswordRecovery and
 * ResetPassword, not here.
 */
export function useSignIn(linkProblem: string | null) {
  const [mode, setMode] = useState<SignInMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [problem, setProblem] = useState<AuthProblem | null>(null);
  // Said on opening, not about what was typed. Gone once the person tries again or switches.
  const [openingProblem, setOpeningProblem] = useState<string | null>(linkProblem);
  const captcha = useCaptcha();

  async function submit() {
    setIsBusy(true);
    setProblem(null);
    setOpeningProblem(null);

    const supabase = getSupabase();
    if (!supabase) {
      setProblem(supabaseConfigError ? { kind: 'other', message: supabaseConfigError } : null);
      setIsBusy(false);
      return;
    }

    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
        options: captcha.takeToken(),
      });
      if (error) {
        setProblem(authProblem(error, 'That email and password do not match an account.'));
      }
      // On success an editor's session replaces this card (useEditorSession).
      // Ready again either way: an account that is not an editor is signed
      // out, and may come back to this card to try another.
      setIsBusy(false);
      return;
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      // Only the studio has the form that sets the new password.
      redirectTo: `${window.location.origin}/studio/`,
      ...captcha.takeToken(),
    });
    if (error) {
      setProblem(authProblem(error, 'That email was not accepted. Check it and try again.'));
      setIsBusy(false);
      return;
    }
    setIsSent(true);
    setIsBusy(false);
  }

  function switchMode(next: SignInMode) {
    setMode(next);
    setProblem(null);
    setOpeningProblem(null);
    setPassword('');
  }

  /** After "Check your email", back to signing in. */
  function backToSignIn() {
    setIsSent(false);
    switchMode('signin');
  }

  return {
    mode,
    email,
    setEmail,
    password,
    setPassword,
    isBusy,
    isSent,
    problem,
    linkProblem: openingProblem,
    captcha,
    submit,
    switchMode,
    backToSignIn,
  };
}
