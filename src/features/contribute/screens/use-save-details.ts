import { useState } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { fareFromText } from './fare-text';
import type { RecordingDetails } from '../recorder/recording-state';
import { endPlaceName } from '../stop-notes/stop-place';
import { useHotspotsRead } from '../stop-notes/use-hotspots-read';
import { RIDE_ENDS, type RideEnd, type RideKind } from '../storage/recording-schema';

export interface SaveDetails {
  /** What a save keeps, as it stands now. */
  details: RecordingDetails;
  /** The two ends' names as they stand, Para's own until the contributor types over them. */
  names: Record<RideEnd, string>;
  hasFilledNames: boolean;
  setName: (end: RideEnd, name: string) => void;
  setRideKind: (rideKind: RideKind) => void;
  /** The fare as typed. One that cannot be read is no part of `details`, and is said on the form. */
  fareText: string;
  isFareUnread: boolean;
  setFareText: (fareText: string) => void;
  setDescription: (description: string) => void;
}

/**
 * What is said of a ride on the Save form, all of it optional. The names of its ends start as the
 * nearest published hotspots', once those are read; one typed over, or cleared, is the
 * contributor's from then on. While `areNamesOpen`, their sheet shows what it opened with: names
 * read meanwhile wait for it to close, so none lands in a field being typed into.
 */
export function useSaveDetails(
  startAt: LngLat | null,
  endAt: LngLat | null,
  areNamesOpen: boolean,
): SaveDetails {
  const hotspotsRead = useHotspotsRead();
  const [hotspotsShown, setHotspotsShown] = useState(hotspotsRead);
  if (!areNamesOpen && hotspotsShown !== hotspotsRead) setHotspotsShown(hotspotsRead);
  const hotspots = hotspotsShown ?? [];
  const [typedNames, setTypedNames] = useState<Partial<Record<RideEnd, string>>>({});
  const [rideKind, setRideKind] = useState<RideKind | null>(null);
  const [fareText, setFareText] = useState('');
  const [description, setDescription] = useState('');

  const { farePhp, error: fareError } = fareFromText(fareText);
  const placeNames: Record<RideEnd, string> = {
    start: endPlaceName(startAt, hotspots),
    end: endPlaceName(endAt, hotspots),
  };
  const names: Record<RideEnd, string> = {
    start: typedNames.start ?? placeNames.start,
    end: typedNames.end ?? placeNames.end,
  };
  const filledNames = RIDE_ENDS.filter(
    (end) => typedNames[end] === undefined && placeNames[end] !== '',
  );

  return {
    details: {
      startPointName: names.start,
      endPointName: names.end,
      description,
      rideKind,
      ...(farePhp !== undefined && { farePhp }),
      ...(filledNames.length > 0 && { filledNames }),
    },
    names,
    hasFilledNames: filledNames.length > 0,
    setName: (end, name) => setTypedNames((typed) => ({ ...typed, [end]: name })),
    setRideKind,
    fareText,
    isFareUnread: fareError !== undefined,
    setFareText,
    setDescription,
  };
}
