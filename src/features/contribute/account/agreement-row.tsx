import { standingLine } from './standing-line';
import type { ConsentFacts } from '../consent/consent-facts';
import { AGREEMENT_TITLE } from '../consent/withdrawal-words';

import './account-icons.css';

interface AgreementRowProps {
  facts: ConsentFacts;
  onOpen: () => void;
}

/** Account settings' way into Your agreement (Figma 5425:3525), with where the account stands. */
export function AgreementRow({ facts, onOpen }: AgreementRowProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="mt-2.5 flex w-full items-center gap-3 rounded-xl bg-surface-secondary p-3.5 text-left"
    >
      <span aria-hidden className="account-icon account-icon-terms size-6 shrink-0" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-base/6 font-semibold">{AGREEMENT_TITLE}</span>
        <span className="text-sm/5 text-content-tertiary">{standingLine(facts)}</span>
      </span>
      <span aria-hidden className="account-icon account-icon-chevron-right size-5 shrink-0" />
    </button>
  );
}
