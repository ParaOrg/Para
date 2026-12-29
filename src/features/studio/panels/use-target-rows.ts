import { useMemo, useState } from 'react';

import type { HotspotLink, HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';

/** What is drafts only (useDraftOnly). */
export interface DraftOnlyRows {
  directions: readonly DirectionRow[];
  links: readonly HotspotLink[];
  hotspots: readonly HotspotRow[];
}

/** The empty way of a route that a return trip fills. */
interface Slot {
  routeId: string;
  directionId: string;
  isReversed: boolean;
}

/**
 * Which way of the route `routeId` a return trip is for: its way with no line. Held for the life of
 * the drawing, since a save whose publish is refused fills it in the draft with the form still open.
 */
export function useSlot(routeId: string | null, ways: readonly DirectionRow[]): Slot | null {
  const [slot, setSlot] = useState<Slot | null>(null);
  const empty = ways.find((v) => v.routeId === routeId && v.shape === null);
  const held = slot?.routeId === routeId ? slot : null;
  const now: Slot | null =
    held ??
    (routeId !== null && empty
      ? { routeId, directionId: empty.id, isReversed: empty.reversed }
      : null);
  if (now !== slot) setSlot(now);
  return now;
}

/**
 * The directions a return trip is drawn against: the map's and, for a route that is a draft only,
 * the draft's own other way. The slot itself stays out, stored or not. Other drafts stay out too: a
 * line is checked against, and guessed from, what is on the map.
 */
export function useReturnDirections(
  slot: Slot | null,
  directions: DirectionRow[],
  drafted: readonly DirectionRow[],
): DirectionRow[] {
  const routeId = slot?.routeId ?? null;
  const slotId = slot?.directionId ?? null;
  return useMemo(() => {
    const ways = drafted.filter((v) => v.routeId === routeId && v.id !== slotId);
    return ways.length > 0 ? [...directions, ...ways] : directions;
  }, [directions, drafted, routeId, slotId]);
}

/**
 * The hotspots a line of the route `routeId` is drawn against: the map's and, for a route that is a
 * draft only, the drafted places it already ends or stops at. No other drafted place: a link to one
 * would keep the route from being approved.
 */
export function useRoutePlaces(
  routeId: string | null,
  hotspots: HotspotRow[],
  { directions, links, hotspots: drafted }: DraftOnlyRows,
): HotspotRow[] {
  return useMemo(() => {
    const ways = directions.filter((v) => v.routeId === routeId);
    const own = new Set(ways.flatMap((v) => [v.route.headHotspotId, v.route.tailHotspotId]));
    for (const l of links) if (ways.some((v) => v.id === l.directionId)) own.add(l.hotspotId);
    const places = drafted.filter((s) => own.has(s.id));
    return places.length > 0 ? [...hotspots, ...places] : hotspots;
  }, [routeId, hotspots, directions, links, drafted]);
}
