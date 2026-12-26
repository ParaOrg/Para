import { useRef, useState, type ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

import type { DrawStep } from './draw-step';
import { FoldTab } from '../common/fold-tab';
import { SheetGrip } from '../common/sheet-grip';
import { useDrawRoom } from '../common/use-draw-room';
import { useFold } from '../common/use-fold';

interface RouteFormFrameProps {
  step: DrawStep;
  /** A phone, where the panel is a sheet along the foot. */
  isPhone: boolean;
  children: ReactNode;
}

/** 16 under the bar and in from the edge on a computer, 12 on a tablet; as tall as it needs. */
const FLOATING =
  'absolute top-[calc(3.75rem+env(safe-area-inset-top))] left-3 z-10 flex w-(--draw-panel-width) bar-wide:top-[calc(4.25rem+env(safe-area-inset-top))] lg:top-[calc(4.5rem+env(safe-area-inset-top))] lg:left-4 ' +
  'max-h-[calc(100%-4.5rem-env(safe-area-inset-top)-max(0.75rem,env(safe-area-inset-bottom)))] lg:max-h-[calc(100%-5.5rem-env(safe-area-inset-top))]';
const FLOATING_CARD =
  'flex min-h-0 w-full flex-col overflow-clip rounded-2xl bg-para-surface-raised font-sn-pro text-para-text-primary shadow-large';

/**
 * What holds a route's form on a phone: low enough to see its line by, or, by its grip or for the
 * list of places an end is picked from, most of the screen.
 */
const SHEET = 'group/sheet absolute inset-x-0 bottom-0 z-30 flex';
const SHEET_HEIGHT = {
  drawing: 'max-h-[min(24rem,55%)]',
  low: 'max-h-[60%]',
  tall: 'max-h-[calc(100%-5.5rem-env(safe-area-inset-top))]',
};
const TALL_LIST =
  'has-[[data-needs-room]]:h-[calc(100%-5.5rem-env(safe-area-inset-top))] has-[[data-needs-room]]:max-h-none';
const SHEET_CARD =
  'flex min-h-0 w-full flex-col rounded-t-3xl bg-para-surface-raised font-sn-pro text-para-text-primary shadow-large';

/**
 * What holds a route's form while it is drawn (the studio's Figma, D1 and E1): a panel floating
 * over the map's left, which a tab at its edge folds away; on a phone a sheet along the map's foot,
 * the line in sight over it. One frame for both steps, so that what was typed is kept from one to
 * the next and as the window changes. It stands before the map in the page, as it is read, and is
 * no dialog: the map beside it stays live, so it traps no focus.
 */
export function RouteFormFrame({ step, isPhone, children }: RouteFormFrameProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const { isFolded, topPx, tabRef, fold, unfold } = useFold(step);
  const [isTall, setIsTall] = useState(false);
  useDrawRoom(frameRef, isPhone ? 'foot' : 'left');

  const height = SHEET_HEIGHT[step === 'drawing' ? 'drawing' : isTall ? 'tall' : 'low'];
  return (
    <div
      ref={frameRef}
      data-fold-host
      data-testid={isPhone ? undefined : 'sidebar'}
      className={isPhone ? cn(SHEET, height, TALL_LIST) : cn(FLOATING, isFolded && 'left-0! w-0!')}
    >
      <div hidden={isFolded} className={isPhone ? SHEET_CARD : FLOATING_CARD}>
        {isPhone && step === 'details' && (
          <div className="shrink-0 group-has-[[data-needs-room]]/sheet:pointer-events-none group-has-[[data-needs-room]]/sheet:invisible">
            <SheetGrip isTall={isTall} onTallChange={setIsTall} />
          </div>
        )}
        {children}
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
