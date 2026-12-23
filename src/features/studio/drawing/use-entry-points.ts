import type { MapLibreMap } from 'maplibre-gl';
import { useCallback, useState } from 'react';

import { boxCentre } from '@/features/routes/geo/box-centre';
import type { LngLat } from '@/shared/utils/geo';

import type { DrawRefs } from './draw-context';
import { fromMiddle, refusedAt } from './entry-point-checks';
import { entryPointName, type Refusal } from './entry-point-words';
import {
  entryPointsToSave,
  newEntryPoint,
  type DrawnEntryPoint,
  type EntryPointBound,
  type StationEntryPoints,
} from './station-entry-points';
import { useEntryPointMoves } from './use-entry-point-moves';
import { ADD_ID, markId, rowId, useFocusAfter } from './use-focus-after';
import { usePlacing } from './use-placing';
import type { useSelection } from './use-selection';

interface EntryPointActions {
  record: () => void;
  hold: (isHeld: boolean) => void;
  writeStation: (next: StationEntryPoints | null) => void;
  selection: ReturnType<typeof useSelection>;
}

/**
 * The entry points of the station whose box is open: added, moved, given a bound and deleted, each
 * one edit of the drawing's own history. `station` is null while the drawing is no train's or
 * ferry's box. The drawing's refs and mutators are passed in, as useHistory's are.
 */
export function useEntryPoints(
  map: MapLibreMap | null,
  station: StationEntryPoints | null,
  refs: Pick<DrawRefs, 'points' | 'station' | 'holding'>,
  { record, hold, writeStation, selection }: EntryPointActions,
) {
  const { select, selectEntryPoint } = selection;
  const { points: ringRef, station: stationRef, holding: holdingRef } = refs;
  const [isPlacing, setIsPlacing] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  /** The last one placed or moved, in words, for a screen reader. */
  const [spoken, setSpoken] = useState('');
  const focusAfter = useFocusAfter(station);

  const write = useCallback(
    (points: DrawnEntryPoint[], isSameStep = false): boolean => {
      const held = stationRef.current;
      // As the corners' deletes: no change under a press that holds the drawing.
      if (!held || holdingRef.current) return false;
      if (!isSameStep) record();
      setRefusal(null);
      writeStation({ ...held, points });
      return true;
    },
    [stationRef, holdingRef, record, writeStation],
  );
  const say = useCallback(
    (bound: EntryPointBound, at: LngLat) =>
      setSpoken(entryPointName(bound, fromMiddle(at, ringRef.current))),
    [ringRef],
  );
  const { move, step } = useEntryPointMoves(refs, { selectEntryPoint, write, say, setRefusal });

  const stopPlacing = useCallback(() => {
    setIsPlacing(false);
    setRefusal(null);
  }, []);
  const startPlacing = useCallback(() => {
    select(null);
    setRefusal(null);
    setIsPlacing(true);
  }, [select]);

  /** A new one, for both ways until its bound is chosen; none too far from the box. */
  const placeAt = useCallback(
    (at: LngLat) => {
      const metres = refusedAt(at, ringRef.current);
      if (metres !== null) return setRefusal({ kind: 'place', metres });
      const added = newEntryPoint('Both', at);
      if (!write([...(stationRef.current?.points ?? []), added])) return;
      setIsPlacing(false);
      selectEntryPoint(added.id);
      focusAfter([markId(added.id), rowId(added.id)]);
      say(added.bound, at);
    },
    [ringRef, stationRef, write, selectEntryPoint, focusAfter, say],
  );
  const placingLine = isPlacing && station ? station.line : null;
  usePlacing(map, { line: placingLine, onPlace: placeAt, onStop: stopPlacing });

  const setBound = useCallback(
    (id: string, bound: EntryPointBound) => {
      const points = stationRef.current?.points ?? [];
      selectEntryPoint(id);
      write(points.map((point) => (point.id === id ? { ...point, bound } : point)));
    },
    [stationRef, selectEntryPoint, write],
  );

  const remove = useCallback(
    (id: string) => {
      const points = stationRef.current?.points ?? [];
      const index = points.findIndex((point) => point.id === id);
      const left = points.filter((point) => point.id !== id);
      if (index === -1 || !write(left)) return;
      // The next one, or the one before when the last went.
      const next = left[Math.min(index, left.length - 1)];
      focusAfter(next ? [rowId(next.id), markId(next.id)] : [ADD_ID]);
    },
    [stationRef, write, focusAfter],
  );

  return {
    /** The station's line and its entry points; null while no train's or ferry's box is open. */
    station,
    /** Whether the next tap on the map places one. */
    isPlacing: placingLine !== null,
    startPlacing,
    stopPlacing,
    /** One at the station's middle, for a keyboard, which has no spot to tap. */
    addAtMiddle: useCallback(() => placeAt(boxCentre(ringRef.current)), [placeAt, ringRef]),
    move,
    step,
    setBound,
    remove,
    /** The one selected, by its id. */
    selectedId: selection.entryPoint,
    select: selectEntryPoint,
    /** A drag holds the drawing, or lets it go: Undo and Redo wait. */
    hold,
    refusal,
    spoken,
    /** What a save says of them, absent to leave those kept (entryPointsToSave). */
    toSave: entryPointsToSave(station),
    /** To call as a save goes: once said, every later save says them, as the draft then does. */
    onSaving: useCallback(() => {
      const held = stationRef.current;
      if (held && entryPointsToSave(held)) writeStation({ ...held, opened: null });
    }, [stationRef, writeStation]),
  };
}

export type EntryPoints = ReturnType<typeof useEntryPoints>;
