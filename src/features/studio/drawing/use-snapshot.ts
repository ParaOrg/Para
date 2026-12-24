import { useCallback } from 'react';

import type { LngLat, Segment } from '@/shared/utils/geo';

import type { DrawRefs } from './draw-context';
import type { Borrow } from './drawing-types';
import type { Snapshot } from './history';
import type { StationEntryPoints } from './station-entry-points';

export type SnapshotRefs = Pick<
  DrawRefs,
  'points' | 'segments' | 'join' | 'borrow' | 'pendingOut' | 'station'
>;

export interface SnapshotActions {
  writePoints: (pts: LngLat[]) => void;
  writeSegments: (next: Segment[]) => void;
  setBorrow: (b: Borrow | null) => void;
  writeStation: (next: StationEntryPoints | null) => void;
  settled: (segments: Segment[]) => Segment[];
  resumeWaiting: () => void;
}

/** The drawing taken as it is, and written back as it was, for its history (use-history.ts). */
export function useSnapshot(refs: SnapshotRefs, actions: SnapshotActions) {
  // Named as refs, so they read as the refs they are.
  const {
    points: pointsRef,
    segments: segmentsRef,
    join: joinRef,
    borrow: borrowRef,
    pendingOut: pendingOutRef,
    station: stationRef,
  } = refs;
  const { writePoints, writeSegments, setBorrow, writeStation, settled, resumeWaiting } = actions;

  /** The drawing as it is now. */
  const snapshot = useCallback(
    (): Snapshot => ({
      points: pointsRef.current,
      segments: segmentsRef.current,
      join: joinRef.current,
      borrow: borrowRef.current,
      pendingOut: pendingOutRef.current,
      entryPoints: stationRef.current?.points ?? null,
    }),
    [pointsRef, segmentsRef, joinRef, borrowRef, pendingOutRef, stationRef],
  );

  const restore = useCallback(
    (s: Snapshot) => {
      joinRef.current = s.join;
      borrowRef.current = s.borrow;
      setBorrow(s.borrow);
      writePoints(s.points);
      writeSegments(settled(s.segments));
      // After writePoints, which keeps a lone smooth point's handle: the snapshot's is exact.
      pendingOutRef.current = s.pendingOut;
      if (stationRef.current && s.entryPoints)
        writeStation({ ...stationRef.current, points: s.entryPoints });
      resumeWaiting();
    },
    [
      joinRef,
      borrowRef,
      pendingOutRef,
      stationRef,
      setBorrow,
      writePoints,
      writeSegments,
      writeStation,
      settled,
      resumeWaiting,
    ],
  );

  return { snapshot, restore };
}
