import type { DirectionRow } from '@/features/routes/model/routes';

import type { DrawnLine } from './drawn-line-sections';
import { PointsSection } from './points-section';
import { useLinePoints } from './use-line-points';
import type { useSavePanel } from './use-save-panel';

interface EndsSectionProps {
  draw: DrawnLine;
  panel: ReturnType<typeof useSavePanel>;
  directions: DirectionRow[];
  /** Back to the map, where the form covers it: the end picked here is seen there. */
  onShowMap?: () => void;
}

/** The route's two ends among its details, each with the place it is picked from. */
export function EndsSection({ draw, panel, directions, onShowMap }: EndsSectionProps) {
  const { ends, routeLocked } = panel;
  const points = useLinePoints(draw, panel);
  const handlePick = (index: number, isAdding: boolean) => {
    if (isAdding) draw.toggleSelect(index);
    else draw.select(index);
    onShowMap?.();
  };
  return (
    <PointsSection
      points={points}
      ends={{ ...ends, makingAt: ends.making ? ends[ends.making].at : undefined }}
      directions={directions}
      selected={draw.selected}
      isLocked={routeLocked}
      lit={draw.lit}
      onPick={handlePick}
    />
  );
}
