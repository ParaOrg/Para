import * as z from 'zod/mini';

import { marksOf, partsOf, type ContributionPart } from './contribution-events';
import {
  AVAILABLE_COLUMNS,
  contributionRowSchema,
  newestFirst,
  WITHDRAWN_COLUMNS,
  type ContributionRow,
} from './contribution-rows';
import { BATCH_COLUMNS, batchSchema, decodeTrail, lngLat, type TrailPoint } from './point-batches';
import { requireSupabase } from './supabase';
import { isUploadAvailable } from './upload-available';

/** How far back the Contributors map looks, in days. */
export const CONTRIBUTION_PERIODS = [7, 30, 90] as const;
export type ContributionPeriod = (typeof CONTRIBUTION_PERIODS)[number];

/** The newest this many in a period: the map never asks for a whole table. */
export const CONTRIBUTION_LIMIT = 500;

/** One recording, as the list reads it: its phone's six characters, never a name. */
export type Contribution = ContributionRow;

export interface ContributionList {
  contributions: Contribution[];
  /** Whether the period held more than the newest CONTRIBUTION_LIMIT. */
  isCut: boolean;
}

/**
 * The recordings received in the last `days`, newest first, the hidden ones only
 * when asked for. Editors only: anyone else reads none.
 *
 * Asked in two requests, so the line of a ride whose contributor withdrew their consent is never
 * asked for: those rides without where they are, beside all the others with it.
 */
export async function fetchContributions(
  days: ContributionPeriod,
  showHidden: boolean,
  now = Date.now(),
): Promise<ContributionList> {
  const since = new Date(now - days * 86_400_000).toISOString();
  const newest = (isWithdrawn: boolean) => {
    const all = requireSupabase()
      .from('contribution')
      .select(isWithdrawn ? WITHDRAWN_COLUMNS : AVAILABLE_COLUMNS)
      .gte('received_at', since);
    const half = isWithdrawn
      ? all.not('consent_withdrawn_at', 'is', null)
      : all.is('consent_withdrawn_at', null);
    return (showHidden ? half : half.is('hidden_at', null))
      .order('received_at', { ascending: false })
      .order('id')
      .limit(CONTRIBUTION_LIMIT + 1);
  };
  const [available, withdrawn] = await Promise.all([newest(false), newest(true)]);
  const error = available.error ?? withdrawn.error;
  if (error) throw new Error(`The recordings could not be read: ${error.message}`);
  const allRows = newestFirst(
    z.array(contributionRowSchema).parse(available.data),
    z.array(contributionRowSchema).parse(withdrawn.data),
  );
  return {
    contributions: allRows.slice(0, CONTRIBUTION_LIMIT),
    isCut: allRows.length > CONTRIBUTION_LIMIT,
  };
}

const hintoSchema = z.pipe(
  z.object({
    seq: z.number(),
    started_at: z.string(),
    seconds: z.number(),
    lat: z.number(),
    lng: z.number(),
  }),
  z.transform((h) => ({
    seq: h.seq,
    startedAt: Date.parse(h.started_at),
    seconds: h.seconds,
    at: lngLat(h.lng, h.lat),
  })),
);
export type ContributionHinto = z.infer<typeof hintoSchema>;

export interface ContributionDetail {
  /** False once its contributor withdrew their consent, or it is deleted: then nothing of it is read. */
  isAvailable: boolean;
  trail: TrailPoint[];
  hintos: ContributionHinto[];
  /** The stops flagged, oldest first, with their notes; each is placed on the trail by its time. */
  marks: ReturnType<typeof marksOf>;
  /** Its walk and ride parts, in time order; one sent before Lakad and Sakay is one ride. */
  parts: ContributionPart[];
}

const eventsRowSchema = z.object({
  events: z.unknown(),
  started_at: z.string(),
  ended_at: z.string(),
});

/**
 * One recording's whole trail, its hintos, its marks and its walk and ride parts. Whether it may still
 * be drawn from is asked first, so a withdrawn ride's points are never asked for.
 */
export async function fetchContributionDetail(id: string): Promise<ContributionDetail> {
  if (!(await isUploadAvailable(id)))
    return { isAvailable: false, trail: [], hintos: [], marks: [], parts: [] };
  const client = requireSupabase();
  const [batches, hintos, events] = await Promise.all([
    client.from('point_batch').select(BATCH_COLUMNS).eq('contribution_id', id).order('seq'),
    client
      .from('hinto')
      .select('seq, started_at, seconds, lat, lng')
      .eq('contribution_id', id)
      .order('seq'),
    client.from('contribution').select('id, events, started_at, ended_at').eq('id', id),
  ]);
  if (batches.error) throw new Error(`The trail could not be read: ${batches.error.message}`);
  if (hintos.error) throw new Error(`The hintos could not be read: ${hintos.error.message}`);
  if (events.error) throw new Error(`The marks could not be read: ${events.error.message}`);
  const row = z.array(eventsRowSchema).parse(events.data)[0];
  return {
    isAvailable: true,
    trail: decodeTrail(z.array(batchSchema).parse(batches.data)),
    hintos: z.array(hintoSchema).parse(hintos.data),
    marks: marksOf(row?.events),
    parts: row ? partsOf(row.events, Date.parse(row.started_at), Date.parse(row.ended_at)) : [],
  };
}
