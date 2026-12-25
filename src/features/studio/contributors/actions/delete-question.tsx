import { QuestionDialog } from './question-dialog';
import { useDeleteContributionMutation } from '../../data/use-contribution-changes';

interface DeleteQuestionProps {
  contributionId: string;
  onCancel: () => void;
  onDeleted: () => void;
  /** Hears why it was not done, or may not have been, as the question says it too. */
  onFailed: (error: unknown) => void;
}

/** Delete from Para, asked first: it goes for every editor, and only Para's copy goes. */
export function DeleteQuestion({
  contributionId,
  onCancel,
  onDeleted,
  onFailed,
}: DeleteQuestionProps) {
  const deletion = useDeleteContributionMutation();
  const handleConfirm = async () => {
    try {
      await deletion.mutateAsync(contributionId);
    } catch (error) {
      onFailed(error);
      throw error;
    }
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
