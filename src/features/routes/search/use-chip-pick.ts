import { useState } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import {
  chipNeedsLandmarks,
  chipPlaces,
  SEARCH_CHIPS,
  type ChipKind,
  type ChipPlace,
} from './search-chips';
import type { LandmarksState } from './use-landmarks';
import type { Hotspot } from '../model/hotspots';

interface ChipPickInputs {
  hotspots: readonly Hotspot[];
  landmarks: { state: LandmarksState; ask: () => void; retry: () => void };
  /** Where the commuter is, read as a chip is tapped; null with location off. */
  whereNow: () => LngLat | null;
  /** The middle of the map in sight, read as a chip is tapped; null before the map is made. */
  centreNow: () => LngLat | null;
  /** The commuter's first fix since location came on: a list from the centre sorts from it once. */
  whereFix: LngLat | null;
}

/** Where a picked chip lists from, and whether that was only the map's centre. */
interface PickedChip {
  kind: ChipKind;
  from: LngLat;
  isFromCentre: boolean;
}

/**
 * The chip picked before anything is typed (commuter search, ticket 03; open question 3), and its
 * places nearest first: from the commuter, else from the middle in sight until a fix comes in,
 * when the list sorts once from the commuter. A second tap lets the chip go.
 */
export function useChipPick({
  hotspots,
  landmarks,
  whereNow,
  centreNow,
  whereFix,
}: ChipPickInputs) {
  const [picked, setPicked] = useState<PickedChip | null>(null);
  if (picked?.isFromCentre && whereFix)
    setPicked({ ...picked, from: whereFix, isFromCentre: false });
  const marks = landmarks.state.status === 'ready' ? landmarks.state.landmarks.landmarks : [];
  const places: ChipPlace[] = picked ? chipPlaces(picked.kind, hotspots, marks, picked.from) : [];

  return {
    picked: picked?.kind ?? null,
    places,
    /** The landmark file as the picked chip needs it: null for Terminals, which needs none. */
    source: picked && chipNeedsLandmarks(picked.kind) ? landmarks : null,
    /** What a screen reader hears of the picked chip; null with none picked. */
    notice: picked ? chipNotice(picked.kind, places.length, landmarks.state) : null,
    letGo: () => setPicked(null),
    toggle: (kind: ChipKind) => {
      if (picked?.kind === kind) {
        setPicked(null);
        return;
      }
      const commuter = whereNow();
      const from = commuter ?? centreNow();
      if (!from) return;
      setPicked({ kind, from, isFromCentre: !commuter });
      if (chipNeedsLandmarks(kind)) landmarks.ask();
    },
  };
}

/** A picked chip's count as a screen reader hears it, once its places are in. */
function chipNotice(kind: ChipKind, count: number, state: LandmarksState): string {
  const label = SEARCH_CHIPS.find((chip) => chip.kind === kind)?.label ?? '';
  if (chipNeedsLandmarks(kind) && state.status === 'loading') return '';
  // A failed file is no "0 near": said as the line under the rows says it.
  if (chipNeedsLandmarks(kind) && state.status === 'failed')
    return 'Landmarks didn’t load. Para’s own places still show.';
  return `${count} ${label.toLowerCase()} near, nearest first`;
}
