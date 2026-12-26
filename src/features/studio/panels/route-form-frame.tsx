import { useRef, useState, type ReactNode } from 'react';

import { ChevronDownIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import type { DrawStep } from './draw-step';
import { OVERLAY, PANEL } from './sheet';
import { useDrawRoom } from '../common/use-draw-room';

interface RouteFormFrameProps {
  step: DrawStep;
  /** A phone, where the panel is a sheet along the foot and the details cover the map. */
  isPhone: boolean;
  /** A phone's card of the selected points stands over the sheet: out of reach until it goes. */
  isUnderCard?: boolean;
  children: ReactNode;
}

/** 16 under the bar and in from the edge on a computer, 12 on a tablet; as tall as it needs. */
const FLOATING =
  'absolute top-[calc(3.75rem+env(safe-area-inset-top))] left-3 z-10 flex w-(--draw-panel-width) bar-wide:top-[calc(4.25rem+env(safe-area-inset-top))] lg:top-[calc(4.5rem+env(safe-area-inset-top))] lg:left-4 ' +
  'max-h-[calc(100%-4.5rem-env(safe-area-inset-top)-max(0.75rem,env(safe-area-inset-bottom)))] lg:max-h-[calc(100%-5.5rem-env(safe-area-inset-top))]';
const FLOATING_CARD =
  'flex min-h-0 w-full flex-col overflow-clip rounded-2xl bg-para-surface-raised font-sn-pro text-para-text-primary shadow-large';

const SHEET = 'absolute inset-x-0 bottom-0 z-30 flex max-h-[min(24rem,55%)]';
const SHEET_CARD =
  'flex min-h-0 w-full flex-col rounded-t-3xl bg-para-surface-raised font-sn-pro text-para-text-primary shadow-large';

/**
 * What holds a route's form while it is drawn (the studio's Figma, D1): a panel floating over the
 * map's left, which a tab at its edge folds away; on a phone a sheet along the map's foot, and the
 * details over the whole screen. One frame for all three, so that what was typed is kept from a
 * step to the next and as the window changes. It stands before the map in the page, as it is read,
 * and is no dialog: the map beside it stays live, so it traps no focus.
 */
export function RouteFormFrame({
  step,
  isPhone,
  isUnderCard = false,
  children,
}: RouteFormFrameProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const tabRef = useRef<HTMLButtonElement>(null);
  /** The step folded away at, and how far down its tab stood: the other step opens unfolded. */
  const [folded, setFolded] = useState<{ step: DrawStep; tabTop: number } | null>(null);
  const isFolded = !isPhone && folded?.step === step;
  const isOverMap = isPhone && step === 'details';
  useDrawRoom(frameRef, isOverMap ? null : isPhone ? 'foot' : 'left');

  const handleFold = () =>
    setFolded(isFolded ? null : { step, tabTop: tabRef.current?.offsetTop ?? 0 });

  return (
    <div
      ref={frameRef}
      data-testid={isPhone ? undefined : 'sidebar'}
      inert={isUnderCard}
      className={isOverMap ? OVERLAY : isPhone ? SHEET : cn(FLOATING, isFolded && 'left-0! w-0!')}
    >
      <div hidden={isFolded} className={isOverMap ? PANEL : isPhone ? SHEET_CARD : FLOATING_CARD}>
        {children}
      </div>
      {!isPhone && (
        <button
          ref={tabRef}
          type="button"
          onClick={handleFold}
          aria-expanded={!isFolded}
          aria-label={isFolded ? 'Show the panel' : 'Fold the panel away'}
          title={isFolded ? 'Show the panel' : 'Fold the panel away'}
          className="absolute top-1/2 left-full flex h-14 w-6 -translate-y-1/2 items-center justify-center rounded-r-lg bg-para-surface-raised text-para-icon-primary shadow-large outline-none [clip-path:inset(-1rem_-1rem_-1rem_0)] hover:bg-para-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-para-border-focus"
          style={isFolded ? { top: folded.tabTop } : undefined}
        >
          <span
            aria-hidden
            className={cn('size-4 *:size-full', isFolded ? '-rotate-90' : 'rotate-90')}
          >
            <ChevronDownIcon />
          </span>
        </button>
      )}
    </div>
  );
}
