import { useId, useRef } from 'react';

import { Button } from '@/design-system/primitives/button';

import { DialogTitle } from '../common/dialog-title';
import { StudioDialog } from '../common/studio-dialog';

/** A yes-or-no question asked before a step is taken. */
export interface ConfirmQuestion {
  title: string;
  /** What the step does, when the title does not say it all. */
  detail?: string;
  /** The step, on the button that takes it: "Unpublish". */
  confirmLabel: string;
  /** It removes something: red, and the focus starts on Cancel. */
  isDestructive?: boolean;
}

interface ConfirmDialogProps {
  question: ConfirmQuestion;
  onAnswer: (isYes: boolean) => void;
}

/** The studio's yes or no (Figma 50:1524), the step above Cancel on a phone. Escape is no. */
export function ConfirmDialog({ question, onAnswer }: ConfirmDialogProps) {
  const { title, detail, confirmLabel, isDestructive = false } = question;
  const titleId = useId();
  const detailId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  return (
    <StudioDialog
      labelledBy={titleId}
      describedBy={detail ? detailId : undefined}
      onDismiss={() => onAnswer(false)}
      place="question"
      startsAtRef={isDestructive ? cancelRef : confirmRef}
      testId="confirm-dialog"
    >
      <div className="flex flex-col gap-6">
        <DialogTitle id={titleId} title={title} detail={detail} detailId={detailId} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button ref={cancelRef} variant="plain" label="Cancel" onClick={() => onAnswer(false)} />
          {isDestructive ? (
            <Button variant="error" label={confirmLabel} onClick={() => onAnswer(true)} />
          ) : (
            <Button
              ref={confirmRef}
              variant="primary"
              label={confirmLabel}
              onClick={() => onAnswer(true)}
            />
          )}
        </div>
      </div>
    </StudioDialog>
  );
}
