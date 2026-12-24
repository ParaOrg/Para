import { useId, type SyntheticEvent } from 'react';

import { Button } from '@/design-system/primitives/button';
import { TextAreaField } from '@/design-system/primitives/text-area-field';
import { useModalDialog } from '@/shared/hooks/use-modal-dialog';

/** The longest note the database keeps. */
const NOTE_LENGTH = 500;

interface QuestionDialogProps {
  title: string;
  detail: string;
  /** A reason it may be given; absent where none is kept. */
  note?: { label: string; value: string; onChange: (value: string) => void };
  /** Why the last try failed; null for none. */
  error: string | null;
  /** The answer that does nothing, and Escape's. */
  cancelLabel: string;
  confirmLabel: string;
  /** Primary, or Error for what refuses or removes. */
  confirmVariant: 'primary' | 'error';
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Asked before something is done to a recording or its phone (6g, 5460:9652), one question at a
 * time. It opens on its reason, or on the answer that does nothing.
 */
export function QuestionDialog({
  title,
  detail,
  note,
  error,
  cancelLabel,
  confirmLabel,
  confirmVariant,
  isPending,
  onCancel,
  onConfirm,
}: QuestionDialogProps) {
  const dialogRef = useModalDialog();
  const titleId = useId();
  const detailId = useId();
  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    onCancel();
  };
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={detailId}
      onCancel={handleCancel}
      className="pointer-events-auto m-auto w-[calc(100%-2rem)] max-w-108 rounded-2xl bg-bg-surface p-5 font-sn-pro shadow-large backdrop:bg-black/40"
    >
      <div className="flex flex-col gap-3.5">
        <h2 id={titleId} className="text-lg/7 font-bold text-text-primary">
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
          <Button variant="secondary" size="small" label={cancelLabel} onClick={onCancel} />
          <Button
            variant={confirmVariant}
            size="small"
            label={confirmLabel}
            disabled={isPending}
            onClick={onConfirm}
          />
        </div>
      </div>
    </dialog>
  );
}
