import { Button } from '@/design-system/primitives/button';
import { ButtonLink } from '@/design-system/primitives/button-link';
import { useFocusHeading } from '@/shared/hooks/use-focus-heading';

import { CONSENT_CARDS, ridesWaitingWords } from './consent-words';
import type { ConsentCardName } from './use-consent-view';
import { useHeightVar } from '../common/use-height-var';
import { TOOLBAR_FOOT, TOOLBAR_ROOM } from '../toolbar/toolbar-place';

interface ConsentCardProps {
  name: ConsentCardName;
  /** Recordings on this phone not sent yet, which wait for the answer. */
  waitingCount: number;
  /** Where the map is, or null where it is not on show: then nothing leads there. */
  mapHref: string | null;
  onReadAgain: () => void;
}

/**
 * Record after "Not now" (Figma 5417:4278), "I'm under 18" (5417:4330) or a withdrawal (5425:3868):
 * a card over the live map in Start tracking's place, 16 in and 16 over the toolbar, which stays in
 * reach.
 */
export function ConsentCard({ name, waitingCount, mapHref, onReadAgain }: ConsentCardProps) {
  const headingRef = useFocusHeading();
  const stackRef = useHeightVar('--stack-room');
  const { title, text, back } = CONSENT_CARDS[name];
  // After a withdrawal the card has the one way on, as Figma draws it.
  const toMap = mapHref !== null &&
    name !== 'withdrawn' && { href: mapHref, label: CONSENT_CARDS.goToMap };
  return (
    <section
      ref={stackRef}
      aria-labelledby="consent-card-heading"
      className={`pointer-events-none absolute inset-x-0 bottom-0 z-10 flex max-h-dvh flex-col gap-4 px-4 ${TOOLBAR_FOOT}`}
    >
      <div className="pointer-events-auto flex min-h-0 flex-col gap-3 overflow-y-auto rounded-3xl bg-surface p-5 font-sn-pro shadow-large">
        <h1
          id="consent-card-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-xl/7 font-bold text-content-primary outline-none"
        >
          {title}
        </h1>
        <p className="text-base/6 text-content-secondary">{text}</p>
        {waitingCount > 0 && (
          <p className="text-base/6 text-content-secondary">{ridesWaitingWords(waitingCount)}</p>
        )}
        <div className="flex flex-col gap-2 pt-1">
          {/* First, the way on the person most likely wants: the text again, or for a minor the map. */}
          {name === 'under-18' ? (
            <>
              {toMap && <ButtonLink variant="primary" {...toMap} />}
              <Button variant="secondary" label={back} onClick={onReadAgain} />
            </>
          ) : (
            <>
              <Button variant="primary" label={back} onClick={onReadAgain} />
              {toMap && <ButtonLink variant="secondary" {...toMap} />}
            </>
          )}
        </div>
      </div>
      <div aria-hidden className={TOOLBAR_ROOM} />
    </section>
  );
}
