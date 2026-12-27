import type { MapLibreMap } from 'maplibre-gl';

import { showDrafts } from './show-drafts';
import { useReviewQuery } from '../data/use-review-query';

interface DraftsOnMap {
  /** How many drafts there are; null until they are read, and signed out. */
  count: number | null;
  /** The camera onto every draft on the map. */
  showAll: () => void;
}

/** The drafts StudioDrafts draws, for the button that counts them and brings them into view. */
export function useDraftsOnMap(map: MapLibreMap | null, isSignedIn: boolean): DraftsOnMap {
  const { data: drafts } = useReviewQuery({ isEnabled: isSignedIn });
  const showAll = () => {
    if (map && drafts) showDrafts(map, drafts);
  };
  return { count: isSignedIn && drafts ? drafts.length : null, showAll };
}
