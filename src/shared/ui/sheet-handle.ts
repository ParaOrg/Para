import type { CSSProperties } from 'react';

import { maxGapCss, type SheetShape, type Snap } from './sheet-gesture';

/** The handle drawn, or kept for the keyboard alone (BottomSheet's `handle`). */
export const HANDLE = {
  shown: 'flex w-full pt-2 pb-1',
  // Focused from the keyboard, it shows as the notch every other card draws: focus is always seen.
  hidden:
    'sr-only focus-visible:not-sr-only focus-visible:flex focus-visible:w-full focus-visible:pt-2 focus-visible:pb-1 data-held:not-sr-only data-held:flex data-held:w-full data-held:pt-2 data-held:pb-1',
} satisfies Record<'shown' | 'hidden', string>;

/**
 * The body at full height, where it scrolls. A sheet leaving a strip of map stands that gap down the
 * map, as much of it under the screen's bottom; what a sheet filling the screen holds is moved down
 * clear of the status bar (sheet-at-top.ts), and is 12 taller than it (`-mb-3`). Padded by those, its
 * end scrolls clear.
 */
export function fullBodyStyle(shape: SheetShape): CSSProperties {
  return {
    paddingBottom: shape.isMaxFull ? 'calc(var(--map-safe-top, 0px) + 12px)' : maxGapCss(shape),
  };
}

/** The handle's spoken name: the height, and which way Enter steps it a third (stepFrom). */
export function handleLabelFor(snap: Snap, isUp: boolean): string {
  const step = `${isUp ? 'Raise' : 'Lower'} it a third`;
  if (snap === 'low') return `Sheet lowered. ${step}`;
  if (snap === 'full') return `Sheet at full height. ${step}`;
  return `Sheet at ${Math.round(snap * 100)}% of the map. ${step}`;
}
