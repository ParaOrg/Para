import { useCallback, useMemo } from 'react';

import type { DirectionRow } from '@/features/routes/model/routes';

import { LineRunsSection } from './line-runs-section';
import { PointsSection } from './points-section';
import { StartChoices, type OtherStart } from './start-choices';
import type { useSavePanel } from './use-save-panel';
import { pointFacts } from '../drawing/point-rows';
import type { Drawing } from '../drawing/use-drawing';

/** What of the drawing the panel shows and changes, beside what its save reads. */
export type DrawnLine = Pick<
  Drawing,
  | 'controlPoints'
  | 'segments'
  | 'borrow'
  | 'selected'
  | 'select'
  | 'toggleSelect'
  | 'reverse'
  | 'lit'
  | 'isByHandShown'
  | 'setIsByHandShown'
>;

interface DrawnLineSectionsProps {
  draw: DrawnLine;
  panel: ReturnType<typeof useSavePanel>;
  directions: DirectionRow[];
  /** An existing direction is edited. */
  isEdit: boolean;
  /** Starts the route from another line instead, while nothing is drawn. */
  onStartFrom?: (start: OtherStart) => void;
  /** Back to the map, when the form covers it: what is picked here is seen there. */
  onShowMap?: () => void;
}

/**
 * The line as it is drawn, on the route's sidebar: its points, A to B, and how it runs; with
 * nothing drawn yet, the other ways to start it.
 */
export function DrawnLineSections({
  draw,
  panel,
  directions,
  isEdit,
  onStartFrom,
  onShowMap,
}: DrawnLineSectionsProps) {
  const { ends, isLoop, parent, routeLocked } = panel;
  const { controlPoints, segments, select, toggleSelect } = draw;
  const isBackward = !isLoop && ends.isBackward;
  const isEndReached = !isLoop && ends.isEndReached;
  const points = useMemo(
    () => pointFacts(controlPoints, segments, { isBackward, isEndReached }),
    [controlPoints, segments, isBackward, isEndReached],
  );

  const handlePick = useCallback(
    (index: number, isAdding: boolean) => {
      if (isAdding) toggleSelect(index);
      else select(index);
      onShowMap?.();
    },
    [select, toggleSelect, onShowMap],
  );
  const handleByHandShown = (isShown: boolean) => {
    draw.setIsByHandShown(isShown);
    if (isShown) onShowMap?.();
  };
  // A route's directions keep the way round they were saved, and a borrowed stretch its parent's.
  const canReverse = (isLoop || !parent) && !draw.borrow && controlPoints.length > 1;

  return (
    <>
      <PointsSection
        points={points}
        ends={isLoop ? null : { ...ends, makingAt: ends.making ? ends[ends.making].at : undefined }}
        directions={directions}
        selected={draw.selected}
        isLocked={routeLocked}
        lit={draw.lit}
        onPick={handlePick}
        onReverse={canReverse ? draw.reverse : undefined}
      />
      {controlPoints.length === 0 && !isEdit && onStartFrom && (
        <StartChoices onStartFrom={onStartFrom} />
      )}
      <LineRunsSection
        segments={segments}
        isShown={draw.isByHandShown}
        onShownChange={handleByHandShown}
      />
    </>
  );
}
