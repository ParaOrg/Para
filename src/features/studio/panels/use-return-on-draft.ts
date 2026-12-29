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
 * The map a return trip is drawn against. For a route that is a draft only it has the draft's own
 * other way and the places that way stops at, which are in no approved row; the slot itself stays
 * out, stored or not. Other drafts stay out too: a line is checked against, and guessed from, what
 * is on the map.
 */
export function useReturnRows(
  slot: Slot | null,
  { directions }: { directions: DirectionRow[] },
  { hotspots }: { hotspots: HotspotRow[] },
  draftOnly: DraftOnlyRows,
) {
  const { directions: drafted, links, hotspots: draftedPlaces } = draftOnly;
  const routeId = slot?.routeId ?? null;
  const slotId = slot?.directionId ?? null;
  const ways = useMemo(
    () => (routeId ? drafted.filter((v) => v.routeId === routeId && v.id !== slotId) : []),
    [drafted, routeId, slotId],
  );
  const places = useMemo(() => {
    const own = new Set(ways.flatMap((v) => [v.route.headHotspotId, v.route.tailHotspotId]));
    for (const l of links) if (ways.some((v) => v.id === l.directionId)) own.add(l.hotspotId);
    return draftedPlaces.filter((s) => own.has(s.id));
  }, [ways, links, draftedPlaces]);
  return {
    directions: useMemo(
      () => (ways.length > 0 ? [...directions, ...ways] : directions),
      [directions, ways],
    ),
    hotspots: useMemo(
      () => (places.length > 0 ? [...hotspots, ...places] : hotspots),
      [hotspots, places],
    ),
  };
}
