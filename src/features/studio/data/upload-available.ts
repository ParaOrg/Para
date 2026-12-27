import * as z from 'zod/mini';

import { answered, NOT_ANSWERED } from './answer-limit';
import { requireSupabase } from './supabase';
import type { Tell } from './unavailable-recordings';

/** What the studio says of an upload that is gone, or whose contributor withdrew their consent. */
export const UPLOAD_UNAVAILABLE =
  'This recording is no longer available, so nothing new can be drawn from it.';

/** Why a drawing begun from such an upload is not saved. */
export const DRAWN_FROM_UNAVAILABLE =
  'The recording this drawing began from is no longer available, so it can’t be saved. Discard it, then draw it by hand.';

/** Whether a recording is still available could not be learned, so nothing is begun or saved. */
export class RecordingUncheckedError extends Error {
  /** What went wrong, for words that say themselves what to press. */
  readonly why: string;

  constructor(reason: string, cause: unknown) {
    const why = `The recording could not be checked: ${reason}`;
    super(`${why}. Try again.`, { cause });
    this.why = why;
  }
}

/**
 * Whether something new may still be drawn from an upload, asked of the database each time: its
 * contributor may have withdrawn their consent, or deleted it, since this tab read it. The mark is
 * on the ride itself, and agreeing again never clears it. Given up on past the limit: only a yes
 * begins anything.
 */
export async function isUploadAvailable(id: string, tell: Tell): Promise<boolean> {
  const { data, error } = await answered(
    (signal) =>
      requireSupabase()
        .from('contribution')
        .select('id')
        .eq('id', id)
        .is('consent_withdrawn_at', null)
        .abortSignal(signal),
    NOT_ANSWERED,
  ).catch((err: unknown) => {
    throw new RecordingUncheckedError(err instanceof Error ? err.message : String(err), err);
  });
  if (error) throw new RecordingUncheckedError(error.message, error);
  const isAvailable = z.array(z.object({ id: z.string() })).parse(data).length > 0;
  tell(isAvailable ? { available: [id] } : { refused: [id] });
  return isAvailable;
}
