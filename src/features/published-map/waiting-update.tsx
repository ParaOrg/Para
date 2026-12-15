import type { MouseEvent } from 'react';

import { UpdateCard } from './update-card';
import type { ReleaseNotes } from './whats-new-schema';
import { useWhatsNew } from './whats-new-store';

/**
 * Whether a release is news to this page: newer than the newest this build shipped with (a
 * release with nothing for commuters adds no entry, so the newest can be one already seen), and
 * with something in it. Compared by release, not by date: two releases can share a day.
 */
const isNews = (notes: ReleaseNotes | undefined): notes is ReleaseNotes =>
  notes !== undefined &&
  notes.release > __PARA_NOTES_RELEASE__ &&
  [notes.fixes, notes.updates, notes.changes].some((changes) => (changes ?? []).length > 0);

interface WaitingUpdateProps {
  onUpdate: () => void;
  onLater: () => void;
  /** See all changes' address, in the card's opened notes: the changelog page's. */
  allChangesHref: string;
  /** A click on See all changes: a plain one opens the changelog page. */
  onSeeAllChanges: (event: MouseEvent<HTMLAnchorElement>) => void;
}

/**
 * The update card with the newest release's notes, read once a version is waiting: the server
 * already serves that version's whats-new.json, and a read from before then is read again
 * (createWhatsNewStore). Until they come, if they never do, or if they are not news, the card
 * offers only Update and Later.
 */
export function WaitingUpdate({
  onUpdate,
  onLater,
  allChangesHref,
  onSeeAllChanges,
}: WaitingUpdateProps) {
  const whatsNew = useWhatsNew({ isForWaitingVersion: true });
  const newest = whatsNew.status === 'ready' ? whatsNew.releases[0] : undefined;
  return (
    <UpdateCard
      notes={isNews(newest) ? newest : null}
      onUpdate={onUpdate}
      onLater={onLater}
      allChangesHref={allChangesHref}
      onSeeAllChanges={onSeeAllChanges}
    />
  );
}
