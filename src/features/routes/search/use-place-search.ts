import { useId, useState, type KeyboardEvent } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { resultId } from './place-search-results';
import { announce } from './search-announcement';
import { boxToOpen, type SearchRow } from './search-rows';
import { useLandmarks, type LoadLandmarks } from './use-landmarks';
import { useSearchRows, type MoreSources } from './use-search-rows';
import type { Hotspot } from '../model/hotspots';
import type { HintuanNearHere } from '../model/landmark-goal';
import { routesNearHere } from '../model/landmark-search';
import type { SearchPlace } from '../model/place-search';
import type { Direction } from '../model/routes';
import type { Landmark } from '../published/landmark-file-schema';

/** With the caller's areas, after Para's places, and spots, after the landmarks. */
export interface PlaceSearchInputs extends MoreSources {
  hotspots: readonly Hotspot[];
  directionsAt: (hotspotId: string) => readonly Direction[];
  whereNow: () => LngLat | null;
  onPick: (hotspot: Hotspot) => void;
  onLookAt: (point: LngLat) => void;
  onPickLandmark?: (landmark: Landmark) => void;
  onSearchRestart?: () => void;
  onGoHere?: (landmark: Landmark, near: readonly HintuanNearHere[], hintuan: Hotspot) => void;
  noteOf?: (place: SearchPlace) => string | null;
  loadLandmarks?: LoadLandmarks;
  /** What is typed, when the caller holds it (the public map's field, drawn before this loads). */
  field?: { query: string; onQueryChange: (text: string) => void };
}

const NO_NOTE = () => null;

/** Place search's state and keys: what is typed, the row on, the rows, and the landmark open. */
export function usePlaceSearch({
  hotspots,
  directionsAt,
  whereNow,
  onPick,
  onLookAt,
  onPickLandmark,
  onSearchRestart,
  onGoHere,
  noteOf = NO_NOTE,
  loadLandmarks,
  field,
  ...more
}: PlaceSearchInputs) {
  const listId = useId();
  const [ownQuery, setOwnQuery] = useState('');
  const query = field?.query ?? ownQuery;
  const [activeIndex, setActiveIndex] = useState(-1);
  // Where the commuter was at the last keystroke: read in the handler, never during render.
  const [from, setFrom] = useState<LngLat | null>(null);
  // The landmark whose routes near here are open, after it was chosen.
  const [landmark, setLandmark] = useState<Landmark | null>(null);
  const landmarks = useLandmarks(loadLandmarks);
  const found = useSearchRows(query, hotspots, landmarks.state, from, directionsAt, noteOf, more);
  const { rows } = found;
  const isOpen = query.trim() !== '';
  const hasActive = activeIndex >= 0 && activeIndex < rows.length;
  const hasList = rows.length > 0;
  const isEmpty = isOpen && !hasList && !found.isStillLooking;
  const emptyMessage = isEmpty ? `No place called ‘${query.trim()}’ yet` : '';
  // The hintuans near the landmark chosen, for its panel (decision 8).
  const near = landmark
    ? routesNearHere(landmark.reach, hotspots, (id) =>
        directionsAt(id).map((direction) => direction.id),
      )
    : [];
  const announcement = announce({
    isOpen,
    emptyMessage,
    hasFailed: landmarks.state.status === 'failed',
    landmark,
    nearCount: near.length,
  });

  const handleQueryChange = (text: string) => {
    (field?.onQueryChange ?? setOwnQuery)(text);
    setActiveIndex(-1);
    setFrom(text.trim() === '' ? null : whereNow());
    if (text.trim() !== '') {
      setLandmark(null);
      onSearchRestart?.();
      landmarks.ask();
      more.areas?.ask();
      more.spots?.ask();
    }
  };

  const handlePick = (row: SearchRow) => {
    handleQueryChange('');
    if (row.type === 'place') onPick(boxToOpen(row.match));
    else if (row.type === 'area') more.areas?.onPick(row.match.area);
    else if (row.type === 'spot') more.spots?.onPick(row.match.spot);
    else {
      onLookAt(row.match.landmark.point);
      if (onPickLandmark) onPickLandmark(row.match.landmark);
      else setLandmark(row.match.landmark);
    }
  };

  // The field keeps focus (aria-activedescendant), so the browser would not scroll the row in.
  const moveTo = (index: number) => {
    setActiveIndex(index);
    document.getElementById(resultId(listId, index))?.scrollIntoView({ block: 'nearest' });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const isListKey = hasList && ['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key);
    if (event.key !== 'Escape' && !isListKey) return;
    // The field's own key: taken here, so the card behind the field does not act on it too.
    event.preventDefault();
    if (event.key === 'Escape') {
      if (isOpen) handleQueryChange('');
      else {
        setLandmark(null);
        onSearchRestart?.();
      }
    } else if (event.key === 'ArrowDown') {
      moveTo(hasActive ? (activeIndex + 1) % rows.length : 0);
    } else if (event.key === 'ArrowUp') {
      moveTo(activeIndex <= 0 ? rows.length - 1 : activeIndex - 1);
    } else handlePick(rows[hasActive ? activeIndex : 0]);
  };

  const handlePickHintuan = (hintuan: Hotspot) => {
    setLandmark(null);
    onPick(hintuan);
  };

  // Given the caller's handler only: without it, the panel has no "Go here".
  const handleGoHere =
    onGoHere &&
    ((hintuan: Hotspot) => {
      if (!landmark) return;
      setLandmark(null);
      onGoHere(landmark, near, hintuan);
    });

  return {
    listId,
    query,
    rows,
    landmarks,
    landmark,
    near,
    isOpen,
    hasList,
    activeIndex: hasActive ? activeIndex : -1,
    emptyMessage,
    announcement,
    handleQueryChange,
    handlePick,
    handleKeyDown,
    handlePickHintuan,
    handleGoHere,
    closeLandmark: () => setLandmark(null),
  };
}
