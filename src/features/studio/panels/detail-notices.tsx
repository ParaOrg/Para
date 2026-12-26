import { DeleteNote } from './delete-note';
import { LockedDraft } from './locked-draft';
import type { useDeleteActions } from './use-delete-actions';
import type { useDraftLock } from './use-draft-lock';

interface DetailNoticesProps {
  routeId: string;
  directionId: string;
  /** Another editor's draft of the route; null when none holds it, or signed out. */
  lock: ReturnType<typeof useDraftLock>['lock'] | null;
  onRetry: () => void;
  onSettled: () => void;
  /** Where a delete stands; absent on a draft only, which has none. */
  standing?: ReturnType<typeof useDeleteActions>['standing'];
}

/** What keeps the open route from being worked on: another editor's draft, a delete stopped halfway. */
export function DetailNotices({
  routeId,
  directionId,
  lock,
  onRetry,
  onSettled,
  standing,
}: DetailNoticesProps) {
  return (
    <>
      {lock && (
        <LockedDraft
          kind="route"
          subjectId={routeId}
          lock={lock}
          onRetry={onRetry}
          onSettled={onSettled}
        />
      )}
      {standing && <DeleteNote standing={standing} subjectId={directionId} />}
    </>
  );
}
