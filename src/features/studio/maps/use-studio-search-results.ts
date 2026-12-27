import { useMemo } from 'react';

import type { Hotspot } from '@/features/routes/model/hotspots';
import type { SearchPlace } from '@/features/routes/model/place-search';
import type { Direction } from '@/features/routes/model/routes';
import type { SearchRow } from '@/features/routes/search/search-rows';
import type { SpotSource } from '@/features/routes/search/spot-source';
import { withoutRepeatedStreets } from '@/features/routes/search/street-rows';
import type { AreaSource } from '@/features/routes/search/use-areas';
import { useLandmarks, type LoadLandmarks } from '@/features/routes/search/use-landmarks';
import { useSearchRows, type SearchLimits } from '@/features/routes/search/use-search-rows';
import type { LngLat } from '@/shared/utils/geo';

import { pastedProblem } from './pasted-problem';
import type { RecentSearch } from './recent-searches';
import { groupRows, listedRows, type SearchScope } from './search-groups';

/**
 * Every match, uncut: the groups count and cut their own (groupRows), so a chip lists its group's
 * best even for a common word, and "View all (N)" counts them all. Place search has matched
 * every landmark and area already; the cut was only its lists'. The stores' search cuts its own.
 */
const STUDIO_LIMITS: SearchLimits = { results: Infinity, areas: Infinity };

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

/** What useStudioPlaceSearch is given: the sources, and what to do as the editor picks. */
export interface StudioPlaceSearchInputs extends StudioSearchSources {
  /** The map's centre as the editor types: equal matches list nearest it first. */
  whereNow: () => LngLat | null;
  /** The signed-in editor, whose recent searches these are; none while signed out. */
  editorId: string | undefined;
  /** A result or a recent search picked: the caller takes the camera there, or opens a card. */
  onPickRow: (row: SearchRow) => void;
  onPickRecent: (recent: RecentSearch) => void;
  /** Typing starts over (the last pick's dot and card go), or ✕ or a second Esc clears it all. */
  onRestart: () => void;
  onClear: () => void;
}

/**
 * The studio search's results for what is typed, in their groups under the chip on: place
 * search's own rows (useSearchRows), more of each than the public map lists, so a group can say
 * how many it found; a major street both the landmarks and the street files hold is listed once.
 * `ask` starts reading every source not yet read: the field calls it as it takes focus, so the
 * landmarks are on their way before the first letter.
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
  // Over every match, thousands of rows for a letter or two: worked out again only when the rows or
  // the chip change, not on the renders a key's own update, an arrow or the focus makes.
  const groups = useMemo(() => groupRows(withoutRepeatedStreets(rows), scope), [rows, scope]);
  const listed = listedRows(groups);
  // A pasted link that goes nowhere says why instead of either.
  const isUnlisted = listed.length === 0 && !pastedProblem(query);
  return {
    landmarks,
    groups,
    rows: listed,
    /** Nothing found, and nothing still on its way. */
    isEmpty: isUnlisted && !isStillLooking,
    /** Nothing found yet, and something still on its way. */
    isLooking: isUnlisted && isStillLooking,
    ask: () => {
      landmarks.ask();
      areas.ask();
      spots.ask();
    },
  };
}
