import { Button } from '@/design-system/primitives/button';

import { AskDialog } from '../drawing/ask-dialog';

/** A yes-or-no question asked before a step is taken. */
export interface ConfirmQuestion {
  title: string;
  /** What the step does, when the title does not say it all. */
  detail?: string;
  /** The step, on the button that takes it: "Unpublish". */
  confirmLabel: string;
  /** It removes something: in error's colour, and the focus starts on Cancel. */
  isDestructive?: boolean;
}

interface ConfirmDialogProps {
  question: ConfirmQuestion;
  onAnswer: (isYes: boolean) => void;
}

/** The studio's yes or no, in the leave dialog's look. Escape is no. */
export function ConfirmDialog({ question, onAnswer }: ConfirmDialogProps) {
  const { title, detail, confirmLabel, isDestructive = false } = question;
  const handleYes = () => onAnswer(true);
  const handleNo = () => onAnswer(false);

  return (
    <AskDialog title={title} detail={detail} testId="confirm-dialog" onEscape={handleNo}>
      {!isDestructive && <Button variant="primary" label={confirmLabel} onClick={handleYes} />}
      <Button variant="secondary" label="Cancel" onClick={handleNo} />
      {isDestructive && (
        <Button variant="plain" tone="error" label={confirmLabel} onClick={handleYes} />
      )}
    </AskDialog>
  );
}
