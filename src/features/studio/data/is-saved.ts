import type { DraftKind } from './review-schema';
import { requireSupabase } from './supabase';

/** Whether a route or a hotspot is in the published rows, on the map or taken off it. */
export async function isSaved(kind: DraftKind, id: string): Promise<boolean> {
  const table = kind === 'route' ? 'route' : 'stop';
  const { data, error } = await requireSupabase().from(table).select('id').eq('id', id);
  if (error) throw new Error(`Para could not check whether it is on the map: ${error.message}`);
  return data.length > 0;
}
