import * as z from 'zod/mini';

import type { ContributionMark } from './contribution-events';
import { everyPage, inChunks, inOne, readAvailable, RECORDINGS_A_READ } from './listed-reads';
import { BATCH_COLUMNS, batchSchema, decodeTrail, lngLat, type TrailPoint } from './point-batches';
import { requireSupabase } from './supabase';
import type { Told } from './unavailable-recordings';

/** Batches of points asked for in one request: each holds up to 600 points. */
const BATCHES_A_READ = 20;

/** The stops flagged in one batch's time, with the points to place them on. */
export interface ListedFlags {
  contributionId: string;
  trail: TrailPoint[];
  marks: ContributionMark[];
}

const headsSchema = z.array(
  z.object({
    contribution_id: z.string(),
    seq: z.number(),
    first_at: z.string(),
    first_lat: z.number(),
    first_lng: z.number(),
  }),
);
type Head = z.infer<typeof headsSchema>[number];

interface FlaggedBatch {
  head: Head;
  /** The batch after it: a stop flagged between the two is placed between them. */
  next: Head | undefined;
  marks: ContributionMark[];
}

/** Which batches the stops were flagged in: the last one begun by then, or the first. */
export function batchesFlagged(
  heads: readonly Head[],
  marks: readonly ContributionMark[],
): FlaggedBatch[] {
  const inOrder = [...heads].sort((a, b) => a.seq - b.seq);
  return inOrder.flatMap((head, i) => {
    const next = inOrder[i + 1];
    const from = i === 0 ? -Infinity : Date.parse(head.first_at);
    const to = next ? Date.parse(next.first_at) : Infinity;
    const within = marks.filter(({ at }) => at >= from && at < to);
    return within.length > 0 ? [{ head, next, marks: within }] : [];
  });
}

const keyOf = (row: { contribution_id: string; seq: number }) =>
  `${row.contribution_id}:${row.seq}`;
const keyedBatchesSchema = z.array(z.extend(batchSchema, { contribution_id: z.string() }));

async function readFlagged(batches: readonly FlaggedBatch[]): Promise<ListedFlags[]> {
  const { data, error } = await requireSupabase()
    .from('point_batch')
    .select(`contribution_id, ${BATCH_COLUMNS}`)
    .or(
      batches
        .map(({ head }) => `and(contribution_id.eq.${head.contribution_id},seq.eq.${head.seq})`)
        .join(','),
    );
  if (error) throw new Error(error.message);
  const read = new Map(keyedBatchesSchema.parse(data).map((row) => [keyOf(row), row]));
  return batches.flatMap(({ head, next, marks }) => {
    const batch = read.get(keyOf(head));
    if (!batch) return [];
    const after: TrailPoint[] = next
      ? [
          {
            time: Date.parse(next.first_at),
            at: lngLat(next.first_lng / 1e6, next.first_lat / 1e6),
            accuracyM: 0,
          },
        ]
      : [];
    return [
      { contributionId: head.contribution_id, trail: [...decodeTrail([batch]), ...after], marks },
    ];
  });
}

/**
 * The stops flagged in the recordings listed, never a withdrawn one's. A stop is kept as its time
 * alone, so the points of the batch it fell in are read to place it, and no others.
 */
export async function fetchListedFlags(ids: readonly string[]): Promise<Told<ListedFlags[]>> {
  const chunks = await Promise.all(
    inChunks(ids, RECORDINGS_A_READ).map(async (chunk) => {
      const { value: marksOfEach, available, refused } = await readAvailable(chunk);
      const marked = new Map([...marksOfEach].filter(([, marks]) => marks.length > 0));
      if (marked.size === 0) return { value: [], available, refused };
      const heads = headsSchema.parse(
        await everyPage((from, to) =>
          requireSupabase()
            .from('point_batch')
            .select('contribution_id, seq, first_at, first_lat, first_lng')
            .in('contribution_id', [...marked.keys()])
            .order('contribution_id')
            .order('seq')
            .range(from, to),
        ),
      );
      const value = [...marked].flatMap(([id, marks]) =>
        batchesFlagged(
          heads.filter((head) => head.contribution_id === id),
          marks,
        ),
      );
      return { value, available, refused };
    }),
  );
  const flagged = inOne(chunks);
  const reads = await Promise.all(inChunks(flagged.value, BATCHES_A_READ).map(readFlagged));
  return { ...flagged, value: reads.flat() };
}
