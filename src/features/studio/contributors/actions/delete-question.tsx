import { QuestionDialog } from './question-dialog';
import { useDeleteContributionMutation } from '../../data/use-contributions-query';

interface DeleteQuestionProps {
  contributionId: string;
  onCancel: () => void;
  onDeleted: () => void;
}

/** Delete from Para, asked first: it goes for every editor, and only Para's copy goes. */
export function DeleteQuestion({ contributionId, onCancel, onDeleted }: DeleteQuestionProps) {
  const deletion = useDeleteContributionMutation();
  return (
    <QuestionDialog
      title="Delete this recording from Para?"
      detail="Its line and hintos go for every editor, and it cannot be undone. The contributor’s phone keeps its own copy."
      error={deletion.error?.message ?? null}
      cancelLabel="Keep it"
      confirmLabel={deletion.isPending ? 'Deleting…' : 'Delete recording'}
      confirmVariant="error"
      isPending={deletion.isPending}
      onCancel={onCancel}
      onConfirm={() => deletion.mutate(contributionId, { onSuccess: onDeleted })}
    />
  );
}
