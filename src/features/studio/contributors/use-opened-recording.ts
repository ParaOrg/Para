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

interface Opening {
  openedId: string | null;
  /** Counts what is opened, the recording already open too. */
  openings: number;
  /** The recording last closed, where the list puts the focus as it comes back. */
  closedId: string | null;
  /** A part of its line is being taken. */
  isTakingPart: boolean;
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
  const [{ openedId, openings, closedId, isTakingPart }, setOpening] = useState<Opening>({
    openedId: null,
    openings: 0,
    closedId: null,
    isTakingPart: false,
  });
  const [highlightedPiece, setHighlightedPiece] = useState<number | null>(null);
  const opened = contributions?.find((c) => c.id === openedId) ?? null;
  // Set as it renders, so no list read later brings it back opened.
  if (openedId !== null && contributions && !opened)
    setOpening({ openedId: null, openings, closedId: openedId, isTakingPart: false });
  const isAvailable = !!opened?.isAvailable;
  const read = useContributionDetailQuery(isAvailable ? openedId : null);
  const detail = read.data ?? null;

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
    setOpening((was) => ({
      ...was,
      openedId: id,
      openings: was.openings + 1,
      isTakingPart: false,
    }));
    setHighlightedPiece(null);
  }, []);
  // By its id: a change that ends late never closes a recording opened since.
  const close = (id: string) =>
    setOpening((was) =>
      was.openedId === id ? { ...was, openedId: null, closedId: id, isTakingPart: false } : was,
    );
  const takePart = (isTaking: boolean) => setOpening((was) => ({ ...was, isTakingPart: isTaking }));
  return {
    opened,
    openings,
    open,
    close,
    closedId,
    /** Its line is on the map to take a part of: one withdrawn meanwhile has none. */
    isTakingPart: isTakingPart && detail !== null,
    takePart,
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
