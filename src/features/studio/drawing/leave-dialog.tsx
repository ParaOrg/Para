import { useId, type SyntheticEvent } from 'react';

import { Button } from '@/design-system/primitives/button';
import { useModalDialog } from '@/shared/hooks/use-modal-dialog';

import type { LeaveWords } from './leave-words';

interface LeaveDialogProps {
  words: LeaveWords;
  /** Save as draft: absent while the drawing can't be saved yet, and then it is not offered. */
  onSave?: () => void;
  onKeep: () => void;
  onDiscard: () => void;
}

/**
 * Asked before a drawing is left with something to lose (Figma 5448:7252): save it as a draft,
 * keep drawing, or discard it. Escape keeps drawing, the answer that loses nothing.
 */
export function LeaveDialog({ words, onSave, onKeep, onDiscard }: LeaveDialogProps) {
  const dialogRef = useModalDialog();
  const titleId = useId();
  const detailId = useId();

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    onKeep();
  };

  return (
    <dialog
      ref={dialogRef}
      data-testid="leave-dialog"
      aria-labelledby={titleId}
      aria-describedby={detailId}
      onCancel={handleCancel}
      className="pointer-events-auto m-auto w-[calc(100%-2rem)] max-w-100 rounded-2xl bg-bg-surface p-6 font-sn-pro shadow-large backdrop:bg-black/40"
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h2 id={titleId} className="text-xl/7 font-bold text-text-primary">
            {words.title}
          </h2>
          <p id={detailId} className="text-base-lower text-text-secondary">
            {words.detail}
          </p>
        </div>
        <div className="flex flex-col gap-2 *:w-full">
          {onSave && <Button variant="primary" label="Save as draft" onClick={onSave} />}
          <Button variant="secondary" label="Keep drawing" onClick={onKeep} />
          <Button variant="plain" tone="error" label="Discard" onClick={onDiscard} />
        </div>
      </div>
    </dialog>
  );
}
