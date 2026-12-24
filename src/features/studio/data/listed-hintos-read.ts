import * as z from 'zod/mini';

import type { LngLat } from '@/shared/utils/geo';

import { everyPage, inChunks, readAvailable, RECORDINGS_A_READ } from './listed-reads';
import { lngLat } from './point-batches';
import { requireSupabase } from './supabase';

/** A hinto of one of the recordings listed. */
export interface ListedHinto {
  at: LngLat;
  seconds: number;
}

const hintosSchema = z.array(z.object({ lat: z.number(), lng: z.number(), seconds: z.number() }));

/** The hintos of the recordings listed; never a withdrawn one's. */
export async function fetchListedHintos(ids: readonly string[]): Promise<ListedHinto[]> {
  const chunks = await Promise.all(
    inChunks(ids, RECORDINGS_A_READ).map(async (chunk) => {
      const available = [...(await readAvailable(chunk)).keys()];
      if (available.length === 0) return [];
      const rows = await everyPage((from, to) =>
        requireSupabase()
          .from('hinto')
          .select('lat, lng, seconds')
          .in('contribution_id', available)
          .order('contribution_id')
          .order('seq')
          .range(from, to),
      );
      return hintosSchema.parse(rows);
    }),
  );
  return chunks.flat().map(({ lat, lng, seconds }) => ({ at: lngLat(lng, lat), seconds }));
}
