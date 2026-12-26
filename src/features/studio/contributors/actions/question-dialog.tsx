import { useId, useRef, useState, type SyntheticEvent } from 'react';

import { Button } from '@/design-system/primitives/button';
import { TextAreaField } from '@/design-system/primitives/text-area-field';
import { useModalDialog } from '@/shared/hooks/use-modal-dialog';

import { BusyButton } from '../../panels/busy-button';

/** The longest note the database keeps. */
const NOTE_LENGTH = 500;

const CONFIRM_LOOK = {
  primary: { variant: 'primary', size: 'small' },
  error: { variant: 'error', size: 'small' },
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
 * Asked before something is done to a recording or its phone (6g, 5460:9652), one question at a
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
  const dialogRef = useModalDialog();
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
  const handleEscape = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    cancel();
  };
  // A second Escape in a row closes a dialog whatever `cancel` was told.
  const handleClosed = (event: SyntheticEvent<HTMLDialogElement>) => {
    const dialog = event.currentTarget;
    if (dialog.open) return;
    if (isRunningRef.current) dialog.showModal();
    else onCancel();
  };
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={detailId}
      onCancel={handleEscape}
      onClose={handleClosed}
      className="pointer-events-auto m-auto w-[calc(100%-2rem)] max-w-112 rounded-2xl bg-bg-surface p-6 font-sn-pro shadow-large backdrop:bg-para-surface-scrim/45"
    >
      <div className="flex flex-col gap-3.5">
        <h2 id={titleId} className="text-xl/7 font-bold text-text-primary">
          {title}
        </h2>
        <p id={detailId} className="text-sm/5 text-text-secondary">
          {detail}
        </p>
        {note && (
          <TextAreaField
            label={note.label}
            rows={2}
            maxLength={NOTE_LENGTH}
            value={note.value}
            onChange={(event) => note.onChange(event.target.value)}
          />
        )}
        {error && (
          <p role="alert" className="text-sm/5 text-text-error">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          {/* Not `disabled`, which would drop the focus out of the dialog. */}
          <Button
            variant="secondary"
            size="small"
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
    </dialog>
  );
}
