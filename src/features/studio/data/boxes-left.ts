/** A box whose links a publish at its place changed, and did not write. */
export interface BoxLeft {
  /** Its name as its place's card lists it (placeBoxes). */
  name: string;
  /** It has a draft already, the editor's own or another's, or its publish did not go through. */
  why: 'draft' | 'others-draft' | 'failed';
}

const WHY: Record<BoxLeft['why'], string> = {
  draft: 'has a draft',
  'others-draft': 'another editor is changing it',
  failed: 'could not be published',
};

/** What the editor is told when the place's other boxes could not be read. */
export const BOXES_UNCHECKED =
  'The other boxes of this place could not be checked, so a route may miss it.';

/** What the editor is told of the boxes left; null when there are none. */
export function boxesLeftMessage(boxes: readonly BoxLeft[]): string | null {
  if (boxes.length === 0) return null;
  const named = boxes.map(({ name, why }) => `${name} (${WHY[why]})`).join(', ');
  const them = boxes.length === 1 ? 'it' : 'each one';
  return `Not updated: ${named}. Open and publish ${them}, or a route may miss this place.`;
}
