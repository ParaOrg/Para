import { useHideContributionMutation } from '../../data/use-contribution-changes';
import type { ContributorsNotice } from '../contributors-notice';

/** Shows a hidden recording again, and says how that ended. */
export function useShowAgain(id: string, onNotice: (notice: ContributorsNotice) => void) {
  const showing = useHideContributionMutation();
  // Awaited, not given callbacks: closing the recording first must not lose how it ended.
  return () => {
    if (showing.isPending) return;
    showing.mutateAsync({ id, isHiding: false, note: '' }).then(
      () => onNotice({ kind: 'done', text: 'Recording shown again.' }),
      (error: Error) => onNotice({ kind: 'problem', text: error.message }),
    );
  };
}
