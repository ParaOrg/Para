import { LOOP_WORD } from '@/features/routes/model/routes';

import { distanceAlong } from '../drawing/point-places';

interface DrawingWhat {
  /** An existing direction is edited. */
  isEdit: boolean;
  /** The line is drawn into a route's empty direction. */
  isReturnTrip: boolean;
  isLoop: boolean;
  /** An ikot's name, as typed. */
  ikotName: string;
  /** A phone's card, which has room for less. */
  isPhone: boolean;
}

/** What is being drawn, over its points: a new route, its return trip, or a saved one's line. */
export function drawingTitle({
  isEdit,
  isReturnTrip,
  isLoop,
  ikotName,
  isPhone,
}: DrawingWhat): string {
  if (isReturnTrip) return isPhone ? 'Return trip' : 'Draw the return trip';
  if (isLoop && isPhone && ikotName.trim()) return ikotName.trim();
  if (isEdit) return isLoop ? `Edit ${LOOP_WORD.toLowerCase()}` : 'Edit route';
  return 'New route';
}

/** Where the line runs, under a phone's count of its points; null while it says nothing. */
export function lineBetween(start: string | null, end: string | null): string | null {
  if (!start) return null;
  return end ? `${start} to ${end}` : `From ${start}`;
}

/** "7 points · 2.1 km straight": how much is drawn, and how much of it by hand. */
export function countedPoints(points: number, straightM: number): string {
  if (points === 0) return 'Nothing drawn yet';
  const counted = `${points} ${points === 1 ? 'point' : 'points'}`;
  return straightM > 0 ? `${counted} · ${distanceAlong(straightM)} straight` : counted;
}
