import { useBackLayer } from '@/shared/hooks/use-back-layer';

import { AgreementChoices } from './agreement-choices';
import { AgreementScreen } from './agreement-screen';
import { consentChangeMessage } from './consent-change-message';
import { useConsentChoicesMutation } from '../api/use-consent-choices-mutation';
import { useDeleteSentRidesMutation } from '../api/use-delete-sent-rides-mutation';
import { useWithdrawConsentMutation } from '../api/use-withdraw-consent-mutation';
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
  const choosing = useConsentChoicesMutation(accountId);
  const withdrawal = useWithdrawConsentMutation(accountId);
  const deletion = useDeleteSentRidesMutation(accountId);
  // Ticked at once, and back as it was if Para does not take it.
  const chosen = choosing.isPending ? choosing.variables : null;
  return (
    <AgreementScreen
      facts={facts}
      isAsking={agreement.isAsking}
      choices={
        facts.state === 'agreed' && (
          <AgreementChoices
            choices={chosen ?? facts.choices}
            error={consentChangeMessage(choosing.error)}
            isSaved={choosing.isSuccess}
            onChange={(choices) => choosing.mutate(choices)}
          />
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
