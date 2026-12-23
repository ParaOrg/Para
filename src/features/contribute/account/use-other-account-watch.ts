import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { retryingImport } from '@/shared/utils/retrying-import';

const loadForgetOtherAccounts = retryingImport(() => import('../api/forget-other-accounts'));

/**
 * Drops what is kept for one account once a later check (online again, back to the front) finds
 * another: only then can there be one, so the watch is fetched as the page opens, not carried by its
 * opening. Not fetched for want of signal, it is asked for again as the signal comes back, so it is
 * never missing for the page's life.
 */
export function useOtherAccountWatch(): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    let stop: (() => void) | null = null;
    let isLeft = false;
    const watch = () => {
      loadForgetOtherAccounts().then(
        ({ forgetOtherAccounts }) => {
          if (!isLeft) stop = forgetOtherAccounts(queryClient);
        },
        // No signal: asked for again when it comes back.
        () => window.addEventListener('online', watch, { once: true }),
      );
    };
    watch();
    return () => {
      isLeft = true;
      window.removeEventListener('online', watch);
      stop?.();
    };
  }, [queryClient]);
}
