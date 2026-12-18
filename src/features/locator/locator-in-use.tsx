import type { ReactNode } from 'react';

import './locator.css';

interface LocatorInUseProps {
  /** The page works from the commuter's place; false: from elsewhere (the map's middle in sight). */
  isInUse: boolean;
  /** The overlay at the fix (LocatorIndicatorOverlay). */
  children: ReactNode;
}

/**
 * The commuter's dot as the page uses it: as drawn while the page works from their place; dead
 * while it works from elsewhere, grey and still with X eyes (locator.css), its accuracy circle and
 * beam as they were. A placeholder look until the owner designs one. Its own size is none, as the
 * overlay's is.
 */
export function LocatorInUse({ isInUse, children }: LocatorInUseProps) {
  return (
    <div data-in-use={isInUse} className="size-0">
      {children}
    </div>
  );
}
