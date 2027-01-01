import * as z from 'zod/mini';

/**
 * A usage note as the apps and the public map send it to /api/counts, and as the Worker there checks
 * it (docs/adr/0024). Every field is a number with a ceiling, a date, a version or a value from a
 * fixed list, so none can hold a word, a place or an id. A field it doesn't know is dropped.
 *
 * An app in a store sends its shape for months: a change here only adds an optional field, or takes
 * a new `schema` number beside 1.
 */

const COUNT_MAX = 20;
const REFUSED_MAX = 50;

/** The app's `0.1.0`. */
const APP_VERSION = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/;
/** The website's build: git's short id. */
const BUILD_ID = /^[0-9a-f]{10,16}$/;

const count = (min: number, max: number) => z.int().check(z.gte(min), z.lte(max));
/** A field this source doesn't send: a note that holds it is refused. */
const notSent = z.optional(z.never());

const sharedFields = {
  schema: z.literal(1),
  /** The day counted, in Manila. */
  day: z.iso.date(),
  trips: count(0, COUNT_MAX),
  tripsShort: count(0, COUNT_MAX),
  searches: count(0, COUNT_MAX),
  searchesNone: count(0, COUNT_MAX),
  nearEmpty: count(0, COUNT_MAX),
  /** Seconds the map was drawn within; left out when not recorded. */
  mapLoad: z.optional(z.enum(['2', '4', '8', '15', '30', 'none'])),
};

const androidNoteSchema = z
  .object({
    ...sharedFields,
    source: z.literal('android'),
    version: z.string().check(z.regex(APP_VERSION)),
    opens: count(1, COUNT_MAX),
    opensOffline: count(0, COUNT_MAX),
    refused: count(0, REFUSED_MAX),
    isStale: z.boolean(),
    isWeekFirst: z.boolean(),
    /** On the phone's first day alone. */
    firstDay: z.optional(z.enum(['none', 'routes', 'trip'])),
  })
  .check(
    z.refine((note) => note.searchesNone <= note.searches),
    z.refine((note) => note.opensOffline <= note.opens),
    z.refine((note) => note.nearEmpty <= note.opens),
  );

const websiteNoteSchema = z
  .object({
    ...sharedFields,
    source: z.literal('website'),
    version: z.string().check(z.regex(BUILD_ID)),
    /** 1 in a visit's first note, 0 in its later ones, so `nearEmpty` may pass it. */
    opens: count(0, 1),
    opensOffline: notSent,
    refused: notSent,
    isStale: notSent,
    isWeekFirst: notSent,
    firstDay: notSent,
  })
  .check(z.refine((note) => note.searchesNone <= note.searches));

export const usageNoteSchema = z.discriminatedUnion('source', [
  androidNoteSchema,
  websiteNoteSchema,
]);

export type UsageNote = z.infer<typeof usageNoteSchema>;
