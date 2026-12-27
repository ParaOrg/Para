import type { Fix } from '@/features/routes/model/ride-recording';

import { fixesOfRide } from '../recorder/recording-fixes';
import type { Recording } from '../storage/recording-schema';
import { loadFixes, loadRecordings } from '../storage/recording-store';

/**
 * The fixes a send takes with it, or null when the recording was deleted from this phone, so it is
 * never sent with none. Looked for after its fixes are read, since a delete takes both at once: a
 * recording still here had every fix that was read.
 */
export async function fixesToSend(recording: Recording): Promise<Fix[] | null> {
  const rows = await loadFixes(recording.id);
  const kept = await loadRecordings();
  return kept.some(({ id }) => id === recording.id) ? fixesOfRide(recording, rows) : null;
}
