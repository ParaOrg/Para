import { Button } from '@/design-system/primitives/button';

import { BusyButton } from '../common/busy-button';
import type { ReviewAction } from '../data/review-commands';

interface ConflictFooterProps {
  onKeep: () => void;
  isKeeping: boolean;
  onDiscard: () => void;
  draftBusy: ReviewAction | null;
}

/**
 * The two ways on for a draft another editor has published past (the studio's Figma, E7), in the
 * saves' place: Approve would only be refused again until one is taken.
 */
export function ConflictFooter({ onKeep, isKeeping, onDiscard, draftBusy }: ConflictFooterProps) {
  const isBusy = isKeeping || draftBusy !== null;
  return (
    <div className="flex shrink-0 flex-wrap gap-2 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] *:flex-1 *:whitespace-nowrap sm:pb-4 lg:px-5 lg:pb-5">
      <Button
        variant="plain"
        tone="error"
        label={draftBusy === 'discard' ? 'Discarding…' : 'Discard my draft'}
        onClick={onDiscard}
        disabled={isBusy}
      />
      <BusyButton
        isBusy={isKeeping}
        variant="primary"
        label={isKeeping ? 'Keeping…' : 'Keep my draft'}
        onClick={onKeep}
        disabled={isBusy}
      />
    </div>
  );
}
