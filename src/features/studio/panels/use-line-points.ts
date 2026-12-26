import { useMemo } from 'react';

import type { useSavePanel } from './use-save-panel';
import { pointFacts, type PointFacts } from '../drawing/point-rows';
import type { Drawing } from '../drawing/use-drawing';

/** The line's points in the jeeps' order, worked out again only as the line changes. */
export function useLinePoints(
  { controlPoints, segments }: Pick<Drawing, 'controlPoints' | 'segments'>,
  { ends, isLoop }: Pick<ReturnType<typeof useSavePanel>, 'ends' | 'isLoop'>,
): PointFacts[] {
  const { isBackward, isEndReached } = ends;
  return useMemo(
    () => pointFacts(controlPoints, segments, { isBackward, isEndReached, isLoop }),
    [controlPoints, segments, isBackward, isEndReached, isLoop],
  );
}
