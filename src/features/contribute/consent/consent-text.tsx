import { useId, useRef, useState } from 'react';

import { Button } from '@/design-system/primitives/button';
import { Checkbox } from '@/design-system/primitives/checkbox';
import { FieldError } from '@/design-system/primitives/field-error';
import { useBackLayer } from '@/shared/hooks/use-back-layer';
import { useFocusHeading } from '@/shared/hooks/use-focus-heading';
import { cn } from '@/shared/utils/cn';

import type { ConsentChoices } from './agreement';
import { CONSENT_PROBLEMS, CONSENT_TEXT, PRIVACY_POLICY_URL } from './consent-words';
import type { ConsentRefusal } from './use-consent-view';

interface ConsentTextProps {
  /** Throws if the phone refuses to keep the answer. */
  onAgree: (choices: ConsentChoices) => void;
  onRefuse: (refusal: ConsentRefusal) => void;
  policyUrl?: string | null;
}

/** Figma's underlined words, a link's and "I'm under 18"'s. */
const UNDERLINED = 'text-sm/5 font-semibold text-brand-surface underline';

/**
 * Before the first ride (Figma 5417:4150, 5417:4216): what Para records and does with it, the two
 * free choices, and at the foot, in view while the text scrolls, the tick Agree needs. Nothing is
 * ticked beforehand. The phone's Back is "Not now".
 */
export function ConsentText({
  onAgree,
  onRefuse,
  policyUrl = PRIVACY_POLICY_URL,
}: ConsentTextProps) {
  const headingRef = useFocusHeading();
  const tickRef = useRef<HTMLInputElement>(null);
  const problemId = useId();
  const choicesId = useId();
  const [isAdult, setIsAdult] = useState(false);
  const [maySell, setMaySell] = useState(false);
  const [mayTrain, setMayTrain] = useState(false);
  const [problem, setProblem] = useState<keyof typeof CONSENT_PROBLEMS | null>(null);
  useBackLayer(true, () => onRefuse('not-now'));

  const handleAgree = () => {
    if (!isAdult) {
      setProblem('notTicked');
      tickRef.current?.focus();
      return;
    }
    try {
      onAgree({ maySell, mayTrain });
    } catch (error) {
      console.warn('The phone could not keep the consent.', error);
      setProblem('notKept');
    }
  };

  const { sections, choices } = CONSENT_TEXT;
  return (
    <section
      aria-labelledby="consent-heading"
      className="absolute inset-0 z-20 flex flex-col overflow-y-auto bg-surface font-sn-pro text-content-primary"
    >
      <div className="flex min-h-48 flex-1 flex-col gap-3 overflow-y-auto px-5 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-3">
        <h1
          id="consent-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl/8 font-bold outline-none"
        >
          {CONSENT_TEXT.title}
        </h1>
        <p className="text-sm/5 text-content-tertiary">{CONSENT_TEXT.intro}</p>
        {sections.map(({ title, text }) => (
          <div key={title} className="flex flex-col gap-0.5 text-sm/5">
            <h2 className="font-bold">{title}</h2>
            <p className="text-content-secondary">{text}</p>
          </div>
        ))}
        {policyUrl !== null && (
          <a href={policyUrl} target="_blank" rel="noreferrer" className={cn('w-fit', UNDERLINED)}>
            {CONSENT_TEXT.policyLink}
          </a>
        )}
        <div role="group" aria-labelledby={choicesId} className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5 text-sm/5">
            <h2 id={choicesId} className="font-bold">
              {choices.title}
            </h2>
            <p className="text-content-secondary">{choices.text}</p>
          </div>
          <Checkbox
            label={choices.maySell}
            checked={maySell}
            onChange={(event) => setMaySell(event.target.checked)}
          />
          <Checkbox
            label={choices.mayTrain}
            checked={mayTrain}
            onChange={(event) => setMayTrain(event.target.checked)}
          />
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-2.5 px-5 pt-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-bottom-sheet-top-shadow">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
          <Checkbox
            ref={tickRef}
            label={CONSENT_TEXT.isAdult}
            checked={isAdult}
            required
            aria-describedby={problem === 'notTicked' ? problemId : undefined}
            onChange={(event) => {
              setIsAdult(event.target.checked);
              setProblem(null);
            }}
          />
          <button type="button" className={UNDERLINED} onClick={() => onRefuse('under-18')}>
            {CONSENT_TEXT.isUnderAge}
          </button>
        </div>
        {problem && (
          <div role="alert">
            <FieldError id={problemId} message={CONSENT_PROBLEMS[problem]} />
          </div>
        )}
        {/* Faded until the tick, as Figma draws it, but never deaf: pressed, it says what is missing. */}
        <div className={cn('flex flex-col', !isAdult && 'opacity-60')}>
          <Button
            variant="primary"
            label={CONSENT_TEXT.agree}
            aria-disabled={!isAdult}
            onClick={handleAgree}
          />
        </div>
        <Button
          variant="secondary"
          label={CONSENT_TEXT.notNow}
          onClick={() => onRefuse('not-now')}
        />
      </div>
    </section>
  );
}
