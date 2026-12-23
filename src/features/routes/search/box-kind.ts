import type { SearchIconKind } from './search-row-facts-type';
import { BUSWAY_LINES } from '../model/busway';
import type { Hotspot } from '../model/hotspots';
import { FERRY_LINES, isRailLine } from '../model/routes';

/*
 * What a Para box is, on a row about it: a search result's, a place card's, Go here's. Apart from
 * the search's own rows, which Go here's fetched part would otherwise bring with it.
 */

/**
 * A Para box's kind: "Terminal" or "Hintuan", a station's line ("LRT-2 station"), "Carousel
 * station" for the busway's stop, "Ferry terminal" for a ferry's stop.
 */
export function boxKindWords({ line, kind }: Hotspot): string {
  if (isRailLine(line)) return `${line} station`;
  if (BUSWAY_LINES.some((busway) => busway === line)) return 'Carousel station';
  if (FERRY_LINES.some((ferry) => ferry === line)) return 'Ferry terminal';
  return kind === 'terminal' ? 'Terminal' : 'Hintuan';
}

/** A Para box's glyph: its ferry or station's, else its terminal's or hintuan's. */
export function boxIcon(box: Hotspot): SearchIconKind {
  if (FERRY_LINES.some((line) => line === box.line)) return 'ferry';
  return box.line ? 'station' : box.kind;
}
