import type { Ref } from 'react';

import { MagnifierIcon } from '@/features/routes/search/magnifier-icon';
import { cn } from '@/shared/utils/cn';

interface SearchOpenerProps {
  ref: Ref<HTMLButtonElement>;
  /** The field is spread across the bar: the magnifier gives way to it. */
  isSpread: boolean;
  onOpen: () => void;
}

/**
 * The magnifier the Studio bar's search folds into, beside the account (Figma 66:5018 and
 * 66:6527): on a phone, a tablet, and a window with no room for the field beside the view switch.
 */
export function SearchOpener({ ref, isSpread, onOpen }: SearchOpenerProps) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label="Search places"
      title="Search places"
      onClick={onOpen}
      className={cn(
        'size-11 shrink-0 rounded-lg p-3 text-para-icon-primary outline-none *:size-full hover:bg-para-surface-hover focus-visible:ring-2 focus-visible:ring-para-border-focus active:bg-para-surface-pressed',
        isSpread ? 'hidden' : 'block @bar-search/bar:hidden',
      )}
    >
      <MagnifierIcon />
    </button>
  );
}
