import { useCallback, useRef } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import type { DrawRefs } from './draw-context';
import { movedBy, refusedAt } from './entry-point-checks';
import type { Refusal } from './entry-point-words';
import type { DrawnEntryPoint, EntryPointBound } from './station-entry-points';

interface MoveActions {
  selectEntryPoint: (id: string) => void;
  /** The points as they become; `isSameStep`, in the edit before. False when nothing may change. */
  write: (points: DrawnEntryPoint[], isSameStep?: boolean) => boolean;
  say: (bound: EntryPointBound, at: LngLat) => void;
  refuse: (refusal: Refusal) => void;
}

/** An entry point moved, by a drag's drop or an arrow key; not to a spot too far from the box. */
export function useEntryPointMoves(
  { points: ringRef, station: stationRef }: Pick<DrawRefs, 'points' | 'station'>,
  { selectEntryPoint, write, say, refuse }: MoveActions,
) {
  /** The one a held arrow key is moving: its repeats join its first step. */
  const steppingRef = useRef<string | null>(null);

  const moveTo = useCallback(
    (id: string, at: LngLat, isSameStep = false): boolean => {
      const points = stationRef.current?.points ?? [];
      const moved = points.find((point) => point.id === id);
      if (!moved) return false;
      selectEntryPoint(id);
      const metres = refusedAt(at, ringRef.current, moved.at);
      if (metres !== null) {
        refuse({ kind: 'move', metres });
        return false;
      }
      const next = points.map((point) => (point === moved ? { ...point, at } : point));
      return write(next, isSameStep);
    },
    [ringRef, stationRef, selectEntryPoint, write, refuse],
  );

  const sayPlace = useCallback(
    (id: string) => {
      const point = stationRef.current?.points.find((p) => p.id === id);
      if (point) say(point.bound, point.at);
    },
    [stationRef, say],
  );

  /** A drag's drop. */
  const move = useCallback(
    (id: string, at: LngLat) => {
      if (moveTo(id, at)) sayPlace(id);
    },
    [moveTo, sayPlace],
  );

  /** An arrow key's step, in metres; `isRepeat` while the key is held down. Silent until let go. */
  const step = useCallback(
    (id: string, east: number, north: number, isRepeat: boolean) => {
      const point = stationRef.current?.points.find((p) => p.id === id);
      if (!point) return;
      const isSameStep = isRepeat && steppingRef.current === id;
      const hasMoved = moveTo(id, movedBy(point.at, east, north), isSameStep);
      steppingRef.current = hasMoved || isSameStep ? id : null;
    },
    [stationRef, moveTo],
  );

  /** The arrow key let go: where the entry point now stands is read out, once. */
  const stopStepping = useCallback(() => {
    if (steppingRef.current !== null) sayPlace(steppingRef.current);
    steppingRef.current = null;
  }, [sayPlace]);

  return { move, step, stopStepping };
}
