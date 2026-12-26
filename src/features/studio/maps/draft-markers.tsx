import type { MapLibreMap } from 'maplibre-gl';

import { DraftMark } from './draft-mark';
import { useStudioSession } from '../auth/use-studio-session';
import { isAnothersDraft } from '../data/draft-lock';
import { reviewAnchor } from '../data/review-geometry';
import { reviewDraftOf } from '../data/review-label';
import type { DraftRow } from '../data/review-schema';

interface DraftMarkersProps {
  map: MapLibreMap;
  drafts: DraftRow[];
  places: ReadonlyMap<string, string>;
  /** The draft that is open, by its id. */
  chosenId: string | null;
  onReview: (id: string) => void;
}

/** A mark at the middle of each draft that has a place on the map. */
export function DraftMarkers({ map, drafts, places, chosenId, onReview }: DraftMarkersProps) {
  const userId = useStudioSession()?.user.id ?? null;
  return drafts.map((draft) => {
    const at = reviewAnchor(draft.payload);
    return (
      at && (
        <DraftMark
          key={draft.id}
          map={map}
          at={at}
          name={reviewDraftOf(draft, places).label}
          isAnothers={userId !== null && isAnothersDraft(draft, userId)}
          isChosen={draft.id === chosenId}
          onOpen={() => onReview(draft.id)}
        />
      )
    );
  });
}
