import { Activity, useState, type ReactNode } from 'react';

import { SaveSheetFrame } from './save-frames';

interface KeptSaveSheetProps {
  /** The form stands over the map; else the map is looked at, or drawn on. */
  isOpen: boolean;
  children: ReactNode;
}

/**
 * A route's form over the map, for as long as its drawing lasts: made at the first Done, and only
 * put out of sight when a point of its list, or Show on route, goes back to the map. What was
 * typed is there again at the next Done.
 */
export function KeptSaveSheet({ isOpen, children }: KeptSaveSheetProps) {
  const [isMade, setIsMade] = useState(isOpen);
  if (isOpen && !isMade) setIsMade(true);
  if (!isMade) return null;
  return (
    <Activity mode={isOpen ? 'visible' : 'hidden'}>
      <SaveSheetFrame>{children}</SaveSheetFrame>
    </Activity>
  );
}
