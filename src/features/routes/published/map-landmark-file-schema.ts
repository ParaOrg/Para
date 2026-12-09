import * as z from 'zod/mini';

/**
 * The map's landmarks file (`/data/map-landmarks.v1.json`, built by scripts/landmarks/build.sh
 * with scripts/map-landmarks/), as one contract: the reader parses the file with it. Each row is
 * a big place OpenStreetMap maps, which the map names from city zoom: its id, its kind, its
 * point, the zoom it first shows at, its size in hectares and its name.
 */

export const MAP_LANDMARK_KINDS = [
  'airport',
  'airport-terminal',
  'mall',
  'university',
  'hospital',
  'park',
] as const;

const mapLandmarkRowSchema = z.pipe(
  z.tuple([
    /** The OpenStreetMap element: `n`, `w` or `r` and its number. */
    z.string().check(z.regex(/^[nwr]\d+$/)),
    z.enum(MAP_LANDMARK_KINDS),
    z.number(),
    z.number(),
    z.number(),
    z.number(),
    z.string(),
  ]),
  z.transform(([osmId, kind, lng, lat, fromZoom, areaHa, name]) => ({
    osmId,
    kind,
    point: [lng, lat] as const,
    fromZoom,
    areaHa,
    name,
  })),
);
export type MapLandmark = z.infer<typeof mapLandmarkRowSchema>;

export const mapLandmarkFileSchema = z.object({
  schema: z.literal(1),
  license: z.string(),
  /** The credit the map shows: "© OpenStreetMap contributors". */
  attribution: z.string(),
  landmarks: z.array(mapLandmarkRowSchema),
});
export type MapLandmarkFile = z.infer<typeof mapLandmarkFileSchema>;
