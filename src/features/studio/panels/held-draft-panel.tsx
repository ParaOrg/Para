import type { MapLibreMap } from 'maplibre-gl';

import { DraftLockNotice } from './draft-lock-notice';
import { draftedRouteOf, draftNameOf } from './drafted-route';
import { DraftedRouteFields } from './drafted-route-fields';
import { FormFacts } from './form-facts';
import { heldWords } from './panel-small-words';
import { RouteStatusPill } from './route-status-pill';
import { useDraftRowLock } from './use-draft-lock';
import { useStoredDraft } from './use-stored-draft';
import { BusyButton } from '../common/busy-button';
import { ReadingSheet } from '../common/reading-sheet';
import type { DraftRow } from '../data/review-schema';
import { LinePreview } from '../maps/line-preview';

interface HeldDraftPanelProps {
  map: MapLibreMap | null;
  /** Another editor's draft of a route with no approved row: it has no card to open. */
  draft: DraftRow;
  /** A new value each time it is tapped, which opens its small sheet. */
  chosen?: unknown;
  /** The places' names, for its ends and its title (useDraftPlaces). */
  places: ReadonlyMap<string, string>;
  /** Approved or discarded: the map's routes and places are read again. */
  onSettled: () => void;
  onClose: () => void;
}

/**
 * Another editor's draft of a new route, to look at (Figma I2 and I4): who is changing it, what it
 * says, all of it locked, and its ends on the map. Any editor may approve it as it stands; Discard
 * waits until it has gone 7 days without a change.
 */
export function HeldDraftPanel({
  map,
  draft,
  chosen,
  places,
  onSettled,
  onClose,
}: HeldDraftPanelProps) {
  const { lock: known, retry } = useDraftRowLock(draft);
  const lock = known ?? { state: 'checking' as const };
  const handleSettled = () => {
    onSettled();
    onClose();
  };
  const stored = useStoredDraft({
    kind: draft.kind,
    subjectId: draft.subject_id,
    onApproved: handleSettled,
    onDiscarded: handleSettled,
  });
  const route = draftedRouteOf(draft, places);
  const title = draftNameOf(draft, places);
  const isBusy = stored.isApproving || stored.isDiscarding;
  const small = heldWords(lock, title);
  const isAnothers = lock.state === 'other';
  return (
    <div data-testid="held-draft" data-map-foot-card className="contents">
      <ReadingSheet
        testId="card"
        label={title}
        title={title}
        smallTitle={small.title}
        smallLine={small.line}
        backLabel="Back"
        chosen={chosen}
        onBack={onClose}
        foot={
          <div className="flex w-full gap-2 *:flex-1">
            <BusyButton
              isBusy={stored.isDiscarding}
              variant="secondary"
              label={stored.isDiscarding ? 'Discarding…' : 'Discard…'}
              onClick={stored.discard}
              disabled={!isAnothers || isBusy || stored.otherDiscard?.state !== 'ready'}
            />
            <BusyButton
              isBusy={stored.isApproving}
              variant="primary"
              label={stored.isApproving ? 'Approving…' : 'Approve'}
              onClick={stored.approve}
              disabled={!isAnothers || isBusy}
            />
          </div>
        }
      >
        <FormFacts pill={<RouteStatusPill status="draft" />}>{route?.size}</FormFacts>
        <DraftLockNotice
          lock={lock}
          onRetry={retry}
          otherDiscard={stored.otherDiscard}
          error={stored.error}
          onRetryApprove={stored.keeping.onRetry}
        />
        {route && <DraftedRouteFields route={route} />}
      </ReadingSheet>
      {map && route && <LinePreview map={map} line={null} start={route.start} end={route.end} />}
      {stored.confirmDialog}
    </div>
  );
}
