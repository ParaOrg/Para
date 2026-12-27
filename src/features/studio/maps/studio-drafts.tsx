import { useQueryClient } from '@tanstack/react-query';
import type { MapLibreMap } from 'maplibre-gl';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';

import { DraftLines } from './draft-lines';
import { DraftMarkers } from './draft-markers';
import { showDrafts } from './show-drafts';
import { useDraftPlaces } from './use-draft-places';
import { subscribeReviewChanges } from '../data/review-events';
import { reviewKeys } from '../data/review-keys';
import type { DraftRow } from '../data/review-schema';
import { useReviewQuery } from '../data/use-review-query';
import { DraftPlaceCard } from '../panels/draft-place-card';
import { DraftsPanel } from '../panels/drafts-panel';
import { HeldDraftPanel } from '../panels/held-draft-panel';
import type { DraftOpening } from '../panels/use-open-draft';

const NO_DRAFTS: DraftRow[] = [];

interface StudioDraftsProps {
  map: MapLibreMap | null;
  /** The approved hotspots, which name the routes drafted between them. */
  hotspots: readonly HotspotRow[];
  /** A draft tapped, and the direction whose line was; `isToEdit` from a place card's Edit. */
  onOpenDraft: (draft: DraftRow, directionId?: string, isToEdit?: boolean) => DraftOpening;
  /** Another editor's new draft approved from its panel: the map reads its rows again. */
  onApproved: () => void;
  /** The Drafts panel is open (Figma I1); it waits behind whatever is opened from it. */
  isListOpen: boolean;
  /** A route's or a hotspot's card is open, or the picker a route starts from. */
  isCardOpen: boolean;
  onListClose: () => void;
}

/**
 * Every draft on the map, signed in: a route's drawn ways dashed, a mark at each draft, and the
 * list of them by name. A tap opens one to read first (useOpenDraft): a route's in its route line
 * detail on a computer, a place that is a draft only in its card here (DraftPlaceCard); another
 * editor's new route, which has no card, in its panel (HeldDraftPanel).
 */
export function StudioDrafts({
  map,
  hotspots,
  onOpenDraft,
  onApproved,
  isListOpen,
  isCardOpen,
  onListClose,
}: StudioDraftsProps) {
  const client = useQueryClient();
  const query = useReviewQuery();
  const drafts = query.data;
  const names = useDraftPlaces(drafts ?? NO_DRAFTS, hotspots);
  useEffect(
    () =>
      subscribeReviewChanges(() => {
        void client.invalidateQueries({ queryKey: reviewKeys.all });
      }),
    [client],
  );
  // A new function every render: the ref keeps what the map's layers call from changing with it.
  const onOpenDraftRef = useRef(onOpenDraft);
  useEffect(() => {
    onOpenDraftRef.current = onOpenDraft;
  }, [onOpenDraft]);
  // Another editor's new route tapped: it has no card, so its panel shows here.
  const [held, setHeld] = useState<{ draft: DraftRow } | null>(null);
  // A place that is a draft only, tapped: its card shows here.
  const [place, setPlace] = useState<{ draft: DraftRow; hotspot: HotspotRow } | null>(null);
  // What a card takes the panel's place from is let go: the card closed leaves the map, or the list.
  const [wasCardOpen, setWasCardOpen] = useState(isCardOpen);
  if (isCardOpen !== wasCardOpen) {
    setWasCardOpen(isCardOpen);
    if (isCardOpen) {
      setHeld(null);
      setPlace(null);
    }
  }
  const openDraft = useCallback(
    (id: string, directionId?: string) => {
      const draft = drafts?.find((d) => d.id === id);
      if (!draft) return;
      const opening = onOpenDraftRef.current(draft, directionId);
      setHeld(opening === 'held' ? { draft } : null);
      setPlace(typeof opening === 'object' ? { draft, hotspot: opening.place } : null);
    },
    [drafts],
  );
  const openListed = (id: string) => {
    // First, so what opens may take the camera on from there.
    if (map) showDrafts(map, drafts?.filter((d) => d.id === id) ?? []);
    openDraft(id);
  };
  // It goes with its draft, approved or discarded.
  const placeDraft = place && drafts?.find((d) => d.id === place.draft.id);
  const chosenId = held?.draft.id ?? placeDraft?.id ?? null;
  return (
    <>
      {drafts && <DraftLines map={map} drafts={drafts} chosenId={chosenId} onReview={openDraft} />}
      {map && drafts && (
        <DraftMarkers
          map={map}
          drafts={drafts}
          places={names}
          chosenId={chosenId}
          onReview={openDraft}
        />
      )}
      {isListOpen && (
        <DraftsPanel
          drafts={drafts}
          hasFailed={query.isError}
          onRetry={() => void query.refetch()}
          places={names}
          hidden={isCardOpen || chosenId !== null}
          onOpen={openListed}
          onClose={onListClose}
        />
      )}
      {held && (
        <HeldDraftPanel
          key={held.draft.id}
          map={map}
          draft={held.draft}
          chosen={held}
          places={names}
          onSettled={onApproved}
          onClose={() => setHeld(null)}
        />
      )}
      {place && placeDraft && (
        <DraftPlaceCard
          key={placeDraft.id}
          map={map}
          draft={placeDraft}
          chosen={place}
          hotspot={place.hotspot}
          onEdit={() => {
            setPlace(null);
            onOpenDraftRef.current(placeDraft, undefined, true);
          }}
          onApproved={onApproved}
          onClose={() => setPlace(null)}
        />
      )}
    </>
  );
}
