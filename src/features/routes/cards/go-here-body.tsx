import { createPortal } from 'react-dom';

import { GoHereNearlyThere } from './go-here-nearly-there';
import { GoHereNone } from './go-here-none';
import { GoHereOptions } from './go-here-options';
import type { GoHereWay } from './go-here-steps';
import { optionPicks, type OptionStops } from './option-fare';
import { useGoHere } from './use-go-here';
import type { GoHerePlanned } from './use-go-here-ends';
import type { LoadLine } from './use-option-fare';
import { nameInWords, type PlanEnd } from '../model/nearest-para-places';
import type { OneRideIndex } from '../model/one-ride-options';

/** What the page gives Go here: its map's routes, how it reads one, and what a way opens. */
export interface GoHerePage {
  index: OneRideIndex;
  /** The hintuans a direction passes, along its line (useSavedHotspots). */
  hotspotsAlong: OptionStops['hotspotsAlong'];
  loadLine: LoadLine;
  /** The fare the commuter picked on a trip's tile: Discounted, or Regular. */
  isDiscounted: boolean;
  /** A way pressed: its trip (GoHereTrip), over the list. */
  onOpenWay: (way: GoHereWay) => void;
}

export interface GoHereBodyProps {
  plan: GoHerePlanned;
  page: GoHerePage;
  /**
   * The live region that says how many ways there are, on the page before Go here opens: a screen
   * reader hears its text change, where one that comes with its text may go unread.
   */
  aloudAt: HTMLElement | null;
  /** One of the nearest places, planned to in the place's stead. */
  onPlanTo: (place: PlanEnd) => void;
}

/**
 * What a plan finds, under Go here's From/To box (Figma frames 8, 8b and 10): every one-ride way
 * between its ends, or that there is none and the Para places nearest that a ride does go to; or,
 * nearly there, only that. Fetched with the first plan (GoHerePlan), the search and the fares with it.
 */
export function GoHereBody(props: GoHereBodyProps) {
  const { plan, aloudAt } = props;
  if (plan.isNearlyThere) return <GoHereNearlyThere plan={plan} aloudAt={aloudAt} />;
  return <GoHereWays {...props} />;
}

function GoHereWays({ plan, page, aloudAt, onPlanTo }: GoHereBodyProps) {
  const { index, hotspotsAlong, loadLine, isDiscounted, onOpenWay } = page;
  const { here, there, isSwapped } = plan;
  const found = useGoHere(plan, index);
  const stops: OptionStops = { hotspots: index.hotspots, hotspotsAlong };
  return (
    <>
      {aloudAt && createPortal(found.aloud, aloudAt)}
      {found.shown.length > 0 ? (
        <GoHereOptions
          shown={found.shown}
          moreCount={found.moreCount}
          alike={found.alike}
          isWidened={found.isWidened}
          stops={stops}
          loadLine={loadLine}
          isDiscounted={isDiscounted}
          onShowAll={found.showAll}
          onOpen={(option, title) =>
            onOpenWay({ option, title, picks: optionPicks(option, stops), ...found.ends })
          }
        />
      ) : (
        <GoHereNone
          placeName={nameInWords(there)}
          hereName={here.isYou ? 'here' : here.name}
          isFromPlace={isSwapped}
          nearest={found.nearest}
          onPlan={onPlanTo}
        />
      )}
    </>
  );
}
