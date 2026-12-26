import { LOOP_WORD } from '@/features/routes/model/routes';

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
