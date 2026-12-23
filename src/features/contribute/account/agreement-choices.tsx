import { useId } from 'react';

import { Checkbox } from '@/design-system/primitives/checkbox';

import type { ConsentChoices } from '../consent/agreement';
import { CONSENT_TEXT } from '../consent/consent-words';
import { AGREEMENT_WORDS } from '../consent/withdrawal-words';

interface AgreementChoicesProps {
  choices: ConsentChoices;
  /** One line about a change that did not go through, or null: the ticks are then as they were. */
  error: string | null;
  isSaved: boolean;
  /** Each tick is saved as it is made: the box that was tapped, alone. */
  onChange: (change: Partial<ConsentChoices>) => void;
}

/** The two free choices of the consent step, to change at any time. */
export function AgreementChoices({ choices, error, isSaved, onChange }: AgreementChoicesProps) {
  const titleId = useId();
  return (
    <div role="group" aria-labelledby={titleId} className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5 text-sm/5">
        <h2 id={titleId} className="text-base/6 font-semibold">
          {CONSENT_TEXT.choices.title}
        </h2>
        <p className="text-content-secondary">{AGREEMENT_WORDS.choicesNote}</p>
      </div>
      <Checkbox
        label={CONSENT_TEXT.choices.maySell}
        checked={choices.maySell}
        onChange={(event) => onChange({ maySell: event.target.checked })}
      />
      <Checkbox
        label={CONSENT_TEXT.choices.mayTrain}
        checked={choices.mayTrain}
        onChange={(event) => onChange({ mayTrain: event.target.checked })}
      />
      {error && (
        <p role="alert" className="text-sm/5 text-content-error">
          {error}
        </p>
      )}
      <p role="status" className="sr-only">
        {isSaved ? AGREEMENT_WORDS.choicesSaved : ''}
      </p>
    </div>
  );
}
