import { useState } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { SheetHeight } from '@/shared/ui/bottom-sheet';

import { HotspotActions } from './hotspot-actions';
import { LockedDraft } from './locked-draft';
import { KIND_WORD } from './place-summary';
import { RouteStatusPill } from './route-status-pill';
import { useDraftRowLock } from './use-draft-lock';
import { ReadingSheet } from '../common/reading-sheet';
import type { DraftRow } from '../data/review-schema';

/** A phone's sheet opens on the whole of it: its name, a line, and what can be done. */
const OPENS_AT = 0.36;

interface DraftPlaceCardProps {
  /** The draft of a place with no approved row yet: a new terminal or hintuan. */
  draft: DraftRow;
  /** The place as its draft has it (useDraftOnly). */
  hotspot: HotspotRow;
  /** Opens the editor on the draft: Edit, the editor's own draft only. */
  onEdit: () => void;
  /** Another editor's draft approved from the card: the map reads its places again. */
  onApproved: () => void;
  onClose: () => void;
}

/**
 * A place that is a draft only, read before it is edited (Figma G5, "You have a draft of it"): its
 * name, when it was changed, and Edit; another editor's says who is changing it, with Approve.
 * No Take down: nothing of it is on the map yet.
 */
export function DraftPlaceCard({
  draft,
  hotspot,
  onEdit,
  onApproved,
  onClose,
}: DraftPlaceCardProps) {
  const { lock, changed, retry } = useDraftRowLock(draft);
  const [snap, onSnap] = useState<SheetHeight['snap']>(OPENS_AT);
  return (
    <div data-testid="draft-place-card" data-map-foot-card className="contents">
      <ReadingSheet
        testId="card"
        label={hotspot.name}
        title={hotspot.name}
        backLabel="Close"
        onBack={onClose}
        height={{ snap, onSnap }}
        foot={!lock && <HotspotActions kind={hotspot.kind} onEdit={onEdit} />}
      >
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm/5 text-para-text-secondary">
          <RouteStatusPill status="draft" />
          {changed ?? KIND_WORD[hotspot.kind]}
        </p>
        {lock && (
          <LockedDraft
            kind="hotspot"
            subjectId={draft.subject_id}
            lock={lock}
            onRetry={retry}
            onSettled={() => {
              onApproved();
              onClose();
            }}
          />
        )}
      </ReadingSheet>
    </div>
  );
}
