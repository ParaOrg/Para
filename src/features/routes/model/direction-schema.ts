import * as z from 'zod/mini';

import { lineStringSchema } from './geojson-schema';

/**
 * A direction's rows as they enter the app: from the published index (the reader parses with
 * these, its overview standing in for the line) and from the studio's live reads. The file and the
 * database say `route_id`, `direction_name` and `head_stop_id`; the app says routeId, name and
 * headHotspotId (CONTEXT.md). The raw schemas describe what comes in, the `to…` functions
 * translate, and the schemas the app parses with are the two piped. The types the app uses derive
 * from them; routes.ts re-exports them beside the functions. The editor's own rows are in
 * direction-row-schema.ts, so the public page, which never reads them, does not carry them.
 */

/** Mirrors the `transport_mode` enum in supabase/migrations/0001_init.sql, 0012 and edsa_carousel. */
export const transportModeSchema = z.enum([
  'jeepney',
  'e_jeepney',
  'uv_express',
  'bus',
  'p2p',
  'tricycle',
  'lrt',
  'mrt',
  'ferry',
  'busway',
]);
export type TransportMode = z.infer<typeof transportModeSchema>;

export const confidenceSchema = z.enum(['drawn', 'verified']);

/**
 * A loop has neither end and every other route has both (0021's route_loop_ends
 * check, held here too so a file or a read that breaks it is refused, not guessed at).
 */
export const hasEndsOfItsKind = (r: {
  head_stop_id: string | null;
  tail_stop_id: string | null;
  is_loop?: boolean;
}): boolean =>
  r.is_loop === true
    ? r.head_stop_id === null && r.tail_stop_id === null
    : r.head_stop_id !== null && r.tail_stop_id !== null;
export const ENDS_OF_ITS_KIND = 'A loop has no ends; any other route has both.';

/**
 * The parent route as the index carries it. `name` is not a column: it is
 * generated from the two end hotspots by whoever reads the rows — the studio
 * after loading (live.ts), the publish script before writing the file.
 */
const rawRouteSummarySchema = z
  .object({
    id: z.string(),
    signboard: z.nullable(z.string()),
    long_name: z.nullable(z.string()),
    mode: transportModeSchema,
    fare_note: z.nullable(z.string()),
    head_stop_id: z.nullable(z.string()),
    tail_stop_id: z.nullable(z.string()),
    via: z.nullable(z.string()),
    name: z.string(),
    route_code: z.optional(z.nullable(z.string())),
    /** True only on a loop, and then only in the file: a row without it is a route with ends. */
    is_loop: z.optional(z.boolean()),
  })
  .check(z.refine(hasEndsOfItsKind, ENDS_OF_ITS_KIND));
type RawRouteSummary = z.infer<typeof rawRouteSummarySchema>;

const toRouteSummary = (raw: RawRouteSummary) => ({
  id: raw.id,
  /**
   * What is painted on the windshield. Optional (0006): the generated name
   * makes a route recognisable, which leaves the signboard as the observed
   * fact it really is — filled in when the editor is sure of it, rather than
   * invented at save time.
   */
  signboard: raw.signboard,
  longName: raw.long_name,
  mode: raw.mode,
  fareNote: raw.fare_note,
  /**
   * The two ends, as hotspots. The name is generated from them; see routeName.
   * Both null on a loop, which has neither (0021).
   */
  headHotspotId: raw.head_stop_id,
  tailHotspotId: raw.tail_stop_id,
  /**
   * Set (true) only on a loop: goes round one way, no head, no tail, one
   * direction, called by its signboard, shown as Ikot. Absent on every other
   * route, so a two-ended route's row is what it always was.
   */
  ...(raw.is_loop ? { isLoop: true as const } : {}),
  /** Set only when another route shares both ends by a different road. */
  via: raw.via,
  name: raw.name,
  /** The train line, 'LRT-1', for a rail route (0011). Absent from files published before it. */
  ...(raw.route_code === undefined ? {} : { routeCode: raw.route_code }),
});
export type RouteSummary = ReturnType<typeof toRouteSummary>;

/** One direction as the index carries it, less its overview-for-shape (index-schema.ts does that). */
export const rawDirectionSchema = z.object({
  id: z.string(),
  route_id: z.string(),
  direction_name: z.nullable(z.string()),
  origin_terminal: z.nullable(z.string()),
  destination_terminal: z.nullable(z.string()),
  shape: z.nullable(lineStringSchema),
  reversed: z.boolean(),
  confidence: confidenceSchema,
  route: rawRouteSummarySchema,
  metres: z.optional(z.nullable(z.number())),
  signboards: z.optional(z.readonly(z.array(z.string()))),
  lane_side: z.catch(z.optional(z.literal([1, -1])), undefined),
});
type RawDirection = z.infer<typeof rawDirectionSchema>;

/**
 * One direction as the public map needs it: its line and what its card shows.
 * No control points or segments — those exist for editing.
 */
export const toDirection = (raw: RawDirection) => ({
  id: raw.id,
  routeId: raw.route_id,
  /** `SM Fairview → Tala`, generated (directionName); null on a file from before names were generated. */
  name: raw.direction_name,
  originTerminal: raw.origin_terminal,
  destinationTerminal: raw.destination_terminal,
  /**
   * Null until this direction is drawn. Saving one direction creates the other at once as an
   * empty slot, so the card can always be flipped and the studio lists what is still undrawn. 0006.
   */
  shape: raw.shape,
  /** false = head to tail, true = the way back. Exactly two per route. */
  reversed: raw.reversed,
  confidence: raw.confidence,
  route: toRouteSummary(raw.route),
  /**
   * The ride's length in metres, measured on its full line: the published index carries it, so a
   * trip's Distance and fare never read an overview. Absent from the studio's whole-line rows.
   */
  ...(raw.metres === undefined ? {} : { metres: raw.metres }),
  /**
   * Its signboards as pictures, in order (0010): file names — in the studio's bucket for the
   * editor, beside the map (/data/signboards/, from R2: ADR 0016) for the public. Absent when it
   * has none.
   */
  ...(raw.signboards === undefined ? {} : { signboards: raw.signboards }),
  /** The side of the road its stripe takes, off the centre lane (lanes.ts); absent or bad, +1. */
  ...(raw.lane_side === undefined ? {} : { laneSide: raw.lane_side }),
});
export type Direction = ReturnType<typeof toDirection>;
