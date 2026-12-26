import { Button } from '@/design-system/primitives/button';

import { BusyButton } from '../common/busy-button';
import { PanelNote } from '../common/panel-note';

interface SignboardFormFootProps {
  /** The form it saves (useSignboardForm's `id`). */
  formId: string;
  isSaving: boolean;
  /** Why it was not saved. */
  problem: string | null;
  onCancel: () => void;
}

/** Save and Cancel, at the panel's foot whatever its height, and why a save failed (Figma 69:1615). */
export function SignboardFormFoot({ formId, isSaving, problem, onCancel }: SignboardFormFootProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2 *:first:flex-1">
        <BusyButton
          isBusy={isSaving}
          type="submit"
          form={formId}
          variant="primary"
          label={isSaving ? 'Saving…' : 'Save signboard'}
          aria-disabled={isSaving}
        />
        <Button variant="secondary" label="Cancel" onClick={onCancel} />
      </div>
      {problem && <PanelNote tone="problem">{problem}</PanelNote>}
    </div>
  );
}
