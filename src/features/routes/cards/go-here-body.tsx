import { createPortal } from 'react-dom';

import type { LngLat } from '@/shared/utils/geo';

import { FromToBox } from './from-to-box';
import { GoHereNone } from './go-here-none';
import { GoHereOptions } from './go-here-options';
import { optionPicks, type OptionPicks, type OptionStops } from './option-fare';
import { useGoHere } from './use-go-here';
import type { LoadLine } from './use-option-fare';
import type { CommuterWhere } from '../model/loop-tip';
import type { PlanEnd } from '../model/nearest-para-places';
import type { OneRideIndex, OneRideOption } from '../model/one-ride-options';
import type { Direction } from '../model/routes';

/** What the page gives Go here: its map's routes, how it reads one, and what a way opens. */
export interface GoHerePage {
  index: OneRideIndex;
  /** The hintuans a direction passes, along its line (useSavedHotspots). */
  hotspotsAlong: OptionStops['hotspotsAlong'];
  loadLine: LoadLine;
  /** The fare the commuter picked on a trip's tile: Discounted, or Regular. */
  isDiscounted: boolean;
  /** Where the commuter is, read as a way is opened. */
  whereNow: () => CommuterWhere | null;
  /** A way pressed: its trip, its start and end picked. */
  onOpenTrip: (direction: Direction, picks: OptionPicks) => void;
}

export interface GoHereBodyProps {
  place: PlanEnd;
  /** Where the commuter was as "Go here" was pressed. */
  from: LngLat;
  page: GoHerePage;
  /**
   * The live region that says how many ways there are, on the page before Go here opens: a screen
   * reader hears its text change, where one that comes with its text may go unread.
   */
  aloudAt: HTMLElement | null;
  /** The focus back on the sheet's heading, when what held it goes. */
  onFocusHeading: () => void;
}

/**
 * Go here under its heading (Figma frames 8, 8b and 10): the From/To box, and every one-ride way
 * between its ends, or that there is none and the Para places nearest. Fetched with the first
 * "Go here" (GoHereSheet), the search and the fares with it.
 */
export function GoHereBody({ place, from, page, aloudAt, onFocusHeading }: GoHereBodyProps) {
  const { index, hotspotsAlong, loadLine, isDiscounted, whereNow, onOpenTrip } = page;
  const plan = useGoHere(place, from, index);
  const stops: OptionStops = { hotspots: index.hotspots, hotspotsAlong };
  const handleOpen = (option: OneRideOption) =>
    onOpenTrip(option.direction, optionPicks(option, stops, whereNow()));
  const handlePlan = (next: PlanEnd) => {
    onFocusHeading();
    plan.planTo(next);
  };
  return (
    <>
      {aloudAt && createPortal(plan.aloud, aloudAt)}
      <FromToBox start={plan.start} end={plan.end} onSwap={plan.swap} />
      {plan.shown.length > 0 ? (
        <GoHereOptions
          shown={plan.shown}
          moreCount={plan.moreCount}
          alike={plan.alike}
          isWidened={plan.isWidened}
          stops={stops}
          loadLine={loadLine}
          isDiscounted={isDiscounted}
          onShowAll={plan.showAll}
          onOpen={handleOpen}
        />
      ) : (
        <GoHereNone
          placeName={plan.placeName}
          isFromPlace={plan.isSwapped}
          nearest={plan.nearest}
          onPlan={handlePlan}
        />
      )}
    </>
  );
}
