import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type Ref } from 'react';

import { Button } from '@/design-system/primitives/button';
import { BottomSheet, type SheetHeight } from '@/shared/ui/bottom-sheet';

import { EntrancesWhenMarked } from './entrances-when-marked';
import { PlaceCardRoutesNear } from './place-card-routes-near';
import { ROUTE_SHEET_SHAPE } from './route-sheet-shape';
import type { Hotspot } from '../model/hotspots';
import { CrossIcon } from '../search/cross-icon';
import type { NearRoute, PlaceNear } from '../search/place-near';

interface PlaceCardProps {
  name: string;
  /** Its kind and area: "University · Sampaloc, Manila". */
  detail: string;
  /** Its own stations with their entrances marked, listed under "Go here"; none for any other place. */
  stations?: readonly Hotspot[];
  /** The hintuans near it with their routes, in order; null while they can't be told yet. */
  near: readonly PlaceNear[] | null;
  /**
   * "Go here" pressed: every one-ride way there. None where it cannot be answered yet, the map's
   * routes not in, and no button then.
   */
  onGoHere?: () => void;
  /** Kept but not shown, behind Go here: its button has the focus again as the card comes back. */
  isHidden?: boolean;
  /** A route's name pressed: its cards. */
  onRoute: (route: NearRoute) => void;
  /** The file a street's or an area's hintuans need didn't load: asks for it again. */
  onRetry?: () => void;
  /** Puts the focus on the card, as "Try again" goes. */
  onFocusCard: () => void;
  /** ✕, Escape or a pull down: back to the results, and whether from the keyboard. */
  onBack: (isFromKeyboard: boolean) => void;
  /** Its height, kept by the page as every card's is (BottomSheet). */
  height?: SheetHeight;
  ref?: Ref<HTMLDivElement>;
}

/**
 * The one card for any place picked in search (Figma frame 6, 5390:3253): a hintuan, a station, a
 * landmark, an area or a street. Its name, the card's heading and what the map's pin says; its
 * kind and area; ✕ back to the results; "Go here"; a station's entrances; and the Para routes near it. A phone's sheet with the
 * search's own grabber; from `@float:` docked under the panel's field (frame 12).
 */
export function PlaceCard({
  name,
  detail,
  stations = [],
  near,
  onGoHere,
  isHidden = false,
  onRoute,
  onRetry,
  onFocusCard,
  onBack,
  height,
  ref,
}: PlaceCardProps) {
  const goHereFrom = useRef<HTMLElement | null>(null);
  // After the sheet's own focus (useDialogFocus), which runs first as its child's.
  useEffect(() => {
    if (isHidden) return;
    goHereFrom.current?.focus({ preventScroll: true });
    goHereFrom.current = null;
  }, [isHidden]);
  const handleGoHere = (event: MouseEvent<HTMLButtonElement>) => {
    goHereFrom.current = event.currentTarget;
    onGoHere?.();
  };
  // From the keyboard, a click has no pointer: `detail` is 0.
  const handleBack = (event: MouseEvent<HTMLButtonElement>) => onBack(event.detail === 0);
  // Taken before the sheet's own Escape, which can't tell a key from a pull down.
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    onBack(true);
  };
  return (
    <div role="presentation" className="contents" onKeyDown={handleKeyDown}>
      <BottomSheet
        ref={ref}
        testId="card"
        label={name}
        onClose={() => onBack(false)}
        hidden={isHidden}
        height={height}
        floats="dock"
        shape={ROUTE_SHEET_SHAPE}
        fits
        handle="hidden"
        header={
          <div className="flex flex-col rounded-t-2xl bg-bg-surface shadow-bottom-sheet-top-shadow @float:rounded-none @float:shadow-none">
            {/* SheetGrabber (5385:2714): drawn only; the sheet's own handle is the keyboard's. */}
            <div aria-hidden className="flex justify-center pt-2 pb-1 @float:hidden">
              <span className="h-1.25 w-9 rounded-full bg-stroke-secondary" />
            </div>
            <div className="flex items-start gap-3 px-4 pb-3">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <h2 className="text-xl/7 font-bold wrap-break-word text-text-primary">{name}</h2>
                <p className="text-sm/5 text-text-secondary">{detail}</p>
              </div>
              <button
                type="button"
                aria-label="Back to Results"
                title="Back to Results"
                onClick={handleBack}
                className="size-8 shrink-0 rounded-full bg-surface-secondary p-1.5 text-text-primary outline-none *:size-full focus-visible:ring-2 focus-visible:ring-brand-surface"
              >
                <CrossIcon />
              </button>
            </div>
          </div>
        }
      >
        {onGoHere && (
          <div className="flex flex-col px-4 pb-4">
            <Button variant="primary" label="Go here" onClick={handleGoHere} />
          </div>
        )}
        <EntrancesWhenMarked stations={stations} trip={null}>
          {near && (
            <PlaceCardRoutesNear
              near={near}
              onRoute={onRoute}
              onRetry={onRetry}
              onFocusCard={onFocusCard}
            />
          )}
        </EntrancesWhenMarked>
      </BottomSheet>
    </div>
  );
}
