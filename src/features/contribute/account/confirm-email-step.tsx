import { useBackLayer } from '@/shared/hooks/use-back-layer';

import { ACCOUNT_MESSAGES, messageOf } from './account-message';
import type { Captcha } from './use-captcha';
import { VerifyCodeScreen } from './verify-code-screen';
import type { Account } from '../api/account';
import { AccountError } from '../api/account-problem';
import type { PendingSignUp } from '../api/confirm-sign-up';
import { keepPendingEmail } from '../api/pending-sign-up';
import { useConfirmSignUpMutation } from '../api/use-confirm-sign-up-mutation';
import { useResendSignUpCodeMutation } from '../api/use-resend-sign-up-code-mutation';

interface ConfirmEmailStepProps {
  /** The sign-up whose email waits to be confirmed. */
  pending: PendingSignUp;
  /** The page's bot check, which the code screen waits on. */
  captcha: Captcha;
  /** The account is finished: the page shows Thank you. */
  onMade: (account: Account) => void;
  /** Back to Create an account, its form to send again. */
  onBack: () => void;
}

/**
 * A sign-up's last step where the project asks for the email to be confirmed: the code from the
 * email, or its link opened instead. Until then the phone stays as it was, recording as before.
 */
export function ConfirmEmailStep({ pending, captcha, onMade, onBack }: ConfirmEmailStepProps) {
  const confirm = useConfirmSignUpMutation();
  const resend = useResendSignUpCodeMutation();
  const isRejected =
    confirm.error instanceof AccountError && confirm.error.problem === 'code-rejected';
  // Back gives the sign-up up: Create an account sends it again, to the same address or another.
  const handleBack = () => {
    confirm.reset();
    resend.reset();
    keepPendingEmail(null);
    onBack();
  };
  // The phone's Back returns to Create an account, as the back arrow does; mid-check it waits, as
  // the arrow does, since leaving would lose the answer.
  useBackLayer(true, () => {
    if (!confirm.isPending) handleBack();
  });

  return (
    <VerifyCodeScreen
      email={pending.email}
      isBusy={confirm.isPending}
      isResending={resend.isPending}
      rejection={
        isRejected ? { message: ACCOUNT_MESSAGES['code-rejected'], key: confirm.submittedAt } : null
      }
      error={isRejected ? null : messageOf(confirm.error)}
      resendError={messageOf(resend.error)}
      captcha={captcha}
      onSubmit={({ code }) => {
        resend.reset();
        confirm.mutate({ pending, code }, { onSuccess: onMade });
      }}
      onResend={() => {
        confirm.reset();
        resend.mutate({ email: pending.email });
      }}
      onLinkOpened={() => {
        resend.reset();
        confirm.mutate({ pending }, { onSuccess: onMade });
      }}
      onBack={handleBack}
    />
  );
}
