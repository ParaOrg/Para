import { UpdateCard } from './update-card';
import type { ReleaseNotes } from './whats-new-schema';
import { useWhatsNew } from './whats-new-store';

/** Whether a release has something to show: an entry with every group empty shows as none. */
const hasChanges = (notes: ReleaseNotes | undefined): notes is ReleaseNotes =>
  notes !== undefined &&
  [notes.fixes, notes.updates, notes.changes].some((changes) => (changes ?? []).length > 0);

interface WaitingUpdateProps {
  onUpdate: () => void;
  onLater: () => void;
}

/**
 * The update card with the newest release's notes, read once a version is waiting: the server
 * already serves that version's whats-new.json. Until they come, or if they never do, the card
 * offers only Update and Later.
 */
export function WaitingUpdate({ onUpdate, onLater }: WaitingUpdateProps) {
  const whatsNew = useWhatsNew();
  const newest = whatsNew.status === 'ready' ? whatsNew.releases[0] : undefined;
  return (
    <UpdateCard notes={hasChanges(newest) ? newest : null} onUpdate={onUpdate} onLater={onLater} />
  );
}
