import { useId, useRef, useState } from 'react';

import { Button } from '@/design-system/primitives/button';
import { TextAreaField } from '@/design-system/primitives/text-area-field';

import { BusyButton } from '../../common/busy-button';
import { PanelNote } from '../../common/panel-note';
import { StudioDialog } from '../../common/studio-dialog';

/** The longest note the database keeps. */
const NOTE_LENGTH = 500;

const CONFIRM_LOOK = {
  primary: { variant: 'primary' },
  error: { variant: 'error' },
} as const;

interface QuestionDialogProps {
  title: string;
  detail: string;
  /** A reason it may be given; absent where none is kept. */
  note?: { label: string; value: string; onChange: (value: string) => void };
  /** The answer that does nothing, and Escape's. */
  cancelLabel: string;
  confirmLabel: string;
  /** The confirm button's while it runs: "Deleting…". */
  runningLabel: string;
  /** Primary, or Error for what refuses or removes. */
  confirmVariant: keyof typeof CONFIRM_LOOK;
  onCancel: () => void;
  /** Does it, and closes the question; an error thrown is shown, and may be tried again. */
  onConfirm: () => Promise<void>;
}

/**
 * Asked before something is done to a recording or its phone (the studio's Figma, J8), one question at a
 * time. It opens on its reason, or on the answer that does nothing. Once confirmed it stays until
 * that has ended, so its end is always said: it is not cancelled, and not confirmed twice.
 */
export function QuestionDialog({
  title,
  detail,
  note,
  cancelLabel,
  confirmLabel,
  runningLabel,
  confirmVariant,
  onCancel,
  onConfirm,
}: QuestionDialogProps) {
  const titleId = useId();
  const detailId = useId();
  // Asked at the press itself: a second one may come before the first has drawn its button again.
  const isRunningRef = useRef(false);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    if (isRunningRef.current) return;
    isRunningRef.current = true;
    setIsRunning(true);
    setError(null);
    try {
      await onConfirm();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'It could not be done. Try again.');
    }
    isRunningRef.current = false;
    setIsRunning(false);
  };
  const cancel = () => {
    if (!isRunningRef.current) onCancel();
  };
  const handleClosed = (dialog: HTMLDialogElement) => {
    if (isRunningRef.current) dialog.showModal();
    else onCancel();
  };
  return (
    <StudioDialog
      labelledBy={titleId}
      describedBy={detailId}
      place="question"
      onDismiss={cancel}
      onClosed={handleClosed}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <h2 id={titleId} className="text-xl/7 font-bold text-para-text-primary sm:text-base/6">
            {title}
          </h2>
          <p id={detailId} className="text-sm/5 text-para-text-secondary">
            {detail}
          </p>
        </div>
        {note && (
          <TextAreaField
            label={note.label}
            rows={2}
            maxLength={NOTE_LENGTH}
            value={note.value}
            onChange={(event) => note.onChange(event.target.value)}
          />
        )}
        {error && <PanelNote tone="problem">{error}</PanelNote>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {/* Not `disabled`, which would drop the focus out of the dialog. */}
          <Button
            variant="secondary"
            label={cancelLabel}
            aria-disabled={isRunning}
            onClick={cancel}
          />
          <BusyButton
            isBusy={isRunning}
            {...CONFIRM_LOOK[confirmVariant]}
            label={isRunning ? runningLabel : confirmLabel}
            aria-disabled={isRunning}
            onClick={() => void handleConfirm()}
          />
        </div>
      </div>
    </StudioDialog>
  );
}
