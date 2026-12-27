import { ChevronDownIcon } from '@/design-system/primitives/field-icons';

import { pillClasses } from './filter-pill-look';

interface FilterPillButtonProps {
  /** What it narrows by, to a screen reader. */
  label: string;
  choice: string;
  isNarrowed: boolean;
  onClick: () => void;
}

/** A filter's pill on a phone: it opens the sheet all of them are in. */
export function FilterPillButton({ label, choice, isNarrowed, onClick }: FilterPillButtonProps) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onClick}
      className={pillClasses(isNarrowed)}
    >
      <span className="sr-only">{label}: </span>
      {choice}
      <span aria-hidden className="size-3.5 *:size-full">
        <ChevronDownIcon />
      </span>
    </button>
  );
}
