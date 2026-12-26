import { AlertCircleIcon } from '@/design-system/primitives/field-icons';

import type { SavedNote } from './use-saved-note';
import { StudioIcon } from '../common/studio-icon';

interface SettingsNoteProps {
  note: SavedNote;
}

const NOT_KEPT =
  'Couldn’t save. This browser is blocking storage, so your choice lasts only until you close the studio.';

/** The line at Settings' foot: where the choices are kept, and how the last one went. */
export function SettingsNote({ note }: SettingsNoteProps) {
  return (
    <div role="status" className="text-sm/5">
      {note === 'none' && (
        <p className="text-para-text-secondary">Map and drawing settings stay on this device.</p>
      )}
      {note === 'saved' && (
        <p className="flex gap-2 font-medium text-para-text-success">
          <span className="mt-0.5 size-4 shrink-0">
            <StudioIcon sign="passed" />
          </span>
          Saved on this device
        </p>
      )}
      {note === 'not-kept' && (
        <p className="flex gap-2 font-medium text-para-text-danger">
          <span aria-hidden className="mt-0.5 size-4 shrink-0 *:size-full">
            <AlertCircleIcon />
          </span>
          {NOT_KEPT}
        </p>
      )}
    </div>
  );
}
