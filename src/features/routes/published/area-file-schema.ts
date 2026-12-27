import * as z from 'zod/mini';

import { lngLatSchema } from '../model/geojson-schema';

/**
 * The area files area search reads (`/data/areas/v1/`, built by scripts/areas/build.sh from
 * OpenStreetMap's boundaries), as one contract: the reader parses them with it. The index lists
 * every city, municipality and barangay with the box the camera fits and a point inside it; each
 * area's outline is a file of its own, read only when it is picked. The files say `extract_at`
 * and `license_note`; the app says extractAt and licenseNote.
 */

export const areaKindSchema = z.enum(['city', 'municipality', 'barangay']);
export type AreaKind = z.infer<typeof areaKindSchema>;

export const areaSchema = z.object({
  /** The OpenStreetMap relation or closed way (`r…` or `w…`): also the outline file's name. */
  id: z.string().check(z.regex(/^[rw]\d+$/)),
  name: z.string().check(z.minLength(1)),
  kind: areaKindSchema,
  /** A barangay's city or municipality, by its id; absent on a city or municipality. */
  parent: z.optional(z.string()),
  /** West, south, east, north: rounded outwards, so the camera fits before the outline loads. */
  bbox: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  /** A point surely inside the area: where a barangay's dot goes. */
  label: lngLatSchema,
});
export type Area = z.infer<typeof areaSchema>;

export const areaIndexSchema = z.pipe(
  z.looseObject({
    schema: z.literal(1),
    license: z.string(),
    /** The credit shown beside any area: "© OpenStreetMap contributors". */
    attribution: z.string(),
    license_note: z.string(),
    source: z.string(),
    extract_at: z.string(),
    areas: z.array(areaSchema),
  }),
  z.transform(({ license_note, extract_at, ...rest }) => ({
    ...rest,
    licenseNote: license_note,
    extractAt: extract_at,
  })),
);

/**
 * An area's outline in all its pieces (Caloocan's north and south), each a list of rings. Here, not
 * beside the other GeoJSON schemas: those ride on the public page, which reads no outline.
 */
const outlineGeometrySchema = z.object({
  type: z.literal('MultiPolygon'),
  coordinates: z.array(z.array(z.array(lngLatSchema))),
});
export type AreaOutlineGeometry = z.infer<typeof outlineGeometrySchema>;

/** One area's outline file: a GeoJSON Feature whose geometry is the area in all its pieces. */
export const areaOutlineSchema = z.looseObject({
  type: z.literal('Feature'),
  properties: z.looseObject({ name: z.string(), kind: areaKindSchema, attribution: z.string() }),
  geometry: outlineGeometrySchema,
});
