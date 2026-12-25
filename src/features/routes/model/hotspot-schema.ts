import * as z from 'zod/mini';

import { lngLatSchema, pointSchema, polygonSchema } from './geojson-schema';

/**
 * A hotspot's rows as they enter the app: from the published index (the
 * reader parses with these) and from the studio's live reads. The file and
 * the database say `stop_id` and `created_at`; the app says hotspotId and
 * createdAt (CONTEXT.md). The raw schemas describe what comes in, the `to…`
 * functions translate, and the schemas the app parses with are the two piped.
 * The types the app uses derive from them; hotspots.ts re-exports them beside
 * the functions.
 */

/** Mirrors the `stop_kind` enum in supabase/migrations/0004_stop_hotspot.sql. */
const hotspotKindSchema = z.enum(['terminal', 'hintuan']);
export type HotspotKind = z.infer<typeof hotspotKindSchema>;

export const boundSchema = z.enum(['Northbound', 'Southbound', 'Eastbound', 'Westbound']);

/** A station's entrance: where it is, and the bound it leads to. */
export const entryPointSchema = z.object({
  bound: z.union([boundSchema, z.literal('Both')]),
  at: lngLatSchema,
});
export type EntryPoint = z.infer<typeof entryPointSchema>;

/** A hotspot as the index carries it (and the `stop` table). */
const rawHotspotSchema = z.object({
  id: z.string(),
  name: z.string(),
  informal: z.nullable(z.string()),
  aliases: z.array(z.string()),
  kind: hotspotKindSchema,
  point: pointSchema,
  area: z.nullable(polygonSchema),
  note: z.nullable(z.string()),
  created_at: z.string(),
  line: z.optional(z.nullable(z.string())),
  // A value this app cannot read drops the field: the box is on the map without it.
  bound: z.catch(z.optional(z.nullable(boundSchema)), undefined),
  entry_points: z.catch(z.optional(z.array(entryPointSchema)), undefined),
});
type RawHotspot = z.infer<typeof rawHotspotSchema>;

/** The app's hotspot from a row: the same facts, the glossary's names. */
export const toHotspot = (raw: RawHotspot) => ({
  id: raw.id,
  /** The name: what is written on the ground, "SM Fairview Terminal B". */
  name: raw.name,
  /**
   * The informal name: what people say, "SM Fairview". Optional;
   * `hotspotLabel` falls back to the name. The route name reads this (R1),
   * and boxes that share it are one place to a commuter, whatever is written
   * on each — a terminal and two hintuans under one informal name. 0007; the
   * owner's words for the two names.
   */
  informal: raw.informal,
  /** Other ways people say the same place, for a search or a suggestion list. */
  aliases: raw.aliases,
  kind: raw.kind,
  point: raw.point,
  /** Null only for legacy point-only hotspots (none exist). */
  area: raw.area,
  note: raw.note,
  createdAt: raw.created_at,
  /**
   * The line this hintuan is a station of: a train's, 'LRT-1' (0011), or the
   * ferry's, 'PRFS' (0012); null for every other hintuan and every terminal.
   * Of the lines, only that one stops here; a road route that passes it does
   * too (servedBy). Absent from files published before.
   */
  ...(raw.line === undefined ? {} : { line: raw.line }),
  /** The one way of travel a road box serves (ADR 0021); absent when it serves every way. */
  ...(raw.bound ? { bound: raw.bound } : {}),
  /** A station's entrances; absent when none are marked. */
  ...(raw.entry_points ? { entryPoints: raw.entry_points } : {}),
});

/** A hotspot as the public map shows it. */
export const hotspotSchema = z.pipe(rawHotspotSchema, z.transform(toHotspot));
export type Hotspot = ReturnType<typeof toHotspot> & {
  /** The directions that stop here, on a box with a bound once the links are read (withDirections). */
  directionIds?: readonly string[];
};

/** The `stop` row as the editor reads it: the same hotspot, every editor may change every row (0015). */
export const hotspotRowSchema = hotspotSchema;
export type HotspotRow = Hotspot;

/** One row of route_stop as the file and the table carry it. */
const rawHotspotLinkSchema = z.object({
  route_variant_id: z.string(),
  stop_id: z.string(),
  stop_sequence: z.number(),
});
export type RawHotspotLink = z.infer<typeof rawHotspotLinkSchema>;

/** A link: this direction passes through (or stages at) this hotspot, `sequence` where along its line. */
export const toHotspotLink = (raw: RawHotspotLink) => ({
  directionId: raw.route_variant_id,
  hotspotId: raw.stop_id,
  sequence: raw.stop_sequence,
});
export const hotspotLinkSchema = z.pipe(rawHotspotLinkSchema, z.transform(toHotspotLink));
export type HotspotLink = ReturnType<typeof toHotspotLink>;
