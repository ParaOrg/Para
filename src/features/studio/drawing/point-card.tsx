import { useId } from 'react';

import { CardAction } from './card-action';
import { CardHeading } from './card-heading';
import { DeleteIcon } from './draw-toolbar-icons';
import { canDeleteFrom } from './drawing-edits';
import { pointDetail } from './point-card-words';
import type { PointFacts } from './point-rows';
import { StretchSwitch } from './stretch-switch';
import type { Drawing } from './use-drawing';

interface PointCardProps {
  draw: Pick<Drawing, 'area' | 'segments' | 'select' | 'deleteSelected' | 'setStretches'>;
  /** The selected point, and its neighbours in the jeeps' order, where it has them. */
  point: PointFacts;
  before: PointFacts | undefined;
  after: PointFacts | undefined;
  /** How many points the line, or the outline, has. */
  count: number;
}

/**
 * What the selected point's card holds (Figma 5448:3365): which it is and where, the stretch on
 * each side of it to follow the streets or go straight, and Delete. A corner of a hotspot's
 * outline has no stretches, and stays while the outline has only the three it needs.
 */
export function PointCard({ draw, point, before, after, count }: PointCardProps) {
  const headingId = useId();
  const noun = draw.area ? 'Corner' : 'Point';
  const stretches = draw.area
    ? []
    : [
        before && { to: before, label: `Stretch from point ${before.number}` },
        after && { to: after, label: `Stretch to point ${after.number}` },
      ].filter((s) => s !== undefined);

  return (
    <div
      role="group"
      aria-labelledby={headingId}
      data-testid="point-bar"
      className="flex flex-col gap-3.5 p-4 font-sn-pro"
    >
      <CardHeading
        id={headingId}
        title={`${noun} ${point.number} of ${count}`}
        detail={draw.area ? undefined : pointDetail(point)}
        onClose={() => draw.select(null)}
      />
      {stretches.map(({ to, label }) => {
        // The stretch between two points is the gap of the one drawn first.
        const gap = Math.min(point.index, to.index);
        return (
          <StretchSwitch
            key={label}
            label={label}
            mode={draw.segments[gap]?.snap ?? 'snapped'}
            onChange={(mode) => void draw.setStretches([gap], mode)}
            testId={`stretch-${gap}`}
          />
        );
      })}
      <hr className="border-border-secondary" />
      {canDeleteFrom(!!draw.area, count) ? (
        <CardAction
          icon={<DeleteIcon />}
          label={`Delete this ${noun.toLowerCase()}`}
          keycap="Del"
          shortcuts="Delete Backspace"
          isDestructive
          onClick={draw.deleteSelected}
        />
      ) : (
        <p className="text-sm/5 text-text-tertiary">A hotspot needs 3 corners</p>
      )}
    </div>
  );
}
