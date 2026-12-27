import { DRAG_PX, LOW_MAGNET_PX, type SheetShape } from '@/shared/ui/sheet-gesture';

/*
 * Where a studio sheet stands on a phone. Pulled down it stops at `small`, a bar that says what it
 * holds, and is never closed by a pull: what was typed, drawn and scrolled to is kept under it.
 */

/** How tall the bar is, over a phone's own foot (the studio's Figma, M). */
export const SMALL_PX = 76;

/** The same bar as the lowest a BottomSheet goes. */
export const SMALL_SHAPE: SheetShape = { lowPx: SMALL_PX, isMaxFull: false };

/** Half of the map, which something chosen on it opens a sheet at. */
export const HALF = 0.45;

export type SheetRest = 'small' | 'half' | 'full';

/** Pulled up from the bar over this much of the map, a sheet goes all the way. */
const TO_FULL_SHARE = 0.6;

interface SheetPull {
  from: SheetRest;
  /** Where it stood before it was made small. */
  had: Exclude<SheetRest, 'small'>;
  /** It has a height over half: with none it only comes back from the bar. */
  hasFull: boolean;
  /** How far down the finger went; up is less than 0. */
  movedPx: number;
  /** How much of the sheet stood over the map as it was taken. */
  shownPx: number;
  mapPx: number;
}

/** Where a sheet rests once the finger that pulled it lifts. */
export function restAfterPull({
  from,
  had,
  hasFull,
  movedPx,
  shownPx,
  mapPx,
}: SheetPull): SheetRest {
  if (Math.abs(movedPx) < DRAG_PX) return from;
  if (movedPx > 0) {
    const isPastHalf = shownPx - movedPx <= SMALL_PX + LOW_MAGNET_PX;
    return from === 'full' && !isPastHalf ? 'half' : 'small';
  }
  if (!hasFull) return had;
  if (from !== 'small') return 'full';
  return -movedPx >= mapPx * TO_FULL_SHARE ? 'full' : had;
}
