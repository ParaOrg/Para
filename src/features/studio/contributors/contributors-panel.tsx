import { useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/shared/utils/cn';

import type { PanelPlace } from './use-panel-place';
import { FLOATING, FLOATING_AWAY } from '../common/floating-look';
import { FoldTab } from '../common/fold-tab';
import { SheetBody } from '../common/sheet-body';
import { SheetGrip } from '../common/sheet-grip';
import { SMALL_FRAME, SmallSheetContext, useSmallSheet } from '../common/small-sheet';
import { useDrawRoom } from '../common/use-draw-room';
import { useFold } from '../common/use-fold';

/** What the panel holds, which says how tall a phone's sheet is. */
type Holds = 'list' | 'recording' | 'place';

const CARD =
  'flex min-h-0 w-full flex-col bg-para-surface-raised font-sn-pro text-para-text-primary shadow-large';
/** A strip lies under the whole of a tablet's map: the panel ends above it. */
const OVER_STRIP = 'max-lg:max-h-[calc(100%-15.25rem-env(safe-area-inset-top))]';

/** A phone's sheet: half the page for a recording, more for the list, a place as tall as it needs. */
const SHEET: Record<Holds, string> = {
  list: 'h-[59%]',
  recording: 'h-[50.5%]',
  place: 'max-h-[50.5%]',
};
const TALL = 'h-[calc(100%-4.5rem-env(safe-area-inset-top))]';

interface ContributorsPanelProps {
  /** Before the map in the page, over the whole of it; null puts the panel where it is written. */
  host: HTMLElement | null;
  place: PanelPlace;
  holds: Holds;
  /** What was chosen last on the map: a small sheet opens on it, the same one again too. */
  chosen?: unknown;
  /** A strip lies along the map's foot. */
  hasStrip?: boolean;
  children: ReactNode;
}

/**
 * The Contributors map's panel (the studio's Figma, J): a card floating over the map's left, which
 * the tab at its edge folds away; on a phone a sheet along the map's foot, taller or shorter by its
 * handle. The map beside it stays live, so it traps no focus.
 */
export function ContributorsPanel({
  host,
  place: { isPhone, strip },
  holds,
  chosen = holds,
  hasStrip = false,
  children,
}: ContributorsPanelProps) {
  const frameRef = useRef<HTMLElement>(null);
  const { isFolded, topPx, tabRef, fold, unfold } = useFold(holds);
  const sheet = useSmallSheet(isPhone, chosen);
  const isTall = sheet.rest === 'full' && holds !== 'place';
  const height = isTall ? TALL : SHEET[holds];
  useDrawRoom(frameRef, isPhone ? (isTall ? null : 'foot') : 'left');
  const floating = cn(
    FLOATING,
    hasStrip && strip === 'under' && OVER_STRIP,
    isFolded && FLOATING_AWAY,
  );

  const panel = (
    <aside
      ref={frameRef}
      aria-label="Contributors"
      data-fold-host
      className={
        isPhone
          ? cn('absolute inset-x-0 bottom-0 z-30 flex', sheet.isSmall ? SMALL_FRAME : height)
          : floating
      }
    >
      <div
        hidden={isFolded}
        className={cn(
          CARD,
          isPhone ? 'relative rounded-t-3xl' : 'rounded-2xl',
          sheet.isSmall && 'overflow-clip',
        )}
      >
        <SmallSheetContext value={sheet}>
          {isPhone && (
            <SheetBody>
              <SheetGrip hasFull={holds !== 'place'} holds={holds} />
            </SheetBody>
          )}
          {children}
        </SmallSheetContext>
      </div>
      {!isPhone && (
        <FoldTab
          ref={tabRef}
          isFolded={isFolded}
          topPx={topPx}
          onPress={isFolded ? unfold : fold}
        />
      )}
    </aside>
  );
  return host ? createPortal(panel, host) : panel;
}
