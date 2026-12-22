import * as z from 'zod/mini';

import { lngLatSchema } from '../model/geojson-schema';
import { areaSchema } from '../published/area-file-schema';
import { landmarkKindSchema } from '../published/landmark-file-schema';

/** What a recent pick opens again: a route, a Para box, a landmark, an area or a street. */
const recentOpenSchema = z.union([
  z.object({ kind: z.literal('route'), routeId: z.string() }),
  z.object({ kind: z.literal('hotspot'), hotspotId: z.string() }),
  z.object({
    kind: z.literal('landmark'),
    id: z.string(),
    landmarkKind: landmarkKindSchema,
    point: lngLatSchema,
    /** Where its routes near here look from: its point, and a street's points along it. */
    reach: z.array(lngLatSchema),
  }),
  z.object({ kind: z.literal('area'), area: areaSchema, parentName: z.nullable(z.string()) }),
  z.object({
    kind: z.literal('street'),
    id: z.string(),
    point: lngLatSchema,
    box: z.optional(z.tuple([z.number(), z.number(), z.number(), z.number()])),
  }),
]);

/** One pick, as its row said it when it was picked, and what it opens. */
export const recentPickSchema = z.object({
  /** What it opens, as one key: the same place picked again takes the old entry's place. */
  key: z.string(),
  name: z.string(),
  /** Its kind in words ("LRT-2 station", "Mall"), as the row said it. */
  detail: z.string(),
  open: recentOpenSchema,
});
export type RecentPick = z.infer<typeof recentPickSchema>;
