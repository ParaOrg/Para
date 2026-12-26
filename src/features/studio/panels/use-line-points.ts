import { useMemo } from 'react';

import type { useSavePanel } from './use-save-panel';
import { pointFacts, type PointFacts } from '../drawing/point-rows';
import type { Drawing } from '../drawing/use-drawing';

/** The line's points in the jeeps' order, worked out again only as the line changes. */
export function useLinePoints(
  { controlPoints, segments }: Pick<Drawing, 'controlPoints' | 'segments'>,
  { isBackward, isEndReached }: ReturnType<typeof useSavePanel>['ends'],
): PointFacts[] {
  return useMemo(
    () => pointFacts(controlPoints, segments, { isBackward, isEndReached }),
    [controlPoints, segments, isBackward, isEndReached],
  );
}
