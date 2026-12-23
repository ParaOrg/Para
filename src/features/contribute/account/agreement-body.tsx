import type { ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';

import { AgreementText } from './agreement-text';
import { PointList } from './point-list';
import type { ConsentFacts } from '../consent/consent-facts';
import { AGREEMENT_WORDS as WORDS } from '../consent/withdrawal-words';

/** The questions Your agreement asks before it acts. */
export type AgreementQuestion = 'withdraw' | 'delete';

/** On each button that opens a question, so focus finds its way back to it. */
export const ASKS_ATTR = 'data-asks';

interface AgreementBodyProps {
  facts: ConsentFacts;
  /** The two free choices, for an account that has agreed. */
  choices: ReactNode;
  /** Para deleted the rides on this visit. */
  areRidesDeleted: boolean;
  onAsk: (question: AgreementQuestion) => void;
  onReadAgreement: () => void;
}

/** What Your agreement says and offers under its lead, by where the account stands. */
export function AgreementBody({
  facts,
  choices,
  areRidesDeleted,
  onAsk,
  onReadAgreement,
}: AgreementBodyProps) {
  if (facts.state === 'unknown') return null;
  if (facts.state === 'withdrawn') {
    return (
      <>
        <PointList points={WORDS.withdrawn} />
        {areRidesDeleted && <p role="status">{WORDS.ridesDeleted}</p>}
        <div className="flex flex-col gap-3">
          <Button variant="primary" label={WORDS.readAgain} onClick={onReadAgreement} />
          {!areRidesDeleted && (
            <Button
              {...{ [ASKS_ATTR]: 'delete' }}
              variant="secondary"
              label={WORDS.deleteRides}
              onClick={() => onAsk('delete')}
            />
          )}
        </div>
      </>
    );
  }
  return (
    <>
      <p className="text-content-secondary">{WORDS[facts.state]}</p>
      {facts.state === 'agreed' ? (
        <>
          <AgreementText />
          {choices}
        </>
      ) : (
        <Button variant="primary" label={WORDS.read} onClick={onReadAgreement} />
      )}
      <hr className="border-border-secondary" />
      <h2 className="font-semibold">{WORDS.withdraw.title}</h2>
      <p className="text-content-secondary">{WORDS.withdraw.text}</p>
      <Button
        {...{ [ASKS_ATTR]: 'withdraw' }}
        variant="secondary"
        label={WORDS.withdraw.button}
        onClick={() => onAsk('withdraw')}
      />
    </>
  );
}
