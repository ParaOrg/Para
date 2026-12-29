import type { AreaTarget, Target } from './drawing-types';
import { kmWords } from '../common/direction-words';

export interface LeaveWords {
  title: string;
  detail: string;
}

interface LeavingDrawing {
  controlPoints: readonly unknown[];
  /** How long a route's line is; an outline has no length to speak of. */
  metres?: number;
  area: AreaTarget | null;
  /** What a route's save will write to; an outline says it in its `area`. */
  target?: Target;
}

/**
 * What leaving a drawing would lose, for LeaveDialog: all of a new route or hotspot, or, for one
 * that is saved, only the changes to it.
 */
export function leaveWords(
  { controlPoints, metres = 0, area, target }: LeavingDrawing,
  /** A save of this drawing went through with its form still open: its publish was refused. */
  isStored = false,
): LeaveWords {
  const isSaved = isStored || (area ? area.hotspotId !== null : !!target?.directionId);
  const isReturnTrip = !!target?.routeId && !target.directionId;
  const noun = area ? 'hotspot' : isReturnTrip ? 'return trip' : 'route';
  if (isSaved)
    return { title: 'Discard your changes?', detail: `The ${noun} stays as it was last saved.` };
  return {
    title: `Discard this ${noun}?`,
    detail:
      controlPoints.length > 0
        ? `${sizeOf(controlPoints.length, area !== null, metres)}, not saved yet.`
        : 'What you filled in is not saved yet.',
  };
}

/** How much is drawn: "4 points and 2.6 km", "6 corners". */
function sizeOf(count: number, isBox: boolean, metres: number): string {
  const counted = `${count} ${isBox ? 'corner' : 'point'}${count === 1 ? '' : 's'}`;
  return isBox || count < 2 ? counted : `${counted} and ${kmWords(metres)}`;
}
