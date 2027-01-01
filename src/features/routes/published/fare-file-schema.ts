import * as z from 'zod/mini';

/**
 * The fares file, `/data/fares.v1.json`, as one contract (docs/published-map-contract.md): the
 * publish writes with it (scripts/publish/fare-file.mjs), the data check and fare-file.ts read with
 * it. It is for the commuter apps, so a new fare reaches a phone without an app update. The website
 * does not load it: fares.ts and rail-fares.ts are where the fares are kept, and the file is made
 * from them. Every amount is in centavos, and every date is Manila's.
 */
export const FARE_FILE_URL = '/data/fares.v1.json';

/** A field added is not a new shape. Anything else is, at a new address (map-file.ts has the rules). */
export const FARE_FILE_SCHEMA = 1;

/** Each entry's first day after the one's before it: the newest that has begun is the one in force. */
const isOldestFirst = (entries: readonly { from: string }[]): boolean =>
  entries.every(({ from }, i) => i === 0 || entries[i - 1].from < from);

/** Each name once: a second entry for a mode or a line would say another fare. */
const isEachOnce = (names: readonly string[]): boolean => new Set(names).size === names.length;

const distanceRuleSchema = z.pipe(
  z.object({
    from: z.iso.date(),
    minimum: z.int().check(z.positive()),
    minimum_km: z.int().check(z.nonnegative()),
    per_km: z.int().check(z.nonnegative()),
    discount_percent: z.int().check(z.minimum(0), z.maximum(100)),
    round_to: z.int().check(z.positive()),
    source: z.string(),
  }),
  z.transform(({ minimum_km, per_km, discount_percent, round_to, ...rule }) => ({
    ...rule,
    minimumKm: minimum_km,
    perKm: per_km,
    discountPercent: discount_percent,
    roundTo: round_to,
  })),
);
export type DistanceRule = z.infer<typeof distanceRuleSchema>;

/** A row for each station ridden from, a column for each ridden to; null where there is no ride. */
const matrixSchema = z.array(z.array(z.nullable(z.int().check(z.nonnegative()))));

/** What the card and the ticket cost, station to station. */
const pricesSchema = z.object({ card: matrixSchema, ticket: matrixSchema }).check(
  z.refine(
    ({ card, ticket }) =>
      card.every((row, i) =>
        row.every((fare, j) => {
          const other = ticket[i]?.[j] ?? null;
          return fare === null || other === null ? fare === other : fare <= other;
        }),
      ),
    'a ticket costs less than the card, or only one of them has a fare',
  ),
);

const stationTableSchema = z.object({
  from: z.iso.date(),
  source: z.string(),
  regular: pricesSchema,
  discounted: pricesSchema,
});
export type StationTable = z.infer<typeof stationTableSchema>;

const lineSchema = z
  .object({
    line: z.string(),
    /** Each station's names, the map's own first. Its place here is its row and its column. */
    stations: z.array(z.array(z.string()).check(z.minLength(1))),
    tables: z
      .array(stationTableSchema)
      .check(z.minLength(1), z.refine(isOldestFirst, 'its tables are not oldest first')),
  })
  .check(
    z.refine(
      ({ stations, tables }) =>
        tables
          .flatMap(({ regular, discounted }) => [regular, discounted])
          .flatMap(({ card, ticket }) => [card, ticket])
          .every(
            (rows) =>
              rows.length === stations.length &&
              rows.every((row) => row.length === stations.length),
          ),
      'a table is not one row and one column for each station',
    ),
  );

export const fareFileSchema = z.pipe(
  z.object({
    schema: z.literal(FARE_FILE_SCHEMA),
    free: z.array(z.object({ mode: z.string() })),
    by_distance: z
      .array(
        z.object({
          mode: z.string(),
          rules: z
            .array(distanceRuleSchema)
            .check(z.minLength(1), z.refine(isOldestFirst, 'its rules are not oldest first')),
        }),
      )
      .check(
        z.refine((modes) => isEachOnce(modes.map(({ mode }) => mode)), 'a mode is listed twice'),
      ),
    by_station: z
      .array(lineSchema)
      .check(
        z.refine((lines) => isEachOnce(lines.map(({ line }) => line)), 'a line is listed twice'),
      ),
  }),
  z.transform(({ by_distance, by_station, ...file }) => ({
    ...file,
    byDistance: by_distance,
    byStation: by_station,
  })),
);
export type FareFile = z.infer<typeof fareFileSchema>;
