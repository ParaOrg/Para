import * as z from 'zod/mini';

import { marksOf, type ContributionMark } from './contribution-events';
import { requireSupabase } from './supabase';
import type { Told } from './unavailable-recordings';

/** Recordings asked about in one request: a request line holding hundreds of ids is too long. */
export const RECORDINGS_A_READ = 50;
/** The rows the database gives one request at most. */
const ROWS_A_READ = 1000;

export const inChunks = <T>(items: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size),
  );

/** Every page of a read, asked for until one comes back short. */
export async function everyPage(
  read: (
    from: number,
    to: number,
  ) => PromiseLike<{
    data: unknown[] | null;
    error: { message: string } | null;
  }>,
): Promise<unknown[]> {
  const rows: unknown[] = [];
  for (;;) {
    const { data, error } = await read(rows.length, rows.length + ROWS_A_READ - 1);
    if (error) throw new Error(error.message);
    const page = data ?? [];
    rows.push(...page);
    if (page.length < ROWS_A_READ) return rows;
  }
}

const eventsSchema = z.array(z.object({ id: z.string(), events: z.unknown() }));

/** The marks of those of `ids` that may still be drawn from: a withdrawn one is refused. */
export async function readAvailable(
  ids: readonly string[],
): Promise<Told<Map<string, ContributionMark[]>>> {
  const { data, error } = await requireSupabase()
    .from('contribution')
    .select('id, events')
    .in('id', [...ids])
    .is('consent_withdrawn_at', null);
  if (error) throw new Error(error.message);
  const value = new Map(eventsSchema.parse(data).map((row) => [row.id, marksOf(row.events)]));
  return { value, available: [...value.keys()], refused: ids.filter((id) => !value.has(id)) };
}

/** The answers of a read made a chunk at a time, as one. */
export const inOne = <T>(chunks: readonly Told<T[]>[]): Told<T[]> => ({
  value: chunks.flatMap(({ value }) => value),
  available: chunks.flatMap(({ available }) => available),
  refused: chunks.flatMap(({ refused = [] }) => refused),
});
