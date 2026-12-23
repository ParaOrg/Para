import { useQuery } from '@tanstack/react-query';

import { loadCheckUploads } from './load-check-uploads';
import type { UploadStatus } from './upload-state';
import { accountKeys } from '../api/account-keys';

interface UploadsStillThereOptions {
  /** Whether to ask: uploads are available, an account is signed in, and something was uploaded. */
  shouldAsk: boolean;
  accountId: string | null;
  setStatus: (recordingId: string, status: UploadStatus) => void;
}

/**
 * Has the phone learn which of the account's uploads are gone from Para: as the page opens, and
 * again once they are deleted, or may be (useSentRidesGone).
 */
export function useUploadsStillThere({
  shouldAsk,
  accountId,
  setStatus,
}: UploadsStillThereOptions): void {
  useQuery({
    queryKey: accountKeys.uploadsCheck(accountId),
    queryFn: async () => {
      try {
        const { checkUploads } = await loadCheckUploads();
        const gone = await checkUploads();
        gone.forEach((status, recordingId) => setStatus(recordingId, status));
        return gone.size;
      } catch (error) {
        // With no signal the list stays as this phone last knew it.
        console.warn('The phone could not check its uploads.', error);
        throw error;
      }
    },
    enabled: shouldAsk,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}
