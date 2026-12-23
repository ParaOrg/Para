import { useMemo, useState } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import type { CommuterGroupKind } from './commuter-groups';
import type { SpotSource } from './spot-source';
import type { AreaSource } from './use-areas';
import { useLandmarks, type LoadLandmarks } from './use-landmarks';
import { useSearchRows, type SearchLimits } from './use-search-rows';
import { directionsAtHotspots } from '../model/directions-at';
import type { Hotspot, HotspotLink } from '../model/hotspots';
import type { Direction } from '../model/routes';

export interface PlaceSearchInputs {
  /** What is typed, held by the page: its field is drawn before this loads. */
  field: { query: string; onQueryChange: (text: string) => void };
  hotspots: readonly Hotspot[];
  /** The map's directions and where each stops, for the routes at a hotspot. */
  directions: readonly Direction[];
  links: readonly HotspotLink[];
  /** Where the commuter is now, read as they type: equal matches list nearest first. */
  whereNow: () => LngLat | null;
  areas: Omit<AreaSource, 'onPick'>;
  spots: Omit<SpotSource, 'onPick'>;
  loadLandmarks?: LoadLandmarks;
  /** The landmarks another search has read, or is reading, to look through instead of its own. */
  landmarks?: ReturnType<typeof useLandmarks>;
}

/** Every match, uncut: the groups count and cut their own (commuterGroups). */
const UNCUT: SearchLimits = { results: Infinity, areas: Infinity };

const NO_NOTE = () => null;

/**
 * Place search behind the commuter's field: its rows for what is typed, each source read on the
 * first letter. The groups, their keys and the routes are useCommuterResults', and what a row
 * opens is the page's.
 */
export function usePlaceSearch({
  field: { query, onQueryChange },
  hotspots,
  directions,
  links,
  whereNow,
  areas,
  spots,
  loadLandmarks,
  landmarks: readElsewhere,
}: PlaceSearchInputs) {
  // Where the commuter was at the last keystroke: read in the handler, never during render.
  const [from, setFrom] = useState<LngLat | null>(null);
  const ownLandmarks = useLandmarks(loadLandmarks);
  const landmarks = readElsewhere ?? ownLandmarks;
  // One lookup while the map's lists stand: the rows, thousands for a letter, are kept by it.
  const directionsAt = useMemo(() => directionsAtHotspots(directions, links), [directions, links]);
  const { rows, isStillLooking } = useSearchRows(
    query,
    hotspots,
    landmarks.state,
    from,
    directionsAt,
    NO_NOTE,
    { areas, spots, limits: UNCUT },
  );

  const handleQueryChange = (text: string) => {
    onQueryChange(text);
    setFrom(text.trim() === '' ? null : whereNow());
    if (text.trim() !== '') {
      landmarks.ask();
      areas.ask();
      spots.ask();
    }
  };

  return {
    rows,
    isStillLooking,
    /**
     * Whether a file this text needs did not load (a street file fails only its own queries), of
     * those the group viewed alone lists from: Places from the landmark file, Areas & streets from
     * all three, Para's own from none.
     */
    hasFailedFor: (text: string, viewed: CommuterGroupKind | null): boolean => {
      if (viewed === 'routes' || viewed === 'transit') return false;
      if (landmarks.state.status === 'failed') return true;
      if (viewed === 'places') return false;
      return areas.status === 'failed' || (spots.statusFor?.(text) ?? spots.status) === 'failed';
    },
    /** Every file that failed asked for again; the others are left as they are. */
    retryFailed: () => {
      landmarks.retry();
      areas.retry();
      spots.retry();
    },
    landmarks,
    directionsAt,
    handleQueryChange,
    /** Escape, once the list is closed: the field emptied. */
    handleEscape: () => handleQueryChange(''),
  };
}
