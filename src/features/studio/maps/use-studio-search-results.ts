import type { Hotspot } from '@/features/routes/model/hotspots';
import type { SearchPlace } from '@/features/routes/model/place-search';
import type { Direction } from '@/features/routes/model/routes';
import type { SpotSource } from '@/features/routes/search/spot-source';
import type { AreaSource } from '@/features/routes/search/use-areas';
import { useLandmarks, type LoadLandmarks } from '@/features/routes/search/use-landmarks';
import { useSearchRows, type SearchLimits } from '@/features/routes/search/use-search-rows';
import type { LngLat } from '@/shared/utils/geo';

import { groupRows, listedRows, type SearchScope } from './search-groups';
import { pastedProblem } from './search-look-up';

/** Enough of each source for "View all (N)" to count and a chip to list a group whole. */
const STUDIO_LIMITS: SearchLimits = { results: 40, areas: 20 };

/** What the studio search looks through. */
export interface StudioSearchSources {
  /** The studio's hotspots, each new place still in a draft among them (searchableHotspots). */
  hotspots: readonly Hotspot[];
  directionsAt: (hotspotId: string) => readonly Direction[];
  /** "Draft" after a new place's name, else null. */
  noteOf: (place: SearchPlace) => string | null;
  loadLandmarks?: LoadLandmarks;
  areas: AreaSource;
  spots: SpotSource;
}

/**
 * The studio search's results for what is typed, in their groups under the chip on: place
 * search's own rows (useSearchRows), more of each than the public map lists, so a group can say
 * how many it found. `ask` starts reading every source not yet read, on the first letter.
 */
export function useStudioSearchResults(
  query: string,
  scope: SearchScope,
  from: LngLat | null,
  sources: StudioSearchSources,
) {
  const { areas, spots } = sources;
  const landmarks = useLandmarks(sources.loadLandmarks);
  const { rows, isStillLooking } = useSearchRows(
    query,
    sources.hotspots,
    landmarks.state,
    from,
    sources.directionsAt,
    sources.noteOf,
    { areas, spots, limits: STUDIO_LIMITS },
  );
  const groups = groupRows(rows, scope);
  const listed = listedRows(groups);
  return {
    landmarks,
    groups,
    rows: listed,
    // Nothing found and nothing on its way; a pasted link that goes nowhere says why instead.
    isEmpty: listed.length === 0 && !isStillLooking && !pastedProblem(query),
    ask: () => {
      landmarks.ask();
      areas.ask();
      spots.ask();
    },
  };
}
