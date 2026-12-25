import type { ContributionStart } from './contribution-start';
import { UPLOAD_UNAVAILABLE } from '../../data/upload-available';
import { useUploadCheckMutation } from '../../data/use-contributions-query';

interface UseAvailableStartOptions {
  onStart: (start: ContributionStart) => void;
  /** Hears why the drawing was not begun. */
  onRefused: (text: string) => void;
}

/**
 * Begins a drawing from an upload only once the database says it may still be drawn from: this tab
 * may have read it before its contributor withdrew their consent. While it asks (`isStarting`), the
 * buttons that begin one are disabled.
 */
export function useAvailableStart({ onStart, onRefused }: UseAvailableStartOptions) {
  const check = useUploadCheckMutation();
  const startFrom = (start: ContributionStart) =>
    check.mutate(start.contributionId, {
      onSuccess: (isAvailable) => (isAvailable ? onStart(start) : onRefused(UPLOAD_UNAVAILABLE)),
      onError: (error) => onRefused(error.message),
    });
  /** Lets go of the one being asked about: whatever is answered begins nothing. */
  const letGo = check.reset;
  return { startFrom, isStarting: check.isPending, letGo };
}
