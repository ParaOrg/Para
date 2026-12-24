import type { DirectionDrawing, RouteRow, TransportMode } from '@/features/routes/model/routes';
import type { LngLat, Segment } from '@/shared/utils/geo';
import { roundLngLat } from '@/shared/utils/line-precision';

/**
 * Whether what is on screen is what is stored, read off both and never off what the form opened
 * on: a form closed and opened again, or a page reloaded, opens on the change itself. Pure, so
 * tests/unit/is-as-stored-test.mjs can hold it.
 */

/** The route's facts as the form has them: an end or a text not given is ''. */
export interface FactsOnScreen {
  signboard: string;
  mode: TransportMode;
  via: string;
  headId: string;
  tailId: string;
  isLoop: boolean;
}

/** A line as it is drawn, or as a draft or a row stores it. */
export type StoredLine = Pick<DirectionDrawing, 'controlPoints' | 'segments'>;

// Compared as a save keeps them: rounded, so a point no save would move is not a change.
const isSamePlace = (a: LngLat, b: LngLat): boolean => {
  const [p, q] = [roundLngLat(a), roundLngLat(b)];
  return p[0] === q[0] && p[1] === q[1];
};
/** The same points in the same order: a line's, or the corners of a hotspot's outline. */
export const arePlacesSame = (a: readonly LngLat[], b: readonly LngLat[]): boolean =>
  a.length === b.length && a.every((p, i) => isSamePlace(p, b[i]));
const isSameStretch = (a: Segment, b: Segment): boolean =>
  a.snap === b.snap && arePlacesSame(a.coordinates, b.coordinates);

/** The points, and each stretch's way of running (on the road or by hand) and shape. */
export const isLineAsStored = (line: StoredLine, stored: StoredLine): boolean =>
  arePlacesSame(line.controlPoints, stored.controlPoints) &&
  line.segments.length === stored.segments.length &&
  line.segments.every((s, i) => isSameStretch(s, stored.segments[i]));

/** The signboard, mode, via, ends and ikot tick; a route with nothing stored has none of them. */
export function areFactsAsStored(facts: FactsOnScreen, stored: RouteRow | null): boolean {
  const isLoop = stored?.isLoop === true;
  return (
    facts.signboard.trim() === (stored?.signboard ?? '').trim() &&
    facts.mode === (stored?.mode ?? 'jeepney') &&
    facts.via.trim() === (stored?.via ?? '').trim() &&
    facts.isLoop === isLoop &&
    // An ikot has no ends to change.
    (isLoop ||
      (facts.headId === (stored?.headHotspotId ?? '') &&
        facts.tailId === (stored?.tailHotspotId ?? '')))
  );
}
