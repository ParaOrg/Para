import type { MapLibreMap } from 'maplibre-gl';
import { useState } from 'react';

import { Button } from '@/design-system/primitives/button';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { SheetHeight } from '@/shared/ui/bottom-sheet';

import { DraftPlaceFacts } from './draft-place-facts';
import { LockedDraft } from './locked-draft';
import { heldWords } from './panel-small-words';
import { KIND_WORD } from './place-summary';
import { RouteStatusPill } from './route-status-pill';
import { useDraftRowLock } from './use-draft-lock';
import { ReadingSheet } from '../common/reading-sheet';
import type { DraftRow } from '../data/review-schema';
import { useBoxOnMap } from '../maps/use-box-on-map';

/** A phone's sheet opens on the whole of it: its name, its facts, and what can be done. */
const OPENS_AT = 0.36;
/** Taller where it also says who is changing it, with what may be done about theirs. */
const HELD_OPENS_AT = 0.6;

interface DraftPlaceCardProps {
  map: MapLibreMap | null;
  /** The draft of a place with no approved row yet: a new terminal or hintuan. */
  draft: DraftRow;
  /** A new value each time it is tapped, which opens its small sheet. */
  chosen?: unknown;
  /** The place as its draft has it (useDraftOnly). */
  hotspot: HotspotRow;
  /** Opens the editor on the draft: Edit, the editor's own draft only. */
  onEdit: () => void;
  /** Another editor's draft approved from the card: the map reads its places again. */
  onApproved: () => void;
  onClose: () => void;
}

/**
 * A place that is a draft only, read before it is edited (Figma I3): its box on the map, what it
 * is, when it was changed, and Edit; another editor's says who is changing it, with Approve. No
 * Take down: nothing of it is on the map yet.
 */
export function DraftPlaceCard({
  map,
  draft,
  chosen,
  hotspot,
  onEdit,
  onApproved,
  onClose,
}: DraftPlaceCardProps) {
  const { lock, retry } = useDraftRowLock(draft);
  const [snap, onSnap] = useState<SheetHeight['snap']>(lock ? HELD_OPENS_AT : OPENS_AT);
  useBoxOnMap(map, hotspot);
  const small = lock
    ? heldWords(lock, hotspot.name)
    : { title: hotspot.name, line: `${KIND_WORD[hotspot.kind]} · Draft, not published` };
  return (
    <div data-testid="draft-place-card" data-map-foot-card className="contents">
      <ReadingSheet
        testId="card"
        label={hotspot.name}
        title={hotspot.name}
        smallTitle={small.title}
        smallLine={small.line}
        backLabel="Back"
        chosen={chosen}
        onBack={onClose}
        height={{ snap, onSnap }}
        foot={
          <div className="flex w-full gap-2 *:flex-1">
            <Button variant="secondary" label="Close" onClick={onClose} />
            <Button
              variant="primary"
              label={`Edit ${hotspot.kind}`}
              disabled={!!lock}
              onClick={onEdit}
            />
          </div>
        }
      >
        <div className="flex">
          <RouteStatusPill status="draft" />
        </div>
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
        <DraftPlaceFacts draft={draft} kind={hotspot.kind} isOwn={!lock} />
      </ReadingSheet>
    </div>
  );
}
