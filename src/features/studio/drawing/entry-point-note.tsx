import { EntryPointRefusal } from './entry-point-refusal';
import { PLACING_TOUCH } from './entry-point-words';
import type { Drawing } from './use-drawing';
import { CANCEL_ID } from './use-focus-after';

interface EntryPointNoteProps {
  entryPoints: Pick<Drawing['entryPoints'], 'isPlacing' | 'stopPlacing' | 'refusal'>;
}

/**
 * On a phone, whose form is out of the way: what a tap on the map does while an entry point is
 * being placed, with Cancel, and why a spot was not taken. Beside the map the form says it.
 */
export function EntryPointNote({
  entryPoints: { isPlacing, stopPlacing, refusal },
}: EntryPointNoteProps) {
  return (
    <div className="pointer-events-auto flex flex-col items-center gap-2">
      {refusal && <EntryPointRefusal refusal={refusal} isOnMap />}
      {isPlacing && (
        <p className="flex items-center gap-2 rounded-xl-lower bg-brand-surface-pale py-2.5 pr-2 pl-3 text-sm/5 font-semibold text-brand-surface">
          {PLACING_TOUCH}
          <button type="button" id={CANCEL_ID} onClick={stopPlacing} className="px-1 underline">
            Cancel
          </button>
        </p>
      )}
    </div>
  );
}
