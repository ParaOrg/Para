import type { Fix } from '@/features/routes/model/ride-recording';

import { fixOfRow } from '../recorder/recording-fixes';
import { loadFixes, loadRecordings } from '../storage/recording-store';

/**
 * The fixes a send takes with it, or null when the recording was deleted from this phone, so it is
 * never sent with none. Looked for after its fixes are read, since a delete takes both at once: a
 * recording still here had every fix that was read.
 */
export async function fixesToSend(recordingId: string): Promise<Fix[] | null> {
  const rows = await loadFixes(recordingId);
  const kept = await loadRecordings();
  return kept.some(({ id }) => id === recordingId) ? rows.map(fixOfRow) : null;
}
