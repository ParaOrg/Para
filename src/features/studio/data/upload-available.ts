import * as z from 'zod/mini';

import { requireSupabase } from './supabase';
import type { Tell } from './unavailable-recordings';

/** What the studio says of an upload that is gone, or whose contributor withdrew their consent. */
export const UPLOAD_UNAVAILABLE =
  'This recording is no longer available, so nothing new can be drawn from it.';

/** Why a drawing begun from such an upload is not saved. */
export const DRAWN_FROM_UNAVAILABLE =
  'The recording this drawing began from is no longer available, so it can’t be saved. Discard it, then draw it by hand.';

/**
 * Whether something new may still be drawn from an upload, asked of the database each time: its
 * contributor may have withdrawn their consent, or deleted it, since this tab read it. The mark is
 * on the ride itself, and agreeing again never clears it.
 */
export async function isUploadAvailable(id: string, tell: Tell): Promise<boolean> {
  const { data, error } = await requireSupabase()
    .from('contribution')
    .select('id')
    .eq('id', id)
    .is('consent_withdrawn_at', null);
  if (error) throw new Error(`The recording could not be checked: ${error.message}`);
  const isAvailable = z.array(z.object({ id: z.string() })).parse(data).length > 0;
  tell(isAvailable ? { available: [id] } : { refused: [id] });
  return isAvailable;
}
