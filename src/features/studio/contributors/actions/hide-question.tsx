import { useState } from 'react';

import { QuestionDialog } from './question-dialog';
import { useHideContributionMutation } from '../../data/use-contribution-changes';

interface HideQuestionProps {
  contributionId: string;
  onCancel: () => void;
  onHidden: () => void;
}

/** Hide, with an optional note. Hidden is not deleted: Hidden in the list brings it back. */
export function HideQuestion({ contributionId, onCancel, onHidden }: HideQuestionProps) {
  const [note, setNote] = useState('');
  const change = useHideContributionMutation();
  const handleConfirm = async () => {
    await change.mutateAsync({ id: contributionId, isHiding: true, note });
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
