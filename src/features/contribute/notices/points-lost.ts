/** A toast's words: its title, and one more line. */
interface ToastWords {
  title: string;
  body: string;
}

/** Points a save could not keep, and how many saves the page has told of. */
export interface PointsLostGiven {
  failedFixWrites: number;
  times: number;
}

/** The points of the ride the phone could not keep, as a problem; null when it kept them all. */
export function pointsLostWords(failedFixWrites: number): ToastWords | null {
  if (failedFixWrites <= 0) return null;
  const points = failedFixWrites === 1 ? '1 point' : `${failedFixWrites} points`;
  return {
    title: 'Part of the ride wasn’t kept',
    body: `The phone couldn’t keep ${points} of this recording.`,
  };
}
