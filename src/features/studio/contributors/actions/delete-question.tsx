import { QuestionDialog } from './question-dialog';
import { useDeleteContributionMutation } from '../../data/use-contribution-changes';

interface DeleteQuestionProps {
  contributionId: string;
  onCancel: () => void;
  onDeleted: () => void;
}

/** Delete from Para, asked first: it goes for every editor, and only Para's copy goes. */
export function DeleteQuestion({ contributionId, onCancel, onDeleted }: DeleteQuestionProps) {
  const deletion = useDeleteContributionMutation();
  const handleConfirm = async () => {
    await deletion.mutateAsync(contributionId);
    onDeleted();
  };
  return (
    <QuestionDialog
      title="Delete this recording from Para?"
      detail="Its line and hintos go for every editor, and it cannot be undone. The contributor’s phone keeps its own copy."
      cancelLabel="Keep it"
      confirmLabel="Delete recording"
      runningLabel="Deleting…"
      confirmVariant="error"
      onCancel={onCancel}
      onConfirm={handleConfirm}
    />
  );
}
