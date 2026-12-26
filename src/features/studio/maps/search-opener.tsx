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
 * The magnifier the Studio bar's search folds into (Figma 5301:3693, the IconButton set's
 * Secondary at Small, which the code's set does not draw yet): on a phone beside the account, on
 * a computer after "Para Studio" while the room the bar leaves the search (`search`) is under 240.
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
        'size-8 shrink-0 rounded-xl bg-para-surface-sunken p-1.5 text-content-primary outline-none *:size-full focus-visible:ring-2 focus-visible:ring-para-border-focus',
        // On a phone 8 from the account, which the bar sets 12 from what comes before it.
        isSpread
          ? 'hidden'
          : '-mr-1 block @bar-wide/bar:mr-0 @bar-wide/bar:@bar-search/search:hidden',
      )}
    >
      <MagnifierIcon />
    </button>
  );
}
