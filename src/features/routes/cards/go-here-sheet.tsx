import { useEffect, useRef, type KeyboardEvent, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';

import { BottomSheet, type SheetHeight } from '@/shared/ui/bottom-sheet';

import { GoHerePlan, type GoHerePlanProps } from './go-here-plan';
import { ROUTE_SHEET_SHAPE } from './route-sheet-shape';
import { StartFromAsk } from './start-from-ask';
import { CrossIcon } from '../search/cross-icon';
import { FINDING_YOU, type StartLocation } from '../search/start-location';

/** Where Go here starts from, and what answers its question with location off. */
export interface GoHereStart extends StartLocation {
  /** Asking whether to start from where they are; a start searched for; or the commuter located. */
  step: 'ask' | 'search' | 'known';
  /** Where the commuter was as "Go here" was pressed, or as location came on; null until then. */
  from: GoHerePlanProps['from'];
  /** "Pick a start instead". */
  onPickStart: () => void;
}

interface GoHereSheetProps extends Omit<GoHerePlanProps, 'from' | 'location' | 'onFocusHeading'> {
  start: GoHereStart;
  /** Behind the trip a way opened: kept as it was left, for the trip's way back. */
  isHidden: boolean;
  /** ✕, Escape or a pull down: back to the place's card. */
  onClose: () => void;
  /** Its height, kept by the page as every card's is (BottomSheet). */
  height?: SheetHeight;
}

/**
 * "Go here", over the map in the place card's stead (Figma frame 8, 5386:3034): every way there on
 * one ride; with location off, first where to start from (StartFromAsk, frame 9a, which draws no
 * title and no ✕). The focus goes to its heading as it opens, or to the start's field, and back to
 * the way a trip was opened from as that trip is left. A phone's sheet; from `@float:` docked as
 * the place's card is.
 */
export function GoHereSheet({ start, isHidden, onClose, height, ...plan }: GoHereSheetProps) {
  const { step, from, isFinding, onTurnOn, onPickStart } = start;
  const { aloudAt } = plan;
  const heading = useRef<HTMLHeadingElement>(null);
  const openedFrom = useRef<HTMLElement | null>(null);
  const focusHeading = () => heading.current?.focus({ preventScroll: true });
  // After the sheet's own focus (useDialogFocus), which runs first as its child's.
  useEffect(() => {
    if (isHidden) return;
    const way = openedFrom.current;
    openedFrom.current = null;
    if (way?.isConnected) way.focus({ preventScroll: true });
    // The start's field takes it for itself (FromSearch).
    else if (step !== 'search') heading.current?.focus({ preventScroll: true });
  }, [isHidden, step]);
  // A plan made again from a sharper place may leave out the row the focus was on.
  useEffect(() => {
    if (isHidden || document.activeElement !== document.body) return;
    heading.current?.focus({ preventScroll: true });
  }, [isHidden, from]);
  const handleClick = (event: MouseEvent) => {
    const { target } = event;
    openedFrom.current = target instanceof Element ? target.closest('button') : null;
  };
  // The question's Escape is its "Pick a start instead", taken before the sheet's own, which closes it.
  const handleKeyDown = (event: KeyboardEvent) => {
    if (step !== 'ask' || event.key !== 'Escape') return;
    event.preventDefault();
    onPickStart();
  };
  return (
    <div role="presentation" className="contents" onKeyDown={handleKeyDown}>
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
            {step !== 'ask' && (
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
            )}
          </div>
        }
      >
        <div role="presentation" onClickCapture={handleClick}>
          {isFinding && aloudAt && createPortal(FINDING_YOU, aloudAt)}
          {step === 'ask' ? (
            <StartFromAsk
              headingRef={heading}
              isFinding={isFinding}
              onTurnOn={onTurnOn}
              onPickStart={onPickStart}
            />
          ) : (
            <GoHerePlan
              {...plan}
              from={from}
              location={start}
              onFocusHeading={focusHeading}
              onClose={onClose}
            />
          )}
        </div>
      </BottomSheet>
    </div>
  );
}
