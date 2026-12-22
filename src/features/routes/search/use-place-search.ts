import { useMemo, useState } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import type { CommuterGroupKind } from './commuter-groups';
import { boxToOpen, type SearchRow } from './search-rows';
import type { SpotSource } from './spot-source';
import type { AreaSource } from './use-areas';
import { useLandmarks, type LoadLandmarks } from './use-landmarks';
import { useSearchRows, type SearchLimits } from './use-search-rows';
import { directionsAtHotspots } from '../model/directions-at';
import type { Hotspot, HotspotLink } from '../model/hotspots';
import type { HintuanNearHere } from '../model/landmark-goal';
import { hintuansNearLandmark } from '../model/landmark-search';
import type { Direction } from '../model/routes';
import type { Landmark } from '../published/landmark-file-schema';

export interface PlaceSearchInputs {
  /** What is typed, held by the page: its field is drawn before this loads. */
  field: { query: string; onQueryChange: (text: string) => void };
  hotspots: readonly Hotspot[];
  /** The map's directions and where each stops, for the routes at a hotspot. */
  directions: readonly Direction[];
  links: readonly HotspotLink[];
  /** Where the commuter is now, read as they type: equal matches list nearest first. */
  whereNow: () => LngLat | null;
  areas: AreaSource;
  spots: SpotSource;
  /** A Para place, or a hintuan near a landmark: the box to open, as a tap on it does. */
  onPick: (hotspot: Hotspot) => void;
  /** A landmark: the camera to its point. The Para routes near it are listed under the field. */
  onLookAt: (point: LngLat) => void;
  /** The search starts over: something typed, or Escape with nothing typed. */
  onSearchRestart: () => void;
  /** "Go here" on a hintuan near a landmark: the landmark and every hintuan near it, for the trip. */
  onGoHere: (landmark: Landmark, near: readonly HintuanNearHere[], hintuan: Hotspot) => void;
  loadLandmarks?: LoadLandmarks;
}

/** Every match, uncut: the groups count and cut their own (commuterGroups). */
const UNCUT: SearchLimits = { results: Infinity, areas: Infinity };

const NO_NOTE = () => null;

/**
 * Place search behind the commuter's field: its rows for what is typed, each source read on the
 * first letter, and what a row opens; a landmark's routes near here stay open until it is closed
 * or something is typed. The groups, their keys and the routes are useCommuterResults'.
 */
export function usePlaceSearch({
  field: { query, onQueryChange },
  hotspots,
  directions,
  links,
  whereNow,
  areas,
  spots,
  onPick,
  onLookAt,
  onSearchRestart,
  onGoHere,
  loadLandmarks,
}: PlaceSearchInputs) {
  // Where the commuter was at the last keystroke: read in the handler, never during render.
  const [from, setFrom] = useState<LngLat | null>(null);
  // The landmark whose routes near here are open, after it was chosen.
  const [landmark, setLandmark] = useState<Landmark | null>(null);
  const landmarks = useLandmarks(loadLandmarks);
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
  // The hintuans near the landmark chosen, for its panel (decision 8).
  const near = hintuansNearLandmark(landmark, hotspots, directionsAt);

  const handleQueryChange = (text: string) => {
    onQueryChange(text);
    setFrom(text.trim() === '' ? null : whereNow());
    if (text.trim() !== '') {
      setLandmark(null);
      onSearchRestart();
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
    landmark,
    near,
    directionsAt,
    handleQueryChange,
    handlePick: (row: SearchRow) => {
      handleQueryChange('');
      // Any pick lets the last landmark go: its routes near here would stand over what opens.
      setLandmark(row.type === 'landmark' ? row.match.landmark : null);
      if (row.type === 'place') onPick(boxToOpen(row.match));
      else if (row.type === 'area') areas.onPick(row.match.area);
      else if (row.type === 'spot') spots.onPick(row.match.spot);
      else onLookAt(row.match.landmark.point);
    },
    /** Escape: the field emptied, or, empty already, what the last pick left let go. */
    handleEscape: () => {
      if (query.trim() !== '') {
        handleQueryChange('');
        return;
      }
      setLandmark(null);
      onSearchRestart();
    },
    handlePickHintuan: (hintuan: Hotspot) => {
      setLandmark(null);
      onPick(hintuan);
    },
    handleGoHere: (hintuan: Hotspot) => {
      if (!landmark) return;
      setLandmark(null);
      onGoHere(landmark, near, hintuan);
    },
    closeLandmark: () => setLandmark(null),
  };
}
