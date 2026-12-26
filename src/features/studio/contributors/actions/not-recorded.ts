import { UsesLeftError } from './record-uses';
import { RecordingGoneError } from '../../data/contributions-write';
import { RecordingUncheckedError } from '../../data/upload-available';
import type { SaveIntent } from '../../panels/save-intent';

const reasonOf = (err: unknown): string => {
  if (err instanceof RecordingUncheckedError) return err.why;
  return err instanceof Error ? err.message : String(err);
};

/**
 * Said when a drawing's draft is stored and the recording it came from could not be recorded with
 * it: what is saved, why the save stopped, and what to press. A publish stops there too.
 */
export function notRecorded(err: unknown, intent: SaveIntent): string {
  const saved = intent === 'publish' ? 'Saved as a draft, not published' : 'Saved as a draft';
  if (err instanceof RecordingGoneError)
    return `${saved}. The recording it came from is no longer available.`;
  const why = reasonOf(err);
  const press = intent === 'publish' ? 'Publish' : 'Save as draft';
  const what =
    err instanceof UsesLeftError
      ? 'take back that a recording was used for it'
      : 'record which recording it came from';
  return `${saved}. Para could not ${what} (${why}). Press ${press} again.`;
}
