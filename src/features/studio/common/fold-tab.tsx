import type { Ref } from 'react';

import { ChevronLeftIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

interface FoldTabProps {
  ref?: Ref<HTMLButtonElement>;
  /** The panel is away: the tab waits at the map's edge, `topPx` down, to bring it back. */
  isFolded: boolean;
  topPx?: number;
  onPress: () => void;
}

/**
 * The tab at the right edge of a panel over the map (Figma 50:223), which folds the panel away and
 * brings it back. Not on a phone, where the panel is a sheet and is pulled down instead.
 */
export function FoldTab({ ref, isFolded, topPx, onPress }: FoldTabProps) {
  const label = isFolded ? 'Show the panel' : 'Fold the panel away';
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      onClick={onPress}
      style={isFolded ? { top: topPx } : undefined}
      className={cn(
        'absolute z-10 hidden h-14 w-6 items-center justify-center rounded-r-lg bg-para-surface-default text-para-icon-primary shadow-sm hover:bg-para-surface-hover @wide:flex',
        isFolded ? 'left-0' : 'top-1/2 left-full -translate-y-1/2',
      )}
    >
      <span aria-hidden className={cn('size-4 *:size-full', isFolded && 'rotate-180')}>
        <ChevronLeftIcon />
      </span>
    </button>
  );
}
