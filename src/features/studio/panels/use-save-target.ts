import { useMemo } from 'react';

import { hotspotLabel, type HotspotRow } from '@/features/routes/model/hotspots';
import { placeKey } from '@/features/routes/model/places';
import { travelLine } from '@/features/routes/model/ride';
import { directionLine, type DirectionRow } from '@/features/routes/model/routes';
import { lineLength } from '@/shared/utils/geo';

import { MODES } from './mode-labels';
import { hotspotsNotRead, routeNotRead } from './route-not-read';
import {
  useReturnDirections,
  useRoutePlaces,
  useSlot,
  type DraftOnlyRows,
} from './use-target-rows';
import type { Drawing } from '../drawing/use-drawing';

/**
 * What a drawing will be saved into, read off what it was started from: the
 * direction being edited, or the route whose empty slot a return trip fills
 * and which way round that slot is; while extending, the places the chosen
 * direction runs between; and the place the drawing is headed for.
 */
export function useSaveTarget(
  draw: Drawing,
  saved: { directions: DirectionRow[]; loading: boolean; error: string | null },
  approved: { hotspots: HotspotRow[]; isRead: boolean; error: string | null },
  draftOnly: DraftOnlyRows & { isRead: boolean; isReading: boolean; hasFailed: boolean },
) {
  const all = [...saved.directions, ...draftOnly.directions];
  // What the save panel is saving into.
  const editing = draw.target.directionId
    ? (all.find((v) => v.id === draw.target.directionId) ?? null)
    : null;
  const parentRoute =
    !editing && draw.target.routeId
      ? (all.find((v) => v.routeId === draw.target.routeId)?.route ?? null)
      : null;
  // The direction this line is for: the route's slot with no line yet. Fixed
  // here rather than read off the drawing, so a return trip started from the
  // wrong end cannot land on top of the direction that already exists.
  const slot = useSlot(draw.target.directionId ? null : draw.target.routeId, all);
  const slotReversed = parentRoute ? (slot?.isReversed ?? null) : null;
  const directions = useReturnDirections(slot, saved.directions, draftOnly.directions);
  const hotspots = useRoutePlaces(
    editing?.routeId ?? slot?.routeId ?? null,
    approved.hotspots,
    draftOnly,
  );
  const isForRoute = draw.target.routeId !== null || draw.target.directionId !== null;
  const routeWait =
    isForRoute && !editing && !parentRoute ? routeNotRead({ saved, draftOnly }) : null;

  // While extending: the places the chosen direction runs between, in travel
  // order, and whether its stored line runs the other way round.
  const extendEnds = useMemo(() => {
    const v = draw.picking?.direction;
    if (!v) return null;
    const head = hotspots.find((s) => s.id === v.route.headHotspotId);
    const tail = hotspots.find((s) => s.id === v.route.tailHotspotId);
    if (!head || !tail) return null;
    const [from, to] = v.reversed ? [tail, head] : [head, tail];
    const travel = travelLine(v, hotspots);
    return {
      from: hotspotLabel(from),
      to: hotspotLabel(to),
      backwards: travel[0] !== directionLine(v)[0],
      metres: lineLength(travel),
      mode: MODES.find(({ value }) => value === v.route.mode)?.label ?? v.route.mode,
    };
  }, [draw.picking?.direction, hotspots]);

  // Where the line being drawn is going, when that is known: the far end of
  // the direction being edited, or of the route's slot a return trip fills.
  const destinationHotspotId = editing
    ? editing.reversed
      ? editing.route.headHotspotId
      : editing.route.tailHotspotId
    : parentRoute && slotReversed !== null
      ? slotReversed
        ? parentRoute.headHotspotId
        : parentRoute.tailHotspotId
      : null;
  const placeOfHotspot = (id: string | null) => {
    const s = id ? hotspots.find((x) => x.id === id) : undefined;
    return s ? placeKey(s) : null;
  };

  // The route's two ends in the order this direction's jeeps run, when the drawing is for a route
  // that has them: the direction being edited, or a return trip into the route's empty slot. The
  // OSM hint names them (endNames).
  const endsRoute = editing?.route ?? parentRoute;
  const isReversed = editing ? editing.reversed : slotReversed;
  const head = endsRoute ? hotspots.find((s) => s.id === endsRoute.headHotspotId) : undefined;
  const tail = endsRoute ? hotspots.find((s) => s.id === endsRoute.tailHotspotId) : undefined;
  const travelEnds =
    head && tail && isReversed !== null
      ? { start: isReversed ? tail : head, end: isReversed ? head : tail }
      : null;

  return {
    /** Why its save can't go yet: the route it is for, or the map's hotspots, are not read. */
    notRead: routeWait ?? hotspotsNotRead(approved),
    /** What the line is checked against and guessed from. */
    directions,
    hotspots,
    /** A return trip of a route that is a draft only: its save goes into that draft. */
    isReturnOnDraft: directions !== saved.directions,
    editing,
    parentRoute,
    slotReversed,
    extendEnds,
    destinationHotspotId,
    placeOfHotspot,
    travelEnds,
  };
}

export type SaveTarget = ReturnType<typeof useSaveTarget>;
