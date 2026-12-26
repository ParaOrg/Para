import type { SaveIntent } from './save-intent';
import { FOOTER_MAIN } from './sheet';
import { BusyButton } from '../common/busy-button';

interface SaveButtonsProps {
  busyIntent: SaveIntent | null;
  isPublishing: boolean;
  publishLabel: string;
  isDisabled: boolean;
  blockedTitle: string | undefined;
  onPublish: () => void;
}

/** A draft's two saves: Publish (or Approve), and Save as draft, the form's submit. */
export function SaveButtons({
  busyIntent,
  isPublishing,
  publishLabel,
  isDisabled,
  blockedTitle,
  onPublish,
}: SaveButtonsProps) {
  return (
    <>
      <BusyButton
        isBusy={isPublishing}
        variant="secondary"
        size="small"
        type="button"
        label={publishLabel}
        onClick={onPublish}
        disabled={isDisabled}
        title={blockedTitle}
      />
      <div className={FOOTER_MAIN}>
        <BusyButton
          isBusy={busyIntent === 'draft'}
          variant="primary"
          size="small"
          type="submit"
          label={busyIntent === 'draft' ? 'Saving…' : 'Save as draft'}
          disabled={isDisabled}
          title={blockedTitle}
        />
      </div>
    </>
  );
}
