import * as z from 'zod/mini';

import type { Bound } from '@/features/routes/geo/box-bound';
import { boundSchema, type EntryPoint } from '@/features/routes/model/hotspot-schema';

import { storedEntryPointSchema, toStoredEntryPoint } from './entry-points';
import { hotspotColumns, hotspotLinks, type SaveHotspotInput } from './hotspot-save-input';

/**
 * A hotspot draft's payload, as far as the next edit needs it: its station
 * line, its bound and its entry points. The last two may be missing, which
 * leaves what is saved as it is (private.apply_draft): a draft from before
 * them has neither.
 */
export const hotspotPayloadSchema = z.object({
  version: z.literal(1),
  stop: z.looseObject({
    line: z.optional(z.nullable(z.string())),
    bound: z.optional(z.nullable(boundSchema)),
  }),
  entry_points: z.optional(z.array(storedEntryPointSchema)),
});

/** What a hotspot has that a save may not say, and so keeps. */
export interface KeptHotspot {
  line: string | null;
  /** The draft's own bound, null for none; absent where there is no draft, or it leaves the saved one. */
  bound?: Bound | null;
  /** The draft's own entry points; absent as `bound` is. */
  entryPoints?: EntryPoint[];
  /** The approved box's. */
  approved: { bound: Bound | null; entryPoints: EntryPoint[] };
}

/** A new hotspot keeps nothing. */
export const NOTHING_KEPT: KeptHotspot = {
  line: null,
  approved: { bound: null, entryPoints: [] },
};

/**
 * Whether saving the form's entry points would undo another editor's: what is published now is
 * neither what the form opened on nor what it sends, as after a publish whose answer was lost. Not
 * asked of a draft with entry points of its own: the form opened on those, and the draft's base
 * finds what was published since. A draft that says nothing of them is no such check: its base may
 * be from after the page was read.
 */
export function isOverOthersEntryPoints(
  { entryPoints, openedEntryPoints = [] }: SaveHotspotInput,
  { approved, entryPoints: drafted }: KeptHotspot,
): boolean {
  if (entryPoints === undefined || drafted !== undefined) return false;
  const asStored = (points: EntryPoint[]) => JSON.stringify(points.map(toStoredEntryPoint));
  const published = asStored(approved.entryPoints);
  return published !== asStored(openedEntryPoints) && published !== asStored(entryPoints);
}

/**
 * A hotspot's whole draft: its row as `input` and what it `kept` have it, and
 * every one of its links, worked out with the bound the box will have. The
 * bound and the entry points are left out where nobody has set any, so a box
 * without them is stored as it always was; none is said only to take away
 * what the approved box has.
 */
export function hotspotPayloadOf(
  input: SaveHotspotInput,
  kept: KeptHotspot,
): Record<string, unknown> {
  const { row, ring } = hotspotColumns(input);
  const { approved } = kept;
  const line = input.line === undefined ? kept.line : input.line;
  const bound = input.bound === undefined ? kept.bound : input.bound;
  const entryPoints = input.entryPoints ?? kept.entryPoints;
  const isBoundSaid = bound !== undefined && (bound !== null || approved.bound !== null);
  const arePointsSaid =
    entryPoints !== undefined && (entryPoints.length > 0 || approved.entryPoints.length > 0);
  const boundAsSaved = bound === undefined ? approved.bound : bound;
  return {
    version: 1,
    stop: { ...row, line, ...(isBoundSaid ? { bound } : {}) },
    links: hotspotLinks(input, ring, line, boundAsSaved).map((l) => ({
      route_variant_id: l.directionId,
      stop_sequence: l.sequence,
    })),
    ...(arePointsSaid ? { entry_points: entryPoints.map(toStoredEntryPoint) } : {}),
  };
}
