import * as z from 'zod/mini';

import { pointSchema } from '@/features/routes/model/geojson-schema';
import { entryPointSchema, type EntryPoint } from '@/features/routes/model/hotspot-schema';
import { roundLngLat } from '@/shared/utils/line-precision';

/** An entry point as stop_entry_point and a hotspot draft's payload hold it: a GeoJSON point. */
export const storedEntryPointSchema = z.object({
  bound: entryPointSchema.shape.bound,
  point: pointSchema,
});
export type StoredEntryPoint = z.infer<typeof storedEntryPointSchema>;

/** The app's entry point from a stored one. */
export const toEntryPoint = ({ bound, point }: StoredEntryPoint): EntryPoint => ({
  bound,
  at: point.coordinates,
});

/** An entry point as a draft's payload holds it, rounded as an outline's corners are. */
export const toStoredEntryPoint = ({ bound, at }: EntryPoint): StoredEntryPoint => ({
  bound,
  point: { type: 'Point', coordinates: roundLngLat(at) },
});

/** A `stop` row's embed of its entry points, for a select. */
export const ENTRY_POINTS_SELECT = 'stop_entry_point(position, bound, point)';

/** The embed as it is read: the rows come in no order of their own. */
export const entryPointRowsSchema = z.array(
  z.extend(storedEntryPointSchema, { position: z.number() }),
);

/** The embed's rows as entry points, in the order an editor gave them. */
export const entryPointsOfRows = (rows: z.infer<typeof entryPointRowsSchema>): EntryPoint[] =>
  [...rows].sort((a, b) => a.position - b.position).map(toEntryPoint);
