import * as z from 'zod/mini';

import type { LngLat } from '@/shared/utils/geo';

import { everyPage, inChunks, inOne, readAvailable, RECORDINGS_A_READ } from './listed-reads';
import { lngLat } from './point-batches';
import { requireSupabase } from './supabase';
import type { Told } from './unavailable-recordings';

/** A hinto of one of the recordings listed. */
export interface ListedHinto {
  contributionId: string;
  at: LngLat;
  seconds: number;
}

const hintosSchema = z.array(
  z.object({ contribution_id: z.string(), lat: z.number(), lng: z.number(), seconds: z.number() }),
);

/** The hintos of the recordings listed; never a withdrawn one's. */
export async function fetchListedHintos(ids: readonly string[]): Promise<Told<ListedHinto[]>> {
  const chunks = await Promise.all(
    inChunks(ids, RECORDINGS_A_READ).map(async (chunk) => {
      const { available, refused } = await readAvailable(chunk);
      if (available.length === 0) return { value: [], available, refused };
      const rows = await everyPage((from, to) =>
        requireSupabase()
          .from('hinto')
          .select('contribution_id, lat, lng, seconds')
          .in('contribution_id', available)
          .order('contribution_id')
          .order('seq')
          .range(from, to),
      );
      const value = hintosSchema.parse(rows).map((row) => ({
        contributionId: row.contribution_id,
        at: lngLat(row.lng, row.lat),
        seconds: row.seconds,
      }));
      return { value, available, refused };
    }),
  );
  return inOne(chunks);
}
