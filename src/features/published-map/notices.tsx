import { Suspense } from 'react';

import { retryingLazy } from '@/shared/lib/retrying-lazy';
import { cn } from '@/shared/utils/cn';
import { retryingImport } from '@/shared/utils/retrying-import';

import { shortDate } from './status';
import type { AgeNote } from './use-age-note';
import { openWhatsNewFromLink, WHATS_NEW_HREF } from './whats-new-address';

// Only once a version is waiting: the card, its notes' reader and their schema stay off the
// page's first load, in the chunk the changelog page's versions share (vite.config.ts,
// `whats-new`). Precached with the page, so a missed fetch is asked again (retryingLazy).
const WaitingUpdate = retryingLazy(() =>
  retryingImport(() => import('./waiting-update'))().then((module) => module.WaitingUpdate),
);

interface NoticesProps {
  offline: boolean;
  /** When the map on screen was published. */
  publishedAt: string | null;
  /** Whether the note about its age is up (useAgeNote). */
  ageNote: AgeNote;
  /** A new version waiting, and not put off with Later. */
  needRefresh: boolean;
  /** The new version's Update: it takes over and the page reloads. */
  onUpdate: () => void;
  /** Later: the update card goes for this visit. */
  onLater: () => void;
}

/**
 * What the public map shows about itself, over the map: how old the map is
 * when it came from the phone's store (for as long as there is no signal, or
 * a few seconds when the network was only slow), and a new version waiting.
 * A load that failed is a toast (loadProblemToast).
 */
export function Notices({
  offline,
  publishedAt,
  ageNote,
  needRefresh,
  onUpdate,
  onLater,
}: NoticesProps) {
  return (
    <>
      {/*
        Honesty about age. With no signal, or a network too slow to answer in
        time, the map is whatever the phone kept, and the date comes from inside
        the file itself, so it is exact. It sits bottom left on a
        phone, top left on a wide map.
      */}
      {ageNote !== 'none' && (
        <div
          data-testid="offline"
          className={cn(
            'absolute bottom-[calc(3.5rem+var(--map-safe-bottom,env(safe-area-inset-bottom)))] left-[calc(1rem+env(safe-area-inset-left))] z-10 rounded-full bg-neutral-800/90 px-3 py-1.5 text-xs text-content-inverse shadow backdrop-blur transition-opacity duration-gentle ease-exit motion-reduce:transition-none @wide:top-[calc(1rem+env(safe-area-inset-top))] @wide:bottom-auto',
            ageNote === 'fading' && 'opacity-0',
          )}
        >
          {offline ? 'Offline' : 'Not refreshed'}
          {publishedAt && <> · map as of {shortDate(publishedAt)}</>}
        </div>
      )}

      {/*
        A new version never applies itself: a reload mid-ride would drop the
        selected route. The update card, 24 below the top, 16 in from the sides
        and at most 384 wide (Figma "Proposal: Update dialog", option C). Its
        folded height, 76, is summed in the search bar's and the toasts' tops.
      */}
      {needRefresh && (
        <div className="absolute inset-x-4 top-[calc(1.5rem+env(safe-area-inset-top))] z-20 mx-auto max-w-96">
          <Suspense fallback={null}>
            <WaitingUpdate
              onUpdate={onUpdate}
              onLater={onLater}
              allChangesHref={WHATS_NEW_HREF}
              onSeeAllChanges={openWhatsNewFromLink}
            />
          </Suspense>
        </div>
      )}
    </>
  );
}
