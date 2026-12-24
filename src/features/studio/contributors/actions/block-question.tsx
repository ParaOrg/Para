import { useState } from 'react';

import { QuestionDialog } from './question-dialog';
import { useBlockContributorMutation } from '../../data/use-contributor-query';
import { sentWords } from '../phone-words';

interface BlockQuestionProps {
  contributorId: string;
  phoneCode: string;
  /** How many recordings the phone has sent, as last read. */
  sent: number;
  onCancel: () => void;
  onBlocked: () => void;
}

/** Block, with an optional note: the database refuses the phone's next recordings. */
export function BlockQuestion({
  contributorId,
  phoneCode,
  sent,
  onCancel,
  onBlocked,
}: BlockQuestionProps) {
  const [note, setNote] = useState('');
  const change = useBlockContributorMutation(contributorId);
  const handleConfirm = async () => {
    await change.mutateAsync({ isBlocking: true, note });
    onBlocked();
  };
  return (
    <QuestionDialog
      title={`Block phone ${phoneCode}?`}
      detail={`${sentWords(sent)}. Its next ones are refused. The ones already sent stay. Unblock undoes it.`}
      note={{ label: 'Why block it? (optional)', value: note, onChange: setNote }}
      cancelLabel="Cancel"
      confirmLabel="Block phone"
      runningLabel="Blocking…"
      confirmVariant="error"
      onCancel={onCancel}
      onConfirm={handleConfirm}
    />
  );
}
