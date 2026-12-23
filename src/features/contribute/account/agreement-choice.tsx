import { useId, useRef } from 'react';

import { Checkbox } from '@/design-system/primitives/checkbox';

import { CheckAgain } from './check-again';
import { consentChangeMessage } from './consent-change-message';
import type { HeldChoice } from './use-held-choices';
import { AGREEMENT_WORDS as WORDS } from '../consent/withdrawal-words';

interface AgreementChoiceProps {
  label: string;
  choice: HeldChoice;
  /** Whether Para is being asked now what it has. */
  isAsking: boolean;
}

/**
 * One free choice, saved as it is ticked, with what came of that under it: by its own box, so
 * "Try again" is never read as the other one's.
 */
export function AgreementChoice({ label, choice, isAsking }: AgreementChoiceProps) {
  const lineId = useId();
  const boxRef = useRef<HTMLInputElement>(null);
  const { isOn, error, isSaved, isChecking, isUnconfirmed } = choice;
  const isAsked = isChecking || (isUnconfirmed && isAsking);
  const problem = isUnconfirmed && !isAsking ? WORDS.unconfirmed : consentChangeMessage(error);
  return (
    <div className="flex flex-col items-start gap-2">
      <Checkbox
        ref={boxRef}
        label={label}
        checked={isOn}
        // Not `disabled`, which would take the focus from the person who tapped it.
        aria-disabled={isChecking || undefined}
        aria-describedby={isAsked || problem ? lineId : undefined}
        onChange={(event) => choice.change(event.target.checked)}
      />
      <div id={lineId} className="text-sm/5">
        {problem && (
          <p role="alert" className="text-content-error">
            {problem}
          </p>
        )}
        <p role="status" className={isAsked ? 'text-content-secondary' : 'sr-only'}>
          {isAsked ? WORDS.checking : isSaved && WORDS.choicesSaved}
        </p>
      </div>
      {isUnconfirmed && (
        <CheckAgain
          isAsking={isAsking}
          onCheckAgain={choice.checkAgain}
          onGone={() => boxRef.current?.focus()}
        />
      )}
    </div>
  );
}
