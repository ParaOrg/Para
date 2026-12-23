import { useBackLayer } from '@/shared/hooks/use-back-layer';

import { AgreementChoices } from './agreement-choices';
import { AgreementScreen } from './agreement-screen';
import { consentChangeMessage } from './consent-change-message';
import { useHeldChoices } from './use-held-choices';
import { useDeleteSentRidesMutation } from '../api/use-delete-sent-rides-mutation';
import { useWithdrawConsentMutation } from '../api/use-withdraw-consent-mutation';
import type { ConsentChoices } from '../consent/agreement';
import type { ConsentFacts } from '../consent/consent-facts';
import type { AccountAgreement } from '../consent/use-agreement';

interface AgreementViewProps {
  accountId: string;
  agreement: AccountAgreement;
  facts: ConsentFacts;
  /** To the consent step, its text open. */
  onReadAgreement: () => void;
  onBack: () => void;
}

interface SavedChoicesProps {
  accountId: string;
  agreement: AccountAgreement;
  /** What Para last said, or the phone's own copy. */
  standing: ConsentChoices;
}

/** The two free choices with their data. */
function SavedChoices({ accountId, agreement, standing }: SavedChoicesProps) {
  return (
    <AgreementChoices
      choices={useHeldChoices(accountId, standing, agreement)}
      isAsking={agreement.isAsking}
      onCheckAgain={agreement.askAgain}
    />
  );
}

/** Your agreement with its data: Para's record of it, and the three changes the account can make. */
export function AgreementView({
  accountId,
  agreement,
  facts,
  onReadAgreement,
  onBack,
}: AgreementViewProps) {
  // The phone's Back is the screen's back arrow; a question over it closes first.
  useBackLayer(true, onBack);
  const withdrawal = useWithdrawConsentMutation(accountId);
  const deletion = useDeleteSentRidesMutation(accountId);
  return (
    <AgreementScreen
      facts={facts}
      isAsking={agreement.isAsking}
      choices={
        facts.state === 'agreed' && (
          <SavedChoices accountId={accountId} agreement={agreement} standing={facts.choices} />
        )
      }
      isBusy={withdrawal.isPending || deletion.isPending}
      error={consentChangeMessage(withdrawal.error ?? deletion.error)}
      areRidesDeleted={(withdrawal.isSuccess && withdrawal.variables) || deletion.isSuccess}
      onTryAgain={agreement.askAgain}
      onAsked={() => {
        withdrawal.reset();
        deletion.reset();
      }}
      onWithdraw={(shouldDeleteRides) => withdrawal.mutate(shouldDeleteRides)}
      onDeleteRides={() => deletion.mutate()}
      onReadAgreement={onReadAgreement}
      onBack={onBack}
    />
  );
}
