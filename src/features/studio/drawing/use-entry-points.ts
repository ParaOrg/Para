import type { MapLibreMap } from 'maplibre-gl';
import { useCallback } from 'react';

import type { Ring } from '@/features/routes/geo/ring';

import type { DrawRefs } from './draw-context';
import {
  entryPointsToSave,
  type DrawnEntryPoint,
  type EntryPointBound,
} from './station-entry-points';
import { useAdding } from './use-adding';
import { useEntryPointMoves } from './use-entry-point-moves';
import { useEntryPointNotices } from './use-entry-point-notices';
import { ADD_ID, markId, rowId } from './use-focus-after';
import type { useSelection } from './use-selection';
import type { StationHeld } from './use-station';

interface EntryPointActions {
  record: () => void;
  hold: (isHeld: boolean) => void;
  selection: ReturnType<typeof useSelection>;
  /** The station's box as it is drawn. */
  ring: Ring;
}

/**
 * The entry points of the station whose box is open: added, moved, given a bound and deleted, each
 * one edit of the drawing's own history. `station` is null while the drawing is no train's or
 * ferry's box. The drawing's refs and mutators are passed in, as useHistory's are.
 */
export function useEntryPoints(
  map: MapLibreMap | null,
  held: StationHeld,
  refs: DrawRefs,
  { record, hold, selection, ring }: EntryPointActions,
) {
  const { station, stationRef, writeStation, focusAfter } = held;
  const { entryPoint: selectedId, selectEntryPoint } = selection;
  const { holding: holdingRef } = refs;
  const notices = useEntryPointNotices({ station, ring, selectedId }, refs);
  const { refuse, speak, say } = notices;

  const write = useCallback(
    (points: DrawnEntryPoint[], isSameStep = false): boolean => {
      const now = stationRef.current;
      // As the corners' deletes: no change under a press that holds the drawing.
      if (!now || holdingRef.current) return false;
      if (!isSameStep) record();
      writeStation({ ...now, points });
      return true;
    },
    [stationRef, holdingRef, record, writeStation],
  );
  const { isPlacing, startPlacing, stopPlacing, addAtMiddle } = useAdding(map, held, refs, {
    selection,
    write,
    notices,
  });
  const moves = useEntryPointMoves(refs, { selectEntryPoint, write, say, refuse });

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
      speak('');
      // The next one, or the one before when the last went.
      const next = left[Math.min(index, left.length - 1)];
      focusAfter(next ? [rowId(next.id), markId(next.id)] : [ADD_ID]);
    },
    [stationRef, write, speak, focusAfter],
  );

  return {
    /** The station's line and its entry points; null while no train's or ferry's box is open. */
    station,
    isPlacing,
    startPlacing,
    stopPlacing,
    addAtMiddle,
    ...moves,
    setBound,
    remove,
    /** The one selected, by its id. */
    selectedId,
    select: selectEntryPoint,
    /** A drag holds the drawing, or lets it go: Undo and Redo wait. */
    hold,
    refusal: notices.refusal,
    /** What is read out: the last one placed or moved, or what placing waits for. */
    spoken: notices.spoken,
    /** What a save says of them, absent to leave those kept (entryPointsToSave). */
    toSave: entryPointsToSave(station),
    /**
     * To call once a save of what stands here is stored: every later one of the station then says
     * its entry points, as the draft does.
     */
    onStored: useCallback(() => {
      const now = stationRef.current;
      if (now && now.opened === station?.opened && entryPointsToSave(station))
        writeStation({ ...now, isSaid: true });
    }, [station, stationRef, writeStation]),
  };
}

export type EntryPoints = ReturnType<typeof useEntryPoints>;
