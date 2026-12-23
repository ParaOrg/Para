import { useId } from 'react';

import { AgreementChoice } from './agreement-choice';
import type { HeldChoice } from './use-held-choices';
import type { ConsentChoices } from '../consent/agreement';
import { CONSENT_TEXT } from '../consent/consent-words';
import { AGREEMENT_WORDS } from '../consent/withdrawal-words';

interface AgreementChoicesProps {
  choices: Record<keyof ConsentChoices, HeldChoice>;
  /** Whether Para is being asked now what it has. */
  isAsking: boolean;
  /** Asks it again, and sends no choice. */
  onCheckAgain: () => void;
}

/** The two free choices of the consent step, to change at any time. */
export function AgreementChoices({ choices, ...asking }: AgreementChoicesProps) {
  const titleId = useId();
  const { title, maySell, mayTrain } = CONSENT_TEXT.choices;
  return (
    <div role="group" aria-labelledby={titleId} className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5 text-sm/5">
        <h2 id={titleId} className="text-base/6 font-semibold">
          {title}
        </h2>
        <p className="text-content-secondary">{AGREEMENT_WORDS.choicesNote}</p>
      </div>
      <AgreementChoice label={maySell} choice={choices.maySell} {...asking} />
      <AgreementChoice label={mayTrain} choice={choices.mayTrain} {...asking} />
    </div>
  );
}
