import type { ReactNode } from 'react';

import { BESIDE, OVERLAY, PANEL } from './sheet';

interface SaveFrameProps {
  children: ReactNode;
}

interface SaveSheetFrameProps extends SaveFrameProps {
  /** Out of the way while the form waits for a tap on the map; what was typed stays. */
  isAside?: boolean;
}

/** A save form over the map: a card in the middle, or the whole screen on a phone. */
export function SaveSheetFrame({ children, isAside = false }: SaveSheetFrameProps) {
  return (
    <div className={isAside ? 'hidden' : OVERLAY}>
      <div className={PANEL}>{children}</div>
    </div>
  );
}

/**
 * The sidebar left of the map on a computer, a route's or a hotspot's, open the
 * whole time the line or outline is drawn. Not a dialog: the map beside it stays live, so it traps no
 * focus; the form's heading names it, and it comes before the map in the page,
 * as it is read: left to right.
 */
export function SaveBesideFrame({ children }: SaveFrameProps) {
  return (
    <div data-testid="sidebar" className={BESIDE}>
      {children}
    </div>
  );
}
