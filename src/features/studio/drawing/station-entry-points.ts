import type { Bound } from '@/features/routes/geo/box-bound';
import { entranceOf, type Entrance } from '@/features/routes/model/entrance';
import type { EntryPoint, HotspotRow } from '@/features/routes/model/hotspot-schema';
import { lineBounds } from '@/features/routes/model/rail-codes';
import type { LngLat } from '@/shared/utils/geo';

/**
 * A station's entry points while its box is open for editing, pure: what the drawing holds of
 * them (use-entry-points.ts), and what a save says.
 */

/** A line whose stations take entry points: the trains, and the Pasig River ferry. */
export type EntryPointLine = Entrance['line'];
export type EntryPointBound = EntryPoint['bound'];

/** One on the drawing. Its id is the drawing's own, for the map and the panel to mean the same one. */
export interface DrawnEntryPoint extends EntryPoint {
  id: string;
}

/** The most a station can have: stop_entry_point's own limit (20261223100000). */
export const MOST_ENTRY_POINTS = 40;

export interface StationEntryPoints {
  line: EntryPointLine;
  points: DrawnEntryPoint[];
  /** As the station opened: a list of its own each time one does, so it tells one opening from another. */
  opened: EntryPoint[];
  /** A save has said them: every later one does, as the draft it stored then does. */
  isSaid: boolean;
}

export const newEntryPoint = (bound: EntryPointBound, at: LngLat): DrawnEntryPoint => ({
  id: crypto.randomUUID(),
  bound,
  at,
});

/** What the station's box opens with; null for a box that takes none. */
export function stationOf({
  line,
  entryPoints = [],
}: Pick<HotspotRow, 'line' | 'entryPoints'>): StationEntryPoints | null {
  const known = entranceOf(line, 'Both');
  if (!known) return null;
  const points = entryPoints.map(({ bound, at }) => newEntryPoint(bound, at));
  return { line: known.line, points, opened: [...entryPoints], isSaid: false };
}

const IN_ORDER: readonly Bound[] = ['Northbound', 'Southbound', 'Eastbound', 'Westbound'];

/** The ways an entry point of the line may serve: its two bounds, and both. A ferry's is always both. */
export function boundsOffered(line: EntryPointLine): EntryPointBound[] {
  if (line === 'PRFS') return ['Both'];
  const own = lineBounds(line);
  return [...IN_ORDER.filter((bound) => own.includes(bound)), 'Both'];
}

/** The sign an entry point wears. One whose bound is not its line's, which no save takes, wears both ways'. */
export const entranceFor = (line: EntryPointLine, bound: EntryPointBound): Entrance =>
  entranceOf(line, bound) ?? { line, way: 'Both' };

const isSame = (a: EntryPoint, b: EntryPoint): boolean =>
  a.bound === b.bound && a.at[0] === b.at[0] && a.at[1] === b.at[1];

/**
 * The entry points a save says, absent to leave those kept: a page loaded before another editor's
 * were published shows none, and a save of the name alone must not wipe them. None left is said as
 * an empty list.
 */
export function entryPointsToSave(station: StationEntryPoints | null): EntryPoint[] | undefined {
  if (!station) return undefined;
  const { points, opened, isSaid } = station;
  const isAsOpened =
    opened.length === points.length && opened.every((point, i) => isSame(point, points[i]));
  return isAsOpened && !isSaid ? undefined : points.map(({ bound, at }) => ({ bound, at }));
}
