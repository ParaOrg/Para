import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

interface LocatorInUseProps {
  /** The page works from the commuter's place; false: from elsewhere (the map's middle in sight). */
  isInUse: boolean;
  /** The overlay at the fix (LocatorIndicatorOverlay). */
  children: ReactNode;
}

/**
 * The commuter's dot as the page uses it: as drawn while the page works from their place, faded
 * and grey while it works from elsewhere, its moods, gaze and accuracy circle going on underneath.
 * A placeholder look until the owner designs one. Its own size is none, as the overlay's is.
 */
export function LocatorInUse({ isInUse, children }: LocatorInUseProps) {
  return (
    <div
      data-in-use={isInUse}
      className={cn(
        'size-0 transition-[opacity,filter] duration-gentle ease-move motion-reduce:transition-none',
        !isInUse && 'opacity-50 grayscale',
      )}
    >
      {children}
    </div>
  );
}
