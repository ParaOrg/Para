import { useId } from 'react';

import { CloseIcon } from '@/shared/ui/route-icons';

import { CardAction } from './card-action';
import { CardHeading } from './card-heading';
import { CARD } from './card-look';
import { DeleteIcon } from './draw-toolbar-icons';
import { canDeleteFrom } from './drawing-edits';
import { gapsBetween, selectionDetail, sharedMode } from './point-card-words';
import { distanceAlong } from './point-places';
import type { PointFacts } from './point-rows';
import { StretchSwitch } from './stretch-switch';
import type { Drawing } from './use-drawing';

interface SeveralPointsCardProps {
  draw: Pick<
    Drawing,
    'area' | 'segments' | 'selected' | 'select' | 'deleteSelected' | 'setStretches'
  >;
  /** The selected points, in the jeeps' order. */
  points: PointFacts[];
  /** How many points the line, or the outline, has. */
  count: number;
}

/**
 * What the card of several selected points holds (the studio's Figma, D4): how many and which, one switch
 * for the stretches between those side by side, Delete, and Clear the selection.
 */
export function SeveralPointsCard({ draw, points, count }: SeveralPointsCardProps) {
  const headingId = useId();
  const noun = draw.area ? 'corners' : 'points';
  const gaps = draw.area ? [] : gapsBetween(draw.selected);
  const isOneRun = gaps.length === points.length - 1;
  const metres = (points.at(-1)?.metres ?? 0) - (points.at(0)?.metres ?? 0);
  const which = selectionDetail(points.map((p) => p.number));

  return (
    <div role="group" aria-labelledby={headingId} data-testid="point-bar" className={CARD}>
      <CardHeading
        id={headingId}
        title={`${points.length} ${noun} selected`}
        detail={detailOf(draw.area !== null, which, isOneRun ? metres : null)}
        onClose={() => draw.select(null)}
      />
      {gaps.length > 0 && (
        <StretchSwitch
          label="Stretches between them"
          mode={sharedMode(draw.segments, gaps)}
          onChange={(mode) => void draw.setStretches(gaps, mode)}
          testId="stretches-between"
        />
      )}
      <div>
        {canDeleteFrom(!!draw.area, count, points.length) ? (
          <CardAction
            icon={<DeleteIcon />}
            label={`Delete ${points.length} ${noun}`}
            keyLabel="Del"
            shortcuts="Delete Backspace"
            isDestructive
            onClick={draw.deleteSelected}
          />
        ) : (
          <p className="text-sm/5 text-para-text-secondary">A hotspot needs 3 corners</p>
        )}
        <CardAction
          icon={<CloseIcon />}
          label="Clear the selection"
          keyLabel="Esc"
          shortcuts="Escape"
          onClick={() => draw.select(null)}
        />
      </div>
    </div>
  );
}

/** Which points, and how much of the line one run of them covers; nothing for an outline. */
function detailOf(isArea: boolean, which: string, metres: number | null): string | undefined {
  if (isArea) return undefined;
  return metres === null ? which : `${which} · ${distanceAlong(metres)} of the line`;
}
