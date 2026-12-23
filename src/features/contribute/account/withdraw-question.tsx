import { useState } from 'react';

import { Checkbox } from '@/design-system/primitives/checkbox';

import { HandQuestion } from './hand-question';
import { PointList } from './point-list';
import { WITHDRAW_QUESTION } from '../consent/withdrawal-words';

interface WithdrawQuestionProps {
  isBusy: boolean;
  /** One line about a withdrawal that did not go through, or null. */
  error: string | null;
  onConfirm: (shouldDeleteRides: boolean) => void;
  onCancel: () => void;
}

/**
 * Withdraw your consent? (Figma 5425:3676): what stops, what stays, and the rides already sent,
 * deleted only if the person ticks it, which the answer then says too. The box starts empty each
 * time the question opens.
 */
export function WithdrawQuestion({ isBusy, error, onConfirm, onCancel }: WithdrawQuestionProps) {
  const [shouldDeleteRides, setShouldDeleteRides] = useState(false);
  return (
    <HandQuestion
      title={WITHDRAW_QUESTION.title}
      text={null}
      error={error}
      confirmLabel={WITHDRAW_QUESTION[shouldDeleteRides ? 'confirmWithRides' : 'confirm']}
      confirmVariant="error"
      busyLabel={WITHDRAW_QUESTION.busy}
      cancelLabel={WITHDRAW_QUESTION.cancel}
      isBusy={isBusy}
      onConfirm={() => onConfirm(shouldDeleteRides)}
      onCancel={onCancel}
    >
      <PointList points={WITHDRAW_QUESTION.points} />
      <div className="rounded-xl bg-surface-secondary p-3.5">
        <Checkbox
          label={WITHDRAW_QUESTION.deleteRides}
          description={WITHDRAW_QUESTION.deleteRidesNote}
          checked={shouldDeleteRides}
          disabled={isBusy}
          onChange={(event) => setShouldDeleteRides(event.target.checked)}
        />
      </div>
    </HandQuestion>
  );
}
