import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';
import { useFocusHeading } from '@/shared/hooks/use-focus-heading';

import { AgreementBody, ASKS_ATTR, type AgreementQuestion } from './agreement-body';
import { HandQuestion } from './hand-question';
import { SettingsHeader } from './settings-header';
import { standingLine } from './standing-line';
import { WithdrawQuestion } from './withdraw-question';
import { SCREEN_HASH_ATTR } from '../common/data-attributes';
import { useClosedWhenHidden } from '../common/use-closed-when-hidden';
import type { ConsentFacts } from '../consent/consent-facts';
import {
  AGREEMENT_TITLE,
  AGREEMENT_WORDS as WORDS,
  DELETE_RIDES_QUESTION,
} from '../consent/withdrawal-words';
import { useScreenEntry } from '../motion/use-screen-entry';
import { SCREENS } from '../navigation/screen-routes';

interface AgreementScreenProps {
  facts: ConsentFacts;
  /** Para is being asked where the account stands. */
  isAsking: boolean;
  /** The two free choices, for an account that has agreed. */
  choices: ReactNode;
  /** Whether a withdrawal, or a delete of the rides sent, is under way, and why the last failed. */
  isBusy: boolean;
  error: string | null;
  /** Para deleted the rides on this visit. */
  areRidesDeleted: boolean;
  onTryAgain: () => void;
  /** A question opens: a last try's error is not carried into it. */
  onAsked: () => void;
  onWithdraw: (shouldDeleteRides: boolean) => void;
  onDeleteRides: () => void;
  /** To the consent step, its text open. */
  onReadAgreement: () => void;
  onBack: () => void;
}

/**
 * Your agreement (Figma 5425:3632, 5425:3814), from Account settings: when the account agreed, to
 * what, its two free choices, and withdrawing; once withdrawn, what holds now and the way back.
 */
export function AgreementScreen({
  facts,
  isAsking,
  choices,
  isBusy,
  error,
  areRidesDeleted,
  onTryAgain,
  onAsked,
  onWithdraw,
  onDeleteRides,
  onReadAgreement,
  onBack,
}: AgreementScreenProps) {
  const headingRef = useFocusHeading();
  const entryRef = useScreenEntry<HTMLElement>();
  const leadRef = useRef<HTMLHeadingElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [asked, setAsked] = useState<AgreementQuestion | null>(null);
  useClosedWhenHidden(setAsked, null);
  // Answered: the screen under the question already says so. Set while rendering, as React allows.
  const isAnswered = asked === 'withdraw' ? facts.state === 'withdrawn' : areRidesDeleted;
  if (asked !== null && isAnswered) setAsked(null);

  // Back on the button that asked, live again once the question is gone; or on the lead, which
  // says what changed, where that button went with the answer.
  const lastAsked = useRef(asked);
  useEffect(() => {
    if (lastAsked.current !== null && asked === null) {
      const asker = bodyRef.current?.querySelector(`[${ASKS_ATTR}="${lastAsked.current}"]`);
      (asker instanceof HTMLElement ? asker : leadRef.current)?.focus();
    }
    lastAsked.current = asked;
  }, [asked]);

  return (
    <section
      ref={entryRef}
      aria-labelledby="agreement-heading"
      {...{ [SCREEN_HASH_ATTR]: SCREENS.agreement.hash }}
      className="tab-screen absolute inset-0 z-30 flex flex-col bg-surface font-sn-pro text-content-primary"
    >
      <div inert={asked !== null} className="flex min-h-0 flex-1 flex-col">
        <SettingsHeader
          title={AGREEMENT_TITLE}
          headingId="agreement-heading"
          headingRef={headingRef}
          onBack={onBack}
        />
        <div
          ref={bodyRef}
          className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 pt-5 pb-[max(2rem,env(safe-area-inset-bottom))] text-base/6"
        >
          <h2 ref={leadRef} tabIndex={-1} className="text-xl/7 font-bold focus:outline-none">
            {facts.state === 'unknown' && isAsking ? WORDS.asking : standingLine(facts)}
          </h2>
          {facts.state === 'unknown' && !isAsking && (
            <Button variant="secondary" label={WORDS.tryAgain} onClick={onTryAgain} />
          )}
          <AgreementBody
            facts={facts}
            choices={choices}
            areRidesDeleted={areRidesDeleted}
            onAsk={(question) => {
              onAsked();
              setAsked(question);
            }}
            onReadAgreement={onReadAgreement}
          />
        </div>
      </div>
      {asked === 'withdraw' && (
        <WithdrawQuestion
          isBusy={isBusy}
          error={error}
          onConfirm={onWithdraw}
          onCancel={() => setAsked(null)}
        />
      )}
      {asked === 'delete' && (
        <HandQuestion
          title={DELETE_RIDES_QUESTION.title}
          text={DELETE_RIDES_QUESTION.text}
          error={error}
          confirmLabel={DELETE_RIDES_QUESTION.confirm}
          confirmVariant="error"
          busyLabel={DELETE_RIDES_QUESTION.busy}
          cancelLabel={DELETE_RIDES_QUESTION.cancel}
          isBusy={isBusy}
          onConfirm={onDeleteRides}
          onCancel={() => setAsked(null)}
        />
      )}
    </section>
  );
}
