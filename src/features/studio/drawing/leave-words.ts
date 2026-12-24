import type { AreaTarget, Target } from './drawing-types';
import { distanceAlong } from './point-places';

export interface LeaveWords {
  title: string;
  detail: string;
}

interface LeavingDrawing {
  controlPoints: readonly unknown[];
  /** The line's length; an outline has none to say. */
  metres?: number;
  area: AreaTarget | null;
  /** What a route's save will write to; an outline says it in its `area`. */
  target?: Target;
}

const counted = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/**
 * What leaving a drawing would lose, for LeaveDialog: a new route's or hotspot's own size, since
 * all of it goes, or, for one that is saved, that only the changes do.
 */
export function leaveWords({
  controlPoints,
  metres = 0,
  area,
  target,
}: LeavingDrawing): LeaveWords {
  const isSaved = area ? area.hotspotId !== null : !!target?.directionId;
  const noun = area ? 'hotspot' : 'route';
  if (isSaved)
    return { title: 'Discard your changes?', detail: `The ${noun} stays as it was last saved.` };
  const n = controlPoints.length;
  const drawn = area
    ? counted(n, 'corner')
    : n > 1
      ? `${counted(n, 'point')} and ${distanceAlong(metres)}`
      : counted(n, 'point');
  return {
    title: `Discard this ${noun}?`,
    detail: n > 0 ? `${drawn}, not saved yet.` : 'What you filled in is not saved yet.',
  };
}
