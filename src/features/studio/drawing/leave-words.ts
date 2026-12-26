import type { AreaTarget, Target } from './drawing-types';

export interface LeaveWords {
  title: string;
  detail: string;
}

interface LeavingDrawing {
  controlPoints: readonly unknown[];
  area: AreaTarget | null;
  /** What a route's save will write to; an outline says it in its `area`. */
  target?: Target;
}

/**
 * What leaving a drawing would lose, for LeaveDialog: all of a new route or hotspot, or, for one
 * that is saved, only the changes to it.
 */
export function leaveWords({ controlPoints, area, target }: LeavingDrawing): LeaveWords {
  const isSaved = area ? area.hotspotId !== null : !!target?.directionId;
  const noun = area ? 'hotspot' : 'route';
  if (isSaved)
    return { title: 'Discard your changes?', detail: `The ${noun} stays as it was last saved.` };
  const what = controlPoints.length > 0 ? 'What you drew' : 'What you filled in';
  return {
    title: `Discard this ${noun}?`,
    detail: `${what} is not saved yet. It can’t be brought back.`,
  };
}
