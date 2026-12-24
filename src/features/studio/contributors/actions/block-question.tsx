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
  const handleConfirm = () => change.mutate({ isBlocking: true, note }, { onSuccess: onBlocked });
  return (
    <QuestionDialog
      title={`Block phone ${phoneCode}?`}
      detail={`${sentWords(sent)}. Its next ones are refused. The ones already sent stay. Unblock undoes it.`}
      note={{ label: 'Why block it? (optional)', value: note, onChange: setNote }}
      error={change.error?.message ?? null}
      cancelLabel="Cancel"
      confirmLabel={change.isPending ? 'Blocking…' : 'Block phone'}
      confirmVariant="error"
      isPending={change.isPending}
      onCancel={onCancel}
      onConfirm={handleConfirm}
    />
  );
}
