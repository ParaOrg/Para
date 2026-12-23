import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

interface BoundarySpotProps {
  /** The update card is up: on a wide map the spot stands under it. */
  isUnderUpdate: boolean;
  /** A picked area's boundary that didn't load (AreaBoundary). */
  children: ReactNode;
}

/**
 * Where the map says a picked area's boundary didn't load: in the top corners' row, between the ⓘ
 * and the map-style pill, dropped under the update card as the pill is (`--update-drop`); from @float at the top right, 12 left of the ⓘ (16 in, 28 across) and
 * centred on it, or under the update card (its 24 down and folded 76, and 12). Under an open
 * card's sheet; presses through its empty part reach the map.
 */
export function BoundarySpot({ isUnderUpdate, children }: BoundarySpotProps) {
  return (
    <div
      className={cn(
        'pointer-events-none absolute inset-x-18 z-[5] flex flex-col items-center gap-2 *:pointer-events-auto',
        'top-[calc(var(--map-safe-top,env(safe-area-inset-top))+1.5rem+var(--update-drop,0rem))]',
        '@float:inset-x-auto @float:right-[calc(3.5rem+env(safe-area-inset-right))] @float:items-end',
        isUnderUpdate
          ? '@float:top-[calc(var(--map-safe-top,env(safe-area-inset-top))+7rem)]'
          : '@float:top-[calc(var(--map-safe-top,env(safe-area-inset-top))+1.375rem)]',
      )}
    >
      {children}
    </div>
  );
}
