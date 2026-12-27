import { lineStringSchema } from '@/features/routes/model/geojson-schema';
import { lineLength, type LngLat } from '@/shared/utils/geo';

import { MODES } from './mode-labels';
import { kmWords, sizeWords } from '../common/direction-words';
import type { Ride } from '../common/ride-tones';
import type { RouteDraftDirection } from '../data/drafts';
import { reviewDraftOf } from '../data/review-label';
import type { DraftRow } from '../data/review-schema';
import { routeStateFromDraft, type RouteDraftState } from '../data/route-draft-state';

/** A route's draft as the studio reads it out, before anything of it is approved. */
export interface DraftedRoute {
  /** "Liwasan to Tala"; an ikot's own name. */
  title: string;
  isLoop: boolean;
  /** Its places by name; null for one that is not known. */
  origin: string | null;
  destination: string | null;
  via: string | null;
  vehicle: string;
  ride: Ride;
  /** "4 points · 2.6 km", of the way it draws first; null with no line. */
  size: string | null;
  /** Where that way leaves the Origin and reaches the Destination; an ikot has only the first. */
  start: LngLat | null;
  end: LngLat | null;
}

/** What a route's draft holds, or null when it cannot be read. `places` names the hotspots by id. */
export function draftedRouteOf(
  draft: DraftRow,
  places: ReadonlyMap<string, string>,
): DraftedRoute | null {
  const state = stateOf(draft);
  if (!state) return null;
  const { route, directions } = state;
  const nameOf = (id: string | null) => (id && places.get(id)) || null;
  const origin = nameOf(route.head_stop_id);
  const destination = nameOf(route.tail_stop_id);
  const mode = MODES.find(({ value }) => value === route.mode);
  const drawn = directions.map(lineOf).find((way) => way !== null) ?? null;
  // A way back is drawn from the Destination to the Origin.
  const ends = drawn && (drawn.isReversed ? [drawn.last, drawn.first] : [drawn.first, drawn.last]);
  return {
    title:
      origin && destination ? `${origin} to ${destination}` : reviewDraftOf(draft, places).label,
    isLoop: route.is_loop,
    origin,
    destination,
    via: route.via?.trim() || null,
    vehicle: mode?.label ?? route.mode,
    ride: { mode: mode?.value ?? null, routeCode: state.routeCode },
    size: drawn?.size ?? null,
    start: ends?.[0] ?? null,
    end: route.is_loop ? null : (ends?.[1] ?? null),
  };
}

/** What a draft is called wherever the drafts are listed: a route by its ends, "Liwasan to Tala". */
export function draftNameOf(draft: DraftRow, places: ReadonlyMap<string, string>): string {
  const route = draft.kind === 'route' ? draftedRouteOf(draft, places) : null;
  return route?.title ?? reviewDraftOf(draft, places).label;
}

function stateOf(draft: DraftRow): RouteDraftState | null {
  try {
    return routeStateFromDraft(draft);
  } catch {
    // Whoever shows it says its name alone.
    return null;
  }
}

/** A way's line, how big it is and which way it runs; null for one not drawn. */
function lineOf({ shape, control_points: points, reversed }: RouteDraftDirection) {
  const line = lineStringSchema.safeParse(shape);
  const coordinates = line.success ? line.data.coordinates : [];
  const [first] = coordinates;
  const last = coordinates.at(-1);
  if (!first || !last) return null;
  const metres = lineLength(coordinates);
  const isCounted = Array.isArray(points) && points.length > 0;
  return {
    first,
    last,
    isReversed: reversed,
    size: isCounted ? sizeWords(points.length, metres) : kmWords(metres),
  };
}
