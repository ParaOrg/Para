import * as z from 'zod/mini';

import {
  ENDS_OF_ITS_KIND,
  confidenceSchema,
  hasEndsOfItsKind,
  transportModeSchema,
} from './direction-schema';
import { lineStringSchema } from './geojson-schema';

/*
 * The studio's rows, as its live reads return them (direction-schema.ts holds the published
 * index's). Apart from direction-schema.ts so that only the studio's chunks carry them: the public
 * page reads the index alone.
 */

/**
 * The `route` table's row, every column: what the editor reads (route:route(*)).
 * A nullable column may also be absent: a stand-in for the database (the
 * suites') or a select that names fewer columns reads the same as null.
 */
const absentOrNull = (schema: z.ZodMiniString) => z.optional(z.nullable(schema));
const rawRouteRowSchema = z
  .object({
    id: z.string(),
    signboard: absentOrNull(z.string()),
    route_code: absentOrNull(z.string()),
    short_name: absentOrNull(z.string()),
    long_name: absentOrNull(z.string()),
    mode: transportModeSchema,
    fare_note: absentOrNull(z.string()),
    fare_as_of: absentOrNull(z.string()),
    head_stop_id: z.nullable(z.string()),
    tail_stop_id: z.nullable(z.string()),
    via: absentOrNull(z.string()),
    is_loop: z.optional(z.boolean()),
  })
  .check(z.refine(hasEndsOfItsKind, ENDS_OF_ITS_KIND));
type RawRouteRow = z.infer<typeof rawRouteRowSchema>;

const toRouteRow = (raw: RawRouteRow) => ({
  id: raw.id,
  signboard: raw.signboard ?? null,
  routeCode: raw.route_code ?? null,
  shortName: raw.short_name ?? null,
  longName: raw.long_name ?? null,
  mode: raw.mode,
  fareNote: raw.fare_note ?? null,
  fareAsOf: raw.fare_as_of ?? null,
  headHotspotId: raw.head_stop_id,
  tailHotspotId: raw.tail_stop_id,
  ...(raw.is_loop ? { isLoop: true as const } : {}),
  via: raw.via ?? null,
});
export type RouteRow = ReturnType<typeof toRouteRow>;

/** What a line borrowed (Extend, 0008): which part of *this* line came from its parent. */
const borrowPartSchema = z.enum(['start', 'end']);

/** Which part of the parent the new line keeps, in the parent's stored order. */
export type BorrowPart = z.infer<typeof borrowPartSchema>;

/**
 * The `route_variant` row as the editor lists it (live.ts DIRECTION_SELECT):
 * every column but the drawing, its parent route whole. `direction_name` is
 * null until nameDirections fills it in.
 */
export const rawDirectionRowSchema = z.object({
  id: z.string(),
  route_id: z.string(),
  direction_name: z.nullable(z.string()),
  origin_terminal: z.nullable(z.string()),
  destination_terminal: z.nullable(z.string()),
  shape: z.nullable(lineStringSchema),
  reversed: z.boolean(),
  confidence: confidenceSchema,
  updated_at: z.string(),
  borrowed_from: z.optional(z.nullable(z.string())),
  borrowed_part: z.optional(z.nullable(borrowPartSchema)),
  borrowed_m: z.optional(z.nullable(z.number())),
  signboards: z.optional(z.nullable(z.array(z.string()))),
  route: rawRouteRowSchema,
});
type RawDirectionRow = z.infer<typeof rawDirectionRowSchema>;

/** The editor's direction, before nameDirections: its route without a name. */
export const toUnnamedDirectionRow = (raw: RawDirectionRow) => ({
  id: raw.id,
  routeId: raw.route_id,
  name: raw.direction_name,
  originTerminal: raw.origin_terminal,
  destinationTerminal: raw.destination_terminal,
  shape: raw.shape,
  reversed: raw.reversed,
  confidence: raw.confidence,
  updatedAt: raw.updated_at,
  /**
   * Set when this line was started from part of another direction's (Extend,
   * 0008): which one, which part of *this* line it is ('start' or 'end'), and
   * how many metres of it still run on the other's. The borrowed part is a
   * copy; this only remembers where it came from. Optional so fixtures and
   * rows read before 0008 need not carry it.
   */
  ...(raw.borrowed_from === undefined ? {} : { borrowedFrom: raw.borrowed_from }),
  ...(raw.borrowed_part === undefined ? {} : { borrowedPart: raw.borrowed_part }),
  ...(raw.borrowed_m === undefined ? {} : { borrowedMetres: raw.borrowed_m }),
  ...(raw.signboards == null ? {} : { signboards: raw.signboards }),
  route: toRouteRow(raw.route),
});
export type UnnamedDirectionRow = ReturnType<typeof toUnnamedDirectionRow>;
