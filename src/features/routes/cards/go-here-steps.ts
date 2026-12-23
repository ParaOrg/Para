import type { LngLat } from '@/shared/utils/geo';

import type { OptionPicks } from './option-fare';
import { hotspotLabel, type Hotspot } from '../model/hotspots';
import type { OneRideOption } from '../model/one-ride-options';
import { walkInWords } from '../model/walk-words';
import { boxWord } from '../search/box-kind';

/** A way pressed in Go here's list, and what its trip says of the plan it was found for. */
export interface GoHereWay {
  option: OneRideOption;
  /** Its two hintuans, as picks on its direction's line. */
  picks: OptionPicks;
  /** The way as its row called it, its via included where the row said it. */
  title: string;
  /** Where the walk to board starts, and where the walk from the stop ends. */
  start: LngLat;
  end: LngLat;
  /** The end's name, as the last step says it. */
  endName: string;
  /** It goes to where the commuter was as it was planned: a place with no name to plan to again. */
  isToYou?: boolean;
}

/** One step of a trip: the disc it wears (S, E, and H or T for where to get off), what to do, and one line more. */
export interface GoHereStep {
  mark: 'start' | Hotspot['kind'] | 'end';
  title: string;
  /** Null: nothing more to say, and no line. */
  detail: string | null;
  isWalk: boolean;
}

/**
 * A way's three steps (Figma frame 11, 5392:3705): walk to board, ride, walk on. The ride says
 * which stop it passes last, so the commuter knows when theirs is next; with none on the way,
 * that line is left out.
 */
export function goHereSteps({ option, endName }: Pick<GoHereWay, 'option' | 'endName'>) {
  const { boardAt, getOffAt, lastPassed, walkToBoardM, walkFromStopM } = option;
  return [
    {
      mark: 'start',
      title: `Walk to ${hotspotLabel(boardAt)}`,
      detail: walkInWords(walkToBoardM),
      isWalk: true,
    },
    {
      mark: getOffAt.kind,
      title: `Ride to ${hotspotLabel(getOffAt)}`,
      detail: lastPassed && `Get off at the ${boxWord(getOffAt)} after ${hotspotLabel(lastPassed)}`,
      isWalk: false,
    },
    {
      mark: 'end',
      title: `Walk to ${endName}`,
      detail: walkInWords(walkFromStopM),
      isWalk: true,
    },
  ] satisfies GoHereStep[];
}
