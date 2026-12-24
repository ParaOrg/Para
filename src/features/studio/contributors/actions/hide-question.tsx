import { useState } from 'react';

import { QuestionDialog } from './question-dialog';
import { useHideContributionMutation } from '../../data/use-contribution-changes';

interface HideQuestionProps {
  contributionId: string;
  onCancel: () => void;
  onHidden: () => void;
  /** Hears why it was not done, or may not have been, as the question says it too. */
  onFailed: (error: unknown) => void;
}

/** Hide, with an optional note. Hidden is not deleted: Hidden in the list brings it back. */
export function HideQuestion({ contributionId, onCancel, onHidden, onFailed }: HideQuestionProps) {
  const [note, setNote] = useState('');
  const change = useHideContributionMutation();
  const handleConfirm = async () => {
    try {
      await change.mutateAsync({ id: contributionId, isHiding: true, note });
    } catch (error) {
      onFailed(error);
      throw error;
    }
    onHidden();
  };
  return (
    <QuestionDialog
      title="Hide this recording?"
      detail="For one that is no use: a test, or a bad line. Every editor stops seeing it. “Hidden” in the list brings it back."
      note={{ label: 'Why hide it? (optional)', value: note, onChange: setNote }}
      cancelLabel="Cancel"
      confirmLabel="Hide recording"
      runningLabel="Hiding…"
      confirmVariant="primary"
      onCancel={onCancel}
      onConfirm={handleConfirm}
    />
  );
}
