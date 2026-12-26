import type { MapLibreMap } from 'maplibre-gl';

import { APP_MOVE } from '@/features/routes/map/map-view';
import { overview } from '@/features/routes/map/use-overviews';

import { reviewLines } from '../data/review-geometry';
import { useReviewQuery } from '../data/use-review-query';

/** How close the camera comes to a draft that is one point on the map. */
const ONE_DRAFT_ZOOM = 16;

interface DraftsOnMap {
  /** How many drafts there are; null until they are read, and signed out. */
  count: number | null;
  /** The camera onto every draft on the map. False when none of them is there to show. */
  showAll: () => boolean;
}

/** The drafts StudioDrafts draws, for the button that counts them and brings them into view. */
export function useDraftsOnMap(map: MapLibreMap | null, isSignedIn: boolean): DraftsOnMap {
  const { data: drafts } = useReviewQuery({ isEnabled: isSignedIn });
  const showAll = () => {
    const points = (drafts ?? []).flatMap(({ payload }) => reviewLines(payload).flat());
    const [only] = points;
    if (!map || !only) return false;
    if (points.length === 1) map.easeTo({ center: only, zoom: ONE_DRAFT_ZOOM }, APP_MOVE);
    else overview(map, [points], null, 'low');
    return true;
  };
  return { count: isSignedIn && drafts ? drafts.length : null, showAll };
}
