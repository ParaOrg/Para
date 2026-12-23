import { Suspense, useEffect, useRef, useState, type MouseEvent } from 'react';

import { retryingLazy } from '@/shared/lib/retrying-lazy';
import { BottomSheet, type SheetHeight } from '@/shared/ui/bottom-sheet';
import { retryingImport } from '@/shared/utils/retrying-import';

import type { GoHereBodyProps } from './go-here-body';
import { ROUTE_SHEET_SHAPE } from './route-sheet-shape';
import { STILL_LOADING } from './still-loading';
import { CrossIcon } from '../search/cross-icon';

// What Go here says under its heading, with the options' search and their fares: a chunk of its
// own, fetched on the first "Go here" and precached with the rest of the public page. The sheet is
// up at once either way; a fetch that fails says so in it and is asked for again.
const GoHereBody = retryingLazy(
  () => retryingImport(() => import('./go-here-body'))().then((module) => module.GoHereBody),
  STILL_LOADING,
);

/** How long the body may take before the sheet says it is slow: most come sooner, and say nothing. */
const SLOW_AFTER_MS = 2000;

/** Nothing at first, so a quick fetch flashes no words, then that it is still loading. */
function SlowLine() {
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setIsSlow(true), SLOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return isSlow && STILL_LOADING;
}

interface GoHereSheetProps extends Pick<GoHereBodyProps, 'place' | 'from' | 'page' | 'aloudAt'> {
  /** Behind the trip a way opened: kept as it was left, for the trip's way back. */
  isHidden: boolean;
  /** ✕, Escape or a pull down: back to the place's card. */
  onClose: () => void;
  /** Its height, kept by the page as every card's is (BottomSheet). */
  height?: SheetHeight;
}

/**
 * "Go here", over the map in the place card's stead (Figma frame 8, 5386:3034): every way there on
 * one ride. The focus goes to its heading as it opens, and back to the way a trip was opened from
 * as that trip is left. A phone's sheet; from `@float:` docked as the place's card is.
 */
export function GoHereSheet({
  place,
  from,
  page,
  aloudAt,
  isHidden,
  onClose,
  height,
}: GoHereSheetProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const openedFrom = useRef<HTMLElement | null>(null);
  const focusHeading = () => heading.current?.focus({ preventScroll: true });
  // After the sheet's own focus (useDialogFocus), which runs first as its child's.
  useEffect(() => {
    if (isHidden) return;
    const way = openedFrom.current;
    openedFrom.current = null;
    (way?.isConnected ? way : heading.current)?.focus({ preventScroll: true });
  }, [isHidden]);
  const handleClick = (event: MouseEvent) => {
    const { target } = event;
    openedFrom.current = target instanceof Element ? target.closest('button') : null;
  };
  return (
    <BottomSheet
      testId="card"
      label="Go here"
      onClose={onClose}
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
          <div className="flex items-center gap-3 px-4 pb-3">
            <h2
              ref={heading}
              tabIndex={-1}
              className="min-w-0 flex-1 text-xl/7 font-bold text-text-primary outline-none"
            >
              Go here
            </h2>
            <button
              type="button"
              aria-label="Close Go here"
              title="Close Go here"
              onClick={onClose}
              className="size-8 shrink-0 rounded-full bg-surface-secondary p-1.5 text-text-primary outline-none *:size-full focus-visible:ring-2 focus-visible:ring-brand-surface"
            >
              <CrossIcon />
            </button>
          </div>
        </div>
      }
    >
      <div role="presentation" onClickCapture={handleClick}>
        <Suspense fallback={<SlowLine />}>
          <GoHereBody
            place={place}
            from={from}
            page={page}
            aloudAt={aloudAt}
            onFocusHeading={focusHeading}
          />
        </Suspense>
      </div>
    </BottomSheet>
  );
}
