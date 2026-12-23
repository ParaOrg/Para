import { useEffect, type Ref } from 'react';

import { BottomSheet, type SheetHeight } from '@/shared/ui/bottom-sheet';

import { GoHereActionRow } from './go-here-action-row';
import { GoHereStepList } from './go-here-step-list';
import { goHereSteps, type GoHereWay } from './go-here-steps';
import { OpenInMapsLink } from './open-in-maps-link';
import type { OptionStops } from './option-fare';
import { signboardWords } from './option-words';
import type { TripSheet } from './timeline-route-detail-card';
import { farePesos } from './trip-fare';
import { useOptionFare, type LoadLine } from './use-option-fare';
import { VehicleIcon } from './vehicle-icon';
import { hotspotLabel } from '../model/hotspots';
import { vehicleOf } from '../model/vehicles';
import { CrossIcon } from '../search/cross-icon';

export interface GoHereTripProps {
  way: GoHereWay;
  /** What its row's fare is worked out from (useOptionFare): the same here. */
  stops: OptionStops;
  loadLine: LoadLine;
  isDiscounted: boolean;
  /** The sheet as every public trip's: under the back button, never pulled shut (tripSheet). */
  sheet: TripSheet;
  height?: SheetHeight;
  /** The dock the card sits in, for the map to keep clear of it. */
  dockRef?: Ref<HTMLDivElement>;
  /** "Other routes for this ride" and Escape: back to the list, as the back button and Back go. */
  onBack: () => void;
  /** "Re-plan from here": the list again, from where the commuter is now. */
  onReplan: () => void;
  /** ✕: Go here closed too, back to the place's card. */
  onClose: () => void;
  /** The card is on the page: the camera takes in the whole trip, clear of it. */
  onShown: () => void;
}

/**
 * A way of Go here's, opened (Figma frame 11, 5392:3705): what it is, its signboard and fare, and
 * the three steps there, with the walk to board handed to the phone's own maps app; then the way
 * back to the other ways, and a new plan from where the commuter is by now; the last is left out on
 * a way back to where they were, which has no name to plan to. The signboard is left out where Para
 * has none, the fare until the full line is read, and for good where it cannot be. A phone's sheet;
 * from `@float:` docked as every trip is.
 */
export function GoHereTrip({
  way,
  stops,
  loadLine,
  isDiscounted,
  sheet,
  height,
  dockRef,
  onBack,
  onReplan,
  onClose,
  onShown,
}: GoHereTripProps) {
  const { option, title, start } = way;
  const { direction, boardAt } = option;
  const vehicle = vehicleOf(direction);
  const fare = useOptionFare(option, stops, loadLine);
  const facts = [signboardWords(direction), fare && farePesos(fare, isDiscounted)];
  const factsLine = facts.filter(Boolean).join(' · ');
  useEffect(() => {
    onShown();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as the card opens: after that the camera is the commuter's
  }, []);
  return (
    <BottomSheet
      ref={dockRef}
      testId="card"
      label={title}
      onClose={onBack}
      height={height}
      floats="dock"
      shape={sheet.shape}
      closesOnPull={sheet.closesOnPull}
      fits
      handle="hidden"
      header={
        <div className="flex flex-col rounded-t-2xl bg-bg-surface shadow-bottom-sheet-top-shadow @float:rounded-none @float:shadow-none">
          {/* SheetGrabber (5385:2714): drawn only; the sheet's own handle is the keyboard's. */}
          <div aria-hidden className="flex justify-center pt-2 pb-1 @float:hidden">
            <span className="h-1.25 w-9 rounded-full bg-stroke-secondary" />
          </div>
          <div className="flex items-start gap-3 px-4 pb-2">
            <span aria-hidden className="size-7 shrink-0 text-text-primary *:size-full">
              {vehicle && <VehicleIcon vehicle={vehicle} />}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 wrap-break-word">
              <h2 className="text-base-lower font-semibold text-text-primary">{title}</h2>
              {factsLine && <p className="text-sm/5 text-text-secondary">{factsLine}</p>}
            </div>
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
      <div data-testid="go-here-trip" className="pb-3">
        <GoHereStepList steps={goHereSteps(way)} />
        <div className="px-4 py-2">
          <OpenInMapsLink
            from={start}
            to={boardAt.point.coordinates}
            toName={hotspotLabel(boardAt)}
          />
        </div>
        <GoHereActionRow label="Other routes for this ride" onPress={onBack} />
        {!way.isToYou && <GoHereActionRow label="Re-plan from here" onPress={onReplan} />}
      </div>
    </BottomSheet>
  );
}
