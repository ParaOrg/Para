import { useEffect } from 'react';

import { InformationIcon } from '@/shared/ui/route-icons';
import { INFO_TOAST_MS } from '@/shared/ui/toast-queue';

import type { ContributorsNotice } from './contributors-notice';
import { Toast } from '../panels/toast';

interface ContributorsToastProps {
  notice: ContributorsNotice | null;
  onDismiss: () => void;
}

/**
 * What the Contributors map says once, over the map: something done, in a dark pill that goes by
 * itself (5460:9652), or a problem, which stays until it is dismissed. The words of the first are
 * in a region that is always there, so a screen reader hears them.
 */
export function ContributorsToast({ notice, onDismiss }: ContributorsToastProps) {
  // Syncs with the clock: a thing done is said for as long as every other.
  useEffect(() => {
    if (notice?.kind !== 'done') return;
    const timer = window.setTimeout(onDismiss, INFO_TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [notice, onDismiss]);

  return (
    <>
      <div
        role="status"
        className="pointer-events-none absolute inset-x-4 bottom-8 z-20 flex justify-center max-lg:top-[calc(4rem+var(--map-safe-top))] max-lg:bottom-auto"
      >
        {notice?.kind === 'done' && (
          <p className="flex items-center gap-2.5 rounded-xl bg-bg-fill-inverse py-2.5 pr-4.5 pl-3.5 text-base/6 font-medium text-text-on-fill shadow-large">
            <span aria-hidden className="size-5 shrink-0 *:size-full">
              <InformationIcon />
            </span>
            {notice.text}
          </p>
        )}
      </div>
      {notice?.kind === 'problem' && (
        <Toast kind="problem" onDismiss={onDismiss}>
          {notice.text}
        </Toast>
      )}
    </>
  );
}
