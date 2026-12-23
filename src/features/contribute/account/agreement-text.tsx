import { useId, useState } from 'react';

import { ConsentSections } from '../consent/consent-sections';
import { CONSENT_TEXT, PRIVACY_POLICY_URL } from '../consent/consent-words';
import { AGREEMENT_WORDS } from '../consent/withdrawal-words';

interface AgreementTextProps {
  policyUrl?: string | null;
}

const UNDERLINED = 'w-fit text-left text-base/6 font-semibold text-brand-surface underline';

/** "Read what you agreed to", which opens the consent step's text in place, and the policy's link. */
export function AgreementText({ policyUrl = PRIVACY_POLICY_URL }: AgreementTextProps) {
  const [isOpen, setIsOpen] = useState(false);
  const textId = useId();
  return (
    <>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={isOpen ? textId : undefined}
        className={UNDERLINED}
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? AGREEMENT_WORDS.hideText : AGREEMENT_WORDS.readText}
      </button>
      {isOpen && (
        <div id={textId} className="flex flex-col gap-3">
          <ConsentSections />
        </div>
      )}
      {policyUrl !== null && (
        <a href={policyUrl} target="_blank" rel="noreferrer" className={UNDERLINED}>
          {CONSENT_TEXT.policyLink}
        </a>
      )}
    </>
  );
}
