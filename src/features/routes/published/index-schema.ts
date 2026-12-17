import * as z from 'zod/mini';

import { rawDirectionSchema, toDirection } from '../model/direction-schema';
import { lineStringSchema } from '../model/geojson-schema';
import { hotspotLinkSchema, hotspotSchema } from '../model/hotspot-schema';
import { routeVotesSchema } from '../model/route-vote-schema';

/**
 * The published index (shape 5, map-file.ts MAP_FILE_SCHEMA) as one
 * contract: the reader parses the file with it, the publish validates what
 * it writes with it, and the data check reads with it. The file says
 * `variants`, `stops`, `published_at` and a direction's `overview` and `route_id`, the database's
 * words; the app says directions, hotspots, publishedAt, a direction's
 * `shape` and routeId (CONTEXT.md), so the schema translates as it parses
 * (the rows' own `to…` functions, direction-schema.ts and hotspot-schema.ts).
 * Fields the app does not know pass through at the top level and are
 * dropped from a row: adding a field is not a new shape (map-file.ts has
 * the rules).
 */

/** A direction as the index carries it: its overview, the line thinned at 5 m, under its own name. */
export const indexDirectionSchema = z.pipe(
  z.extend(z.omit(rawDirectionSchema, { shape: true }), {
    overview: z.optional(z.nullable(lineStringSchema)),
  }),
  z.transform(({ overview, ...raw }) => toDirection({ ...raw, shape: overview ?? null })),
);

/** What makes a file a map at all, before its rows are read: the pre-check's shape. */
export const indexOutlineSchema = z.looseObject({
  /** The shape, read before the rest: a number, unless the file is no map of ours. */
  schema: z.optional(z.unknown()),
  published_at: z.string(),
  variants: z.array(z.unknown()),
  stops: z.array(z.unknown()),
  links: z.array(z.unknown()),
});

export const indexSchema = z.pipe(
  z.looseObject({
    /** The shape of this file, MAP_FILE_SCHEMA when written. */
    schema: z.optional(z.number()),
    /** When this content was published. The offline notice reads it. */
    published_at: z.string(),
    /** The data's licence, `ODbL-1.0`. Carried in the file so every copy has it. */
    license: z.optional(z.string()),
    /** The credit a reuser has to keep. */
    attribution: z.optional(z.string()),
    variants: z.array(indexDirectionSchema),
    stops: z.array(hotspotSchema),
    links: z.array(hotspotLinkSchema),
    /**
     * Each route's votes (ADR 0017), by its id: only the routes with enough of them, and only in
     * the index the app reads now. A block the app cannot read is dropped, never the map for it.
     */
    route_votes: z.catch(z.optional(z.record(z.string(), routeVotesSchema)), undefined),
  }),
  z.transform(({ variants, stops, published_at, route_votes, ...rest }) => ({
    ...rest,
    publishedAt: published_at,
    directions: variants,
    hotspots: stops,
    ...(route_votes === undefined ? {} : { routeVotes: route_votes }),
  })),
);

/** The index as the app holds it: each direction with its overview as `shape` until the full line is read. */
export type Index = z.infer<typeof indexSchema>;
