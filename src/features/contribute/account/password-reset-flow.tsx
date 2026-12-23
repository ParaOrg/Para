import { useState } from 'react';

import { useBackLayer } from '@/shared/hooks/use-back-layer';

import { ACCOUNT_MESSAGES, messageOf } from './account-message';
import { ForgotPasswordScreen } from './forgot-password-screen';
import { NewPasswordScreen } from './new-password-screen';
import type { Captcha } from './use-captcha';
import { VerifyCodeScreen } from './verify-code-screen';
import type { Account } from '../api/account';
import { AccountError } from '../api/account-problem';
import { useRequestPasswordCodeMutation } from '../api/use-request-password-code-mutation';
import { useSessionWriter } from '../api/use-session-writer';
import { useSetNewPasswordMutation } from '../api/use-set-new-password-mutation';
import { useVerifyPasswordCodeMutation } from '../api/use-verify-password-code-mutation';

type Step = 'email' | 'code' | 'new-password';

interface PasswordResetFlowProps {
  captcha: Captcha;
  /**
   * Signed in, from Change password: the account's own email, the only one the reset may go to.
   * A code for another address would switch the phone to that account behind this one's screens.
   */
  lockedEmail?: string;
  /** Back from the email step: to Sign in, or to Change password. */
  onBack: () => void;
  /** The new password is saved and the session written: from Change password, back there. */
  onDone?: () => void;
}

/**
 * Forgot password in three steps: the email, the code, the new password. The code step follows
 * every send, so the page never tells whether the email has an account. A right code signs the
 * phone in, but the page learns of the account only once the new password is saved, so the gate
 * stays on the last step until then. That holds while the page is open: closed or reloaded on the
 * last step, the phone opens signed in with the old password; the code already proved the email
 * is theirs.
 */
export function PasswordResetFlow({
  captcha,
  lockedEmail,
  onBack,
  onDone,
}: PasswordResetFlowProps) {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState(lockedEmail ?? '');
  // The account the code signed in to, written to the session when the new password is saved.
  const [verifiedAccount, setVerifiedAccount] = useState<Account | null>(null);
  const requestCode = useRequestPasswordCodeMutation();
  const verifyCode = useVerifyPasswordCodeMutation();
  const setNewPassword = useSetNewPasswordMutation();
  const writeSession = useSessionWriter();
  // The phone's Back on the code's step returns to the email's, as its back arrow does.
  useBackLayer(step === 'code', () => {
    verifyCode.reset();
    requestCode.reset();
    setStep('email');
  });

  const sendCode = (to: string, onSent?: () => void) =>
    requestCode.mutate({ email: to, captchaToken: captcha.takeToken() }, { onSuccess: onSent });

  if (step === 'new-password' && verifiedAccount) {
    return (
      <NewPasswordScreen
        isBusy={setNewPassword.isPending}
        error={messageOf(setNewPassword.error)}
        onSubmit={({ password }) =>
          setNewPassword.mutate(
            { accountId: verifiedAccount.id, password },
            {
              onSuccess: () => {
                writeSession(verifiedAccount);
                onDone?.();
              },
            },
          )
        }
      />
    );
  }

  if (step === 'code') {
    const isRejected =
      verifyCode.error instanceof AccountError && verifyCode.error.problem === 'code-rejected';
    return (
      <VerifyCodeScreen
        email={email}
        isBusy={verifyCode.isPending}
        isResending={requestCode.isPending}
        rejection={
          isRejected
            ? { message: ACCOUNT_MESSAGES['code-rejected'], key: verifyCode.submittedAt }
            : null
        }
        error={isRejected ? null : messageOf(verifyCode.error)}
        resendError={messageOf(requestCode.error)}
        captcha={captcha}
        onSubmit={({ code }) => {
          requestCode.reset();
          verifyCode.mutate(
            { email, code },
            {
              onSuccess: (account) => {
                setVerifiedAccount(account);
                setStep('new-password');
              },
            },
          );
        }}
        onResend={() => {
          verifyCode.reset();
          requestCode.reset();
          sendCode(email);
        }}
        onBack={() => {
          verifyCode.reset();
          requestCode.reset();
          setStep('email');
        }}
      />
    );
  }

  return (
    <ForgotPasswordScreen
      initialEmail={email}
      isEmailLocked={lockedEmail !== undefined}
      isBusy={requestCode.isPending}
      error={messageOf(requestCode.error)}
      captcha={captcha}
      onSubmit={(fields) => {
        const to = lockedEmail ?? fields.email;
        setEmail(to);
        sendCode(to, () => setStep('code'));
      }}
      onBack={onBack}
    />
  );
}
