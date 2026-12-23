import type { SearchIconKind } from './search-row-facts-type';
import { BUSWAY_LINES } from '../model/busway';
import type { Hotspot } from '../model/hotspots';
import { FERRY_LINES, isRailLine } from '../model/routes';

/*
 * What a Para box is, on a row about it: a search result's, a place card's, Go here's. Apart from
 * the search's own rows, which Go here's fetched part would otherwise bring with it.
 */

const isBusway = ({ line }: Hotspot) => BUSWAY_LINES.some((busway) => busway === line);
const isFerryStop = ({ line }: Hotspot) => FERRY_LINES.some((ferry) => ferry === line);

/** What a Para box is in the middle of a sentence: "Get off at the station after Pureza". */
export function boxWord(box: Hotspot): 'station' | 'ferry terminal' | Hotspot['kind'] {
  if (isRailLine(box.line) || isBusway(box)) return 'station';
  return isFerryStop(box) ? 'ferry terminal' : box.kind;
}

/**
 * A Para box's kind: "Terminal" or "Hintuan", a station's line ("LRT-2 station"), "Carousel
 * station" for the busway's stop, "Ferry terminal" for a ferry's stop.
 */
export function boxKindWords(box: Hotspot): string {
  if (isRailLine(box.line)) return `${box.line} station`;
  if (isBusway(box)) return 'Carousel station';
  if (isFerryStop(box)) return 'Ferry terminal';
  return box.kind === 'terminal' ? 'Terminal' : 'Hintuan';
}

/** A Para box's glyph: its ferry or station's, else its terminal's or hintuan's. */
export function boxIcon(box: Hotspot): SearchIconKind {
  if (isFerryStop(box)) return 'ferry';
  return box.line ? 'station' : box.kind;
}
