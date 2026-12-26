import type { EntryPoint } from '@/features/routes/model/hotspot-schema';
import { normaliseName, type HotspotRow } from '@/features/routes/model/hotspots';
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
  /** Null while it is still to be chosen. */
  mode: TransportMode | null;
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

/**
 * The signboard, mode, via, ends and ikot tick; a route with nothing stored has none of them, and
 * the mode a new route opens on.
 */
export function areFactsAsStored(
  facts: FactsOnScreen,
  stored: RouteRow | null,
  newRouteMode: TransportMode = 'jeepney',
): boolean {
  const isLoop = stored?.isLoop === true;
  return (
    facts.signboard.trim() === (stored?.signboard ?? '').trim() &&
    facts.mode === (stored?.mode ?? newRouteMode) &&
    facts.via.trim() === (stored?.via ?? '').trim() &&
    facts.isLoop === isLoop &&
    // An ikot has no ends to change.
    (isLoop ||
      (facts.headId === (stored?.headHotspotId ?? '') &&
        facts.tailId === (stored?.tailHotspotId ?? '')))
  );
}

/** A hotspot's fields as the form has them. */
export interface BoxOnScreen {
  name: string;
  informal: string;
  line: string | null;
  bound: HotspotRow['bound'] | null;
}

// As a save keeps them (hotspotColumns): an informal name the same as the name is none.
const keptNames = (name: string, informal: string): string => {
  const [kept, said] = [normaliseName(name), normaliseName(informal)];
  return JSON.stringify([kept, said.toLowerCase() === kept.toLowerCase() ? '' : said]);
};

/** The names, station line and bound; a hotspot with nothing stored has none of them. */
export const isBoxAsStored = (box: BoxOnScreen, stored: HotspotRow | null): boolean =>
  keptNames(box.name, box.informal) === keptNames(stored?.name ?? '', stored?.informal ?? '') &&
  box.line === (stored?.line ?? null) &&
  box.bound === (stored?.bound ?? null);

/** The same directions ticked on a terminal's checklist, in whatever order. */
export const areTicksSame = (ticked: ReadonlySet<string>, stored: ReadonlySet<string>): boolean =>
  ticked.size === stored.size && [...ticked].every((id) => stored.has(id));

/** The same entry points, each for the same bound, in the same order. */
export const areEntryPointsSame = (a: readonly EntryPoint[], b: readonly EntryPoint[]): boolean =>
  arePlacesSame(
    a.map((point) => point.at),
    b.map((point) => point.at),
  ) && a.every((point, i) => point.bound === b[i].bound);
