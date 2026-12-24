import type { MapLibreMap } from 'maplibre-gl';
import { useCallback, useState } from 'react';

import { boxCentre } from '@/features/routes/geo/box-centre';
import { coarsePointer } from '@/features/routes/map/tap';
import type { EntryPoint } from '@/features/routes/model/hotspot-schema';
import type { LngLat } from '@/shared/utils/geo';

import type { DrawRefs } from './draw-context';
import { refusedAt } from './entry-point-checks';
import { PLACING_KEYS, PLACING_TOUCH } from './entry-point-words';
import { MOST_ENTRY_POINTS, newEntryPoint, type DrawnEntryPoint } from './station-entry-points';
import type { EntryPointNotices } from './use-entry-point-notices';
import { ADD_ID, CANCEL_ID, markId, rowId } from './use-focus-after';
import { usePlacing } from './use-placing';
import type { useSelection } from './use-selection';
import type { StationHeld } from './use-station';

interface AddingActions {
  selection: ReturnType<typeof useSelection>;
  /** The points as they become. False when nothing may change. */
  write: (points: DrawnEntryPoint[]) => boolean;
  notices: EntryPointNotices;
}

/** A station's new entry point: placed by the next tap on the map, or at the box's middle. */
export function useAdding(
  map: MapLibreMap | null,
  { station, stationRef, focusAfter }: StationHeld,
  { points: ringRef }: Pick<DrawRefs, 'points'>,
  { selection, write, notices }: AddingActions,
) {
  const { select, selectEntryPoint } = selection;
  const { refuse, dismiss, speak, say } = notices;
  /** The station waiting for a tap, by the list it opened with: another one opened waits for none. */
  const [waiting, setWaiting] = useState<EntryPoint[] | null>(null);
  const isPlacing = station !== null && waiting === station.opened;

  const startPlacing = useCallback(() => {
    const held = stationRef.current;
    if (!held) return;
    select(null);
    dismiss();
    setWaiting(held.opened);
    speak(coarsePointer() ? PLACING_TOUCH : PLACING_KEYS);
    focusAfter([CANCEL_ID, ADD_ID]);
  }, [stationRef, select, dismiss, speak, focusAfter]);

  const stopPlacing = useCallback(() => {
    if (!isPlacing) return;
    setWaiting(null);
    dismiss();
    speak('');
    focusAfter([ADD_ID]);
  }, [isPlacing, dismiss, speak, focusAfter]);

  /** A new one, for both ways until its bound is chosen; none too far from the box. */
  const placeAt = useCallback(
    (at: LngLat) => {
      const points = stationRef.current?.points ?? [];
      if (points.length >= MOST_ENTRY_POINTS) return;
      const metres = refusedAt(at, ringRef.current);
      if (metres !== null) return refuse({ kind: 'place', metres });
      const added = newEntryPoint('Both', at);
      if (!write([...points, added])) return;
      setWaiting(null);
      selectEntryPoint(added.id);
      focusAfter([markId(added.id), rowId(added.id)]);
      say(added.bound, at);
    },
    [ringRef, stationRef, write, refuse, selectEntryPoint, focusAfter, say],
  );
  usePlacing(map, {
    line: isPlacing ? station.line : null,
    onPlace: placeAt,
    onStop: stopPlacing,
  });

  return {
    /** Whether the next tap on the map places one. */
    isPlacing,
    startPlacing,
    stopPlacing,
    /** One at the station's middle, for a keyboard, which has no spot to tap. */
    addAtMiddle: useCallback(() => placeAt(boxCentre(ringRef.current)), [placeAt, ringRef]),
  };
}
