import * as z from 'zod/mini';

import { hotspotLinkSchema, hotspotRowSchema } from '@/features/routes/model/hotspot-schema';
import type { HotspotLink, HotspotRow } from '@/features/routes/model/hotspots';
import { withDirections } from '@/features/routes/model/skips-box';

import { ENTRY_POINTS_SELECT, entryPointRowsSchema, entryPointsOfRows } from './entry-points';
import { parsed, readAll } from './read-all';
import { getSupabase, type StudioClient } from './supabase';

/** A row with its entry points under the name the published file gives them; none, or unreadable ones, are left out. */
const rowWithEntryPointsSchema = z.pipe(
  z.looseObject({ stop_entry_point: z.catch(z.optional(entryPointRowsSchema), undefined) }),
  z.transform(({ stop_entry_point: rows = [], ...row }) =>
    rows.length > 0 ? { ...row, entry_points: entryPointsOfRows(rows) } : row,
  ),
);

/** `stop` rows (readHotspotRows) as the app's hotspots. */
export const hotspotsOfRows = (rows: readonly unknown[]): HotspotRow[] =>
  parsed(
    hotspotRowSchema,
    rows.map((row) => rowWithEntryPointsSchema.parse(row)),
    'hotspot',
  );

/** Every `stop` row on the map with its entry points, or those of `ids`, as the table has them now: never a read begun before. */
export async function readHotspotRows(
  client: StudioClient,
  ids?: readonly string[],
): Promise<unknown[]> {
  const query = () => client.from('stop').select(`*, ${ENTRY_POINTS_SELECT}`, { count: 'exact' });
  const rows = await readAll<unknown>((from, to) =>
    (ids ? query().in('id', ids) : query())
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, to),
  );
  return rows.filter(
    (row) => z.object({ status: z.optional(z.string()) }).parse(row).status !== 'taken_down',
  );
}

/**
 * Every hotspot, in full. Public: RLS allows anyone to read.
 *
 * Both hooks load at once — the directions need the hotspots to name
 * themselves, the hotspots hook needs them to draw — so a read already in
 * flight is shared, not repeated by each (two reads a load, four under
 * StrictMode). The next load, after it settles, reads afresh.
 */
let hotspotsInFlight: Promise<HotspotRow[]> | null = null;
export function listHotspots(): Promise<HotspotRow[]> {
  const client = getSupabase();
  if (!client) return Promise.resolve([]);
  if (hotspotsInFlight) return hotspotsInFlight;
  const read = readHotspotRows(client).then(hotspotsOfRows);
  hotspotsInFlight = read;
  const settle = () => {
    if (hotspotsInFlight === read) hotspotsInFlight = null;
  };
  read.then(settle, settle);
  return read;
}

/** Every hotspot ↔ direction link. Public read. */
async function listHotspotLinks(): Promise<HotspotLink[]> {
  const client = getSupabase();
  if (!client) return [];
  const rows = await readAll<unknown>((from, to) =>
    client
      .from('route_stop')
      .select('route_variant_id, stop_id, stop_sequence', { count: 'exact' })
      .order('route_variant_id')
      .order('stop_sequence')
      .order('stop_id')
      .range(from, to),
  );
  return parsed(hotspotLinkSchema, rows, 'link');
}

/** What the editor's hotspots hook loads. Module-level, so it never changes between renders. */
export const loadHotspotsFromSupabase = async (): Promise<{
  hotspots: HotspotRow[];
  links: HotspotLink[];
}> => {
  const [hotspots, links] = await Promise.all([listHotspots(), listHotspotLinks()]);
  return { hotspots: withDirections(hotspots, links), links };
};
