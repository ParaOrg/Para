import type { MapLibreMap } from 'maplibre-gl';

import { DraftMark } from './draft-mark';
import { useStudioSession } from '../auth/use-studio-session';
import { isAnothersDraft } from '../data/draft-lock';
import { reviewAnchor } from '../data/review-geometry';
import type { DraftRow } from '../data/review-schema';
import { draftNameOf } from '../panels/drafted-route';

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
          name={draftNameOf(draft, places)}
          isAnothers={userId !== null && isAnothersDraft(draft, userId)}
          isChosen={draft.id === chosenId}
          onOpen={() => onReview(draft.id)}
        />
      )
    );
  });
}
