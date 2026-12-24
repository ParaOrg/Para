import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { BESIDE } from '../panels/sheet';

/**
 * Under a computer's width: over the map's foot on a phone, a card at its left on a tablet, above the
 * strip along its foot.
 */
const OVER_THE_MAP =
  'absolute inset-x-0 bottom-0 z-10 flex h-[55%] flex-col overflow-hidden rounded-t-2xl bg-bg-surface font-sn-pro shadow-large sm:top-4 sm:right-auto sm:bottom-[calc(1rem+var(--map-safe-bottom,0px))] sm:left-4 sm:h-auto sm:w-96 sm:rounded-2xl';

interface ContributorsPanelProps {
  /** The left panel area, where there is room beside the map; null puts the panel over it. */
  beside: HTMLElement | null;
  children: ReactNode;
}

/** The Contributors map's panel: beside the map on a computer (5455:8343), over it on a phone. */
export function ContributorsPanel({ beside, children }: ContributorsPanelProps) {
  if (beside)
    return createPortal(
      <aside aria-label="Contributors" className={BESIDE}>
        {children}
      </aside>,
      beside,
    );
  return (
    <aside aria-label="Contributors" className={OVER_THE_MAP}>
      {children}
    </aside>
  );
}
