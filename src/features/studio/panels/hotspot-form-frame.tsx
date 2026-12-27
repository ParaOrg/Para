import { useRef, type ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

import type { BoxStep } from './box-step';
import { FoldTab } from '../common/fold-tab';
import { SheetBody } from '../common/sheet-body';
import { SheetGrip } from '../common/sheet-grip';
import { SMALL_FRAME, SmallSheetContext, useSmallSheet } from '../common/small-sheet';
import { useDrawRoom } from '../common/use-draw-room';
import { useFold } from '../common/use-fold';

interface HotspotFormFrameProps {
  step: BoxStep;
  /** A phone, where the panel is a sheet along the foot. */
  isPhone: boolean;
  /** Waiting for an entry point's tap on the map: a phone's sheet is as low as what it says of it. */
  isPlacing?: boolean;
  children: ReactNode;
}

/** 16 under the bar and in from the edge on a computer, 12 on a tablet; as tall as it needs. */
const FLOATING =
  'absolute top-[calc(3.75rem+env(safe-area-inset-top))] left-3 z-10 flex w-(--draw-panel-width) bar-wide:top-[calc(4.25rem+env(safe-area-inset-top))] lg:top-[calc(4.5rem+env(safe-area-inset-top))] lg:left-4 ' +
  'max-h-[calc(100%-4.5rem-env(safe-area-inset-top)-max(0.75rem,env(safe-area-inset-bottom)))] lg:max-h-[calc(100%-5.5rem-env(safe-area-inset-top))]';
const CARD =
  'min-h-0 w-full flex-col bg-para-surface-default font-sn-pro text-para-text-primary shadow-large';

/** What holds a hotspot's form on a phone: low enough to see its box by, or most of the screen. */
const SHEET = 'absolute inset-x-0 bottom-0 z-30 flex';
const SHEET_HEIGHT = {
  low: 'max-h-[min(24rem,50%)]',
  tall: 'max-h-[calc(100%-5.5rem-env(safe-area-inset-top))]',
};

/**
 * What holds a hotspot's form while its box is drawn (the studio's Figma, G1 to G4): a panel over
 * the map's left, which its tab folds away, and on a phone a sheet along the foot, the box in
 * sight over it. One frame for both steps, so that what was typed is kept. It stands before the map
 * in the page, as it is read, and is no dialog: the map beside it stays live, so it traps no focus.
 */
export function HotspotFormFrame({
  step,
  isPhone,
  isPlacing = false,
  children,
}: HotspotFormFrameProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const { isFolded, topPx, tabRef, fold, unfold } = useFold(step);
  useDrawRoom(frameRef, isPhone ? 'foot' : 'left');

  const canBeTall = step === 'details' && !isPlacing;
  const sheet = useSmallSheet(isPhone, canBeTall ? step : `${step}: low`);
  const height = SHEET_HEIGHT[sheet.had === 'full' && canBeTall ? 'tall' : 'low'];
  return (
    <div
      ref={frameRef}
      data-fold-host
      data-testid={isPhone ? undefined : 'sidebar'}
      className={
        isPhone
          ? cn(SHEET, sheet.isSmall ? SMALL_FRAME : height)
          : cn(FLOATING, isFolded && 'left-0! w-0!')
      }
    >
      {/* One card for both screens, or turning the screen would lose what was typed. */}
      <div
        className={cn(
          CARD,
          isPhone ? 'relative rounded-t-3xl' : 'overflow-clip rounded-2xl',
          sheet.isSmall && 'overflow-clip',
          isFolded ? 'hidden' : 'flex',
        )}
      >
        <SmallSheetContext value={sheet}>
          {isPhone && (
            <SheetBody>
              <SheetGrip hasFull={canBeTall} />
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
    </div>
  );
}
