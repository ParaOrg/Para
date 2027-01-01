import type { LngLat } from '@/shared/utils/geo';

import type { FramedTrip } from './camera-subject';

/** A card that closed, for the map to be given back as it found it (sheet-follow.ts). */
export interface ClosedCard {
  /** What it covered as it first rested. */
  openedAt: number;
  /** What the camera stood clear of as it closed. */
  from: number;
  /** The trip it had whole, which goes back with the map though no longer in view after. */
  trip: FramedTrip | null;
  /** The point the ghost marked as it closed, before the ghost, back out, reads another. */
  ghost: LngLat | null;
}

/** A card opened over the map, not one of the first sheets there, which come and go under cards. */
export const isCard = (sheet: HTMLElement): boolean =>
  sheet.dataset.snap !== undefined && sheet.dataset.resting === undefined;

/** What each sheet covered as it first rested, told as it does, and the card made of one closed. */
export function openedSheets() {
  const openedAt = new WeakMap<HTMLElement, number>();
  return {
    note: (sheet: HTMLElement, covered: number): void => {
      if (!openedAt.has(sheet)) openedAt.set(sheet, covered);
    },
    /**
     * `sheet` as a closed card, `next` showing in its place; null where it was none, is only hidden,
     * or left for a card that opens now rather than one it had opened over.
     */
    closed: (
      sheet: HTMLElement,
      next: HTMLElement,
      rest: Omit<ClosedCard, 'openedAt'>,
    ): ClosedCard | null => {
      const opened = openedAt.get(sheet);
      if (opened === undefined || sheet.isConnected || !isCard(sheet)) return null;
      if (isCard(next) && !openedAt.has(next)) return null;
      return { openedAt: opened, ...rest };
    },
  };
}
