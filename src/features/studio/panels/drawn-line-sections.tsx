import { useCallback, type ReactNode } from 'react';

import type { DirectionRow } from '@/features/routes/model/routes';

import { DrawFacts } from './draw-facts';
import { LineRunsSection } from './line-runs-section';
import { PointsSection } from './points-section';
import { StartChoices, type OtherStart } from './start-choices';
import type { useSavePanel } from './use-save-panel';
import { lineRuns } from '../drawing/line-runs';
import type { PointFacts } from '../drawing/point-rows';
import { hasHandDrawn } from '../drawing/router-misses';
import type { Drawing } from '../drawing/use-drawing';

/** What of the drawing the panel shows and changes, beside what its save reads. */
export type DrawnLine = Pick<
  Drawing,
  | 'controlPoints'
  | 'segments'
  | 'metres'
  | 'borrow'
  | 'selected'
  | 'select'
  | 'toggleSelect'
  | 'deleteSelected'
  | 'reverse'
  | 'lit'
  | 'isByHandShown'
  | 'setIsByHandShown'
  | 'freehand'
  | 'setMoving'
  | 'focusMap'
  | 'broughtBack'
  | 'waiting'
  | 'setStretches'
>;

interface DrawnLineSectionsProps {
  draw: DrawnLine;
  panel: ReturnType<typeof useSavePanel>;
  /** Every point, in the jeeps' order (useLinePoints). */
  points: PointFacts[];
  directions: DirectionRow[];
  /** An existing direction is edited. */
  isEdit: boolean;
  /** Starts the route from another line instead, while nothing is drawn. */
  onStartFrom?: (start: OtherStart) => void;
  /** A phone's sheet has room for the points: its card has the length. */
  isPhone: boolean;
  /** Back to the map, when the points stand over it: what is picked here is seen there. */
  onShowMap?: () => void;
  /** What the line has to say, between its points and its numbers. */
  children?: ReactNode;
}

/**
 * The line as it is drawn: its points, A to B, and then its numbers, or how it runs once some of
 * it is drawn by hand; with nothing drawn yet, the other ways to start it.
 */
export function DrawnLineSections({
  draw,
  panel,
  points,
  directions,
  isEdit,
  onStartFrom,
  isPhone,
  onShowMap,
  children,
}: DrawnLineSectionsProps) {
  const { ends, isLoop, parent, routeLocked } = panel;
  const { controlPoints, segments, select, toggleSelect, deleteSelected } = draw;

  const handlePick = useCallback(
    (index: number, isAdding: boolean) => {
      if (isAdding) toggleSelect(index);
      else select(index);
      onShowMap?.();
    },
    [select, toggleSelect, onShowMap],
  );
  // The card's own Delete, so the point can be put back for a while.
  const handleRemove = useCallback(
    (index: number) => {
      select(index);
      deleteSelected();
    },
    [select, deleteSelected],
  );
  const handleByHandShown = (isShown: boolean) => {
    draw.setIsByHandShown(isShown);
    if (isShown) onShowMap?.();
  };
  const handleAddPoint = () => {
    draw.setMoving(false);
    draw.focusMap();
    onShowMap?.();
  };
  // A route's directions keep the way round they were saved, and a borrowed stretch its parent's.
  const canReverse = (isLoop || !parent) && !draw.borrow && controlPoints.length > 1;

  const hasNumbers = controlPoints.length > 0;
  const isRunsShown = controlPoints.length > 1 && (draw.freehand || hasHandDrawn(segments));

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
        onRemove={handleRemove}
        onReverse={canReverse ? draw.reverse : undefined}
        onAddPoint={ends.isEndReached ? handleAddPoint : undefined}
      />
      {controlPoints.length === 0 && !isEdit && onStartFrom && (
        <StartChoices onStartFrom={onStartFrom} />
      )}
      {children}
      {hasNumbers && isRunsShown && (
        <LineRunsSection
          segments={segments}
          isShown={draw.isByHandShown}
          onShownChange={handleByHandShown}
        />
      )}
      {hasNumbers && !isRunsShown && !isPhone && (
        <DrawFacts
          metres={draw.metres}
          points={controlPoints.length}
          straightM={lineRuns(segments).byHandM}
          sharedM={panel.facts.borrowedM}
        />
      )}
    </>
  );
}
