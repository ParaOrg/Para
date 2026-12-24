import { useCallback, useMemo, useState } from 'react';

import { NO_NEARBY_PLACE, nearPlaceName } from '@/features/routes/geo/near-place';
import type { Hotspot } from '@/features/routes/model/hotspots';

import { alongTheWay, type WayPoint } from './along-the-way';
import type { RecordingPin } from './opened-data';
import { recordingPins } from './recording-pins';
import { stretchesOf, type Stretch } from './recording-stretches';
import { endName, type PlaceOf } from './way-words';
import type { Contribution } from '../data/contributions-read';
import { useContributionDetailQuery } from '../data/use-contributions-query';

const NO_STRETCHES: readonly Stretch[] = [];
const NO_WAY: readonly WayPoint[] = [];
const NO_PINS: readonly RecordingPin[] = [];

/**
 * The recording opened from the list, read whole: its line's stretches, everything along it with
 * the place each is near, and its pins for the map. A withdrawn one is never read.
 */
export function useOpenedRecording(
  contributions: readonly Contribution[],
  hotspots: readonly Hotspot[],
) {
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [highlightedPiece, setHighlightedPiece] = useState<number | null>(null);
  const opened = contributions.find((c) => c.id === openedId) ?? null;
  const isWithdrawn = !!opened && opened.consentWithdrawnAt !== null;
  const read = useContributionDetailQuery(opened && !isWithdrawn ? opened.id : null);
  // The list may be older than this read: either one saying no is a no.
  const isAvailable = !isWithdrawn && read.data?.isAvailable !== false;
  const detail = opened && isAvailable ? (read.data ?? null) : null;

  // Memoized: the map draws the pins again whenever they are not the same ones.
  const { stretches, way, pins, placeOf } = useMemo(() => {
    // With no hotspots read there is nothing to be near, which is not the same as no place near.
    const placeOf: PlaceOf = ({ at }) =>
      hotspots.length === 0 ? null : nearPlaceName(at, hotspots);
    if (!opened || !detail) return { stretches: NO_STRETCHES, way: NO_WAY, pins: NO_PINS, placeOf };
    const stretches = stretchesOf(opened, detail);
    const way = alongTheWay(opened, detail);
    const pinName = (point: WayPoint) => {
      const name = endName(opened, point, placeOf);
      return name === null || name === NO_NEARBY_PLACE ? '' : name;
    };
    return { stretches, way, pins: recordingPins(opened, way, stretches, pinName), placeOf };
  }, [opened, detail, hotspots]);

  const open = useCallback((id: string | null) => {
    setOpenedId(id);
    setHighlightedPiece(null);
  }, []);
  return {
    opened,
    open,
    detail,
    isAvailable,
    isReading: read.isPending,
    hasFailed: read.isError,
    retry: () => void read.refetch(),
    stretches,
    way,
    pins,
    placeOf,
    highlightedPiece,
    highlight: setHighlightedPiece,
  };
}

export type OpenedRecordingState = ReturnType<typeof useOpenedRecording>;
