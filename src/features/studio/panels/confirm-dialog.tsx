import { useId, useRef } from 'react';

import { Button } from '@/design-system/primitives/button';

import { DialogTitle } from '../common/dialog-title';
import { StudioDialog } from '../common/studio-dialog';
import { useIsPhoneScreen } from '../common/use-is-phone-screen';

/** A yes-or-no question asked before a step is taken. */
export interface ConfirmQuestion {
  title: string;
  /** What the step does, when the title does not say it all. */
  detail?: string;
  /** The step, on the button that takes it: "Unpublish". */
  confirmLabel: string;
  /** It can't be undone: red, and the focus starts on Cancel. */
  isDestructive?: boolean;
  /** It can be undone, but takes something off the map: the focus starts on Cancel. */
  isCautious?: boolean;
}

interface ConfirmDialogProps {
  question: ConfirmQuestion;
  onAnswer: (isYes: boolean) => void;
}

/**
 * The studio's yes or no (the studio's Figma, E6), the step above Cancel on a phone. Escape, or a
 * press outside, is no.
 */
export function ConfirmDialog({ question, onAnswer }: ConfirmDialogProps) {
  const {
    title,
    detail,
    confirmLabel,
    isDestructive = false,
    isCautious = isDestructive,
  } = question;
  const isPhone = useIsPhoneScreen();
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
      startsAtRef={isCautious ? cancelRef : confirmRef}
      testId="confirm-dialog"
    >
      <div className="flex flex-col gap-5">
        <DialogTitle id={titleId} title={title} detail={detail} detailId={detailId} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            ref={cancelRef}
            variant={isPhone ? 'secondary' : 'plain'}
            label="Cancel"
            onClick={() => onAnswer(false)}
          />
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
