import * as z from 'zod/mini';

import type { LngLat } from '@/shared/utils/geo';

export const lngLat = (lng: number, lat: number): LngLat => [lng, lat];

const BATCH = {
  seq: z.number(),
  first_at: z.string(),
  first_lat: z.number(),
  first_lng: z.number(),
  dt_ms: z.array(z.number()),
  dlat: z.array(z.number()),
  dlng: z.array(z.number()),
  accuracy_m: z.array(z.number()),
};
export const BATCH_COLUMNS = Object.keys(BATCH).join(', ');
export const batchSchema = z.object(BATCH);
type Batch = z.infer<typeof batchSchema>;

export interface TrailPoint {
  time: number;
  at: LngLat;
  /** The phone's own estimate of the fix's error, in metres. */
  accuracyM: number;
}

/** The points the phone sent, back in degrees and milliseconds: each batch starts absolute, the rest are steps. */
export function decodeTrail(batches: readonly Batch[]): TrailPoint[] {
  return [...batches]
    .sort((a, b) => a.seq - b.seq)
    .flatMap((batch) => {
      let time = Date.parse(batch.first_at);
      let lat = batch.first_lat;
      let lng = batch.first_lng;
      return batch.dt_ms.map((dt, i) => {
        if (i > 0) {
          time += dt;
          lat += batch.dlat[i] ?? 0;
          lng += batch.dlng[i] ?? 0;
        }
        // A fix with no accuracy is not trusted; the database never stores one.
        const accuracyM = batch.accuracy_m[i] ?? Infinity;
        return { time, at: lngLat(lng / 1e6, lat / 1e6), accuracyM };
      });
    });
}
