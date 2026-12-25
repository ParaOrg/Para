/*
 * Where words fit along a strip of a given width, so that none covers another. Pure: widths are
 * reckoned from the words, never measured, and what has no room is left out, never squeezed.
 */

/** From the strip's edge to where its line begins, so a pin on either end is whole. */
export const EDGE_PX = 14;
/** The widest a place's name is drawn; longer ones are cut with an ellipsis. */
export const NAME_PX = 104;
/** A pill with its words cut away to its icon. */
export const PILL_ICON_PX = 23;

/** The widest letter's share of 12 px type, near enough to reckon with. */
const LETTER_PX = 6.6;
/** Kept clear between two words side by side. */
export const CLEAR_PX = 6;

export interface Placed {
  key: string;
  /** Where along the line, from 0 to 1. */
  at: number;
  words: string;
}

type Side = 'start' | 'middle' | 'end';

export interface NameSpot {
  /** The name's box from the strip's left edge, NAME_PX wide or as wide as the strip. */
  left: number;
  /** Which side of its box the words stand on: at the strip's edges they line up with them. */
  side: Side;
}

export interface Span {
  from: number;
  to: number;
}

export const widthOf = (words: string, most = Infinity): number =>
  Math.min(most, words.length * LETTER_PX);
export const meet = (a: Span, b: Span): boolean =>
  a.from < b.to + CLEAR_PX && b.from < a.to + CLEAR_PX;
export const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), Math.max(min, max));

/** A share of the line as pixels from the strip's left edge. */
export const pxAt = (at: number, widthPx: number): number =>
  EDGE_PX + at * Math.max(0, widthPx - 2 * EDGE_PX);

/** The first of all, then the line's two ends, then the rest as they come. */
const inTurn = <T extends { key: string }>(all: readonly T[], firstKey: string | null): T[] => {
  const rank = (item: T, i: number) => {
    if (item.key === firstKey) return 0;
    return i === 0 || i === all.length - 1 ? 1 : 2;
  };
  return all
    .map((item, i) => ({ item, rank: rank(item, i) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ item }) => item);
};

/** The names that fit under the line, each with its spot; the one pointed at always does. */
export function nameSpots(
  names: readonly Placed[],
  widthPx: number,
  pointedKey: string | null,
): ReadonlyMap<string, NameSpot> {
  const spots = new Map<string, NameSpot>();
  const taken: Span[] = [];
  for (const { key, at, words } of inTurn(names, pointedKey)) {
    const middle = pxAt(at, widthPx);
    const left = clamp(middle - NAME_PX / 2, 0, widthPx - NAME_PX);
    const wide = widthOf(words, NAME_PX);
    let side: Side = 'middle';
    if (left > middle - NAME_PX / 2) side = 'start';
    else if (left < middle - NAME_PX / 2) side = 'end';
    const from = {
      start: left,
      middle: middle - wide / 2,
      end: left + NAME_PX - wide,
    }[side];
    const span = { from, to: from + wide };
    if (taken.some((other) => meet(span, other))) continue;
    taken.push(span);
    spots.set(key, { left, side });
  }
  return spots;
}

export interface PillSpot {
  left: number;
  width: number;
  /** Its words are shown; without them it is its icon alone. */
  hasWords: boolean;
}

/** From a pill's edge to its words' far side: its icon and the room round both. */
const PILL_ROOM_PX = 32;

/** Every pill over the line: whole where it fits, its icon alone where it would cover another. */
export function pillSpots(
  pills: readonly Placed[],
  widthPx: number,
  pointedKey: string | null,
): ReadonlyMap<string, PillSpot> {
  const spots = new Map<string, PillSpot>();
  const taken: Span[] = [];
  const spotOf = (at: number, width: number, hasWords: boolean): PillSpot => ({
    left: clamp(pxAt(at, widthPx) - width / 2, 0, widthPx - width),
    width,
    hasWords,
  });
  const spanOf = ({ left, width }: PillSpot): Span => ({ from: left, to: left + width });
  for (const { key, at, words } of inTurn(pills, pointedKey)) {
    const whole = spotOf(at, PILL_ROOM_PX + widthOf(words), true);
    const isClear = !taken.some((other) => meet(spanOf(whole), other));
    const spot = isClear ? whole : spotOf(at, PILL_ICON_PX, false);
    taken.push(spanOf(spot));
    spots.set(key, spot);
  }
  return spots;
}
