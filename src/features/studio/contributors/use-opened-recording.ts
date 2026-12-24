import { useCallback, useMemo, useState } from 'react';

import { NO_NEARBY_PLACE, nearPlaceName } from '@/features/routes/geo/near-place';
import type { Hotspot } from '@/features/routes/model/hotspots';

import { alongTheWay, type WayPoint } from './along-the-way';
import type { RecordingPin } from './opened-data';
import { recordingPins } from './recording-pins';
import { stretchesOf, type Stretch } from './recording-stretches';
import { endName, type PlaceOf } from './way-words';
import type { Contribution } from '../data/contributions-read';
import { useContributionDetailQuery, useRefusedIds } from '../data/use-contributions-query';

const NO_STRETCHES: readonly Stretch[] = [];
const NO_WAY: readonly WayPoint[] = [];
const NO_PINS: readonly RecordingPin[] = [];

interface Opening {
  openedId: string | null;
  /** The recording last closed, where the list puts the focus as it comes back. */
  closedId: string | null;
}

/**
 * The recording opened from the list, read whole: its line's stretches, everything along it with
 * the place each is near, and its pins for the map. A withdrawn one is never read. Null is a list
 * not read yet; one read without the opened recording closes it for good.
 */
export function useOpenedRecording(
  contributions: readonly Contribution[] | null,
  hotspots: readonly Hotspot[],
) {
  const [{ openedId, closedId }, setOpening] = useState<Opening>({
    openedId: null,
    closedId: null,
  });
  const [highlightedPiece, setHighlightedPiece] = useState<number | null>(null);
  const refused = useRefusedIds();
  const opened = contributions?.find((c) => c.id === openedId) ?? null;
  // Set as it renders, so no list read later brings it back opened.
  if (openedId !== null && contributions && !opened)
    setOpening({ openedId: null, closedId: openedId });
  const isWithdrawn = !!opened && opened.consentWithdrawnAt !== null;
  const read = useContributionDetailQuery(opened && !isWithdrawn ? opened.id : null);
  // The list may be older than this read, and this read than the last check: any no is a no.
  const isAvailable =
    !isWithdrawn && read.data?.isAvailable !== false && !(opened && refused.includes(opened.id));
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
      const name = point.kind === 'flag' ? placeOf(point) : endName(opened, point, placeOf);
      return name === null || name === NO_NEARBY_PLACE ? '' : name;
    };
    return { stretches, way, pins: recordingPins(opened, way, stretches, pinName), placeOf };
  }, [opened, detail, hotspots]);

  const open = useCallback((id: string) => {
    setOpening((was) => ({ ...was, openedId: id }));
    setHighlightedPiece(null);
  }, []);
  // By its id: a change that ends late never closes a recording opened since.
  const close = (id: string) =>
    setOpening((was) => (was.openedId === id ? { openedId: null, closedId: id } : was));
  return {
    opened,
    open,
    close,
    closedId,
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
