import type { PlaceCheck } from './place-links';

/** A box whose links a publish at its place changed, and did not write. */
export interface BoxLeft {
  id: string;
  /** Its name as its place's card lists it (placeBoxes); for `unchecked`, its place's. */
  name: string;
  /**
   * It has a draft already, the editor's own or another's; its publish did not go through; or
   * the place could not be read, the box being the one published there.
   */
  why: 'draft' | 'others-draft' | 'failed' | 'unchecked';
  /** What Try again looks at for it. */
  again: PlaceCheck;
}

/** What a publish, or Try again, did at a place. */
export interface PlaceTold {
  /** The boxes it looked at: what was said of them before no longer holds. */
  checked: readonly string[];
  left: readonly BoxLeft[];
  /** It was Try again, so the editor waits to hear that it worked. */
  isRetry: boolean;
}

const SAID: Record<BoxLeft['why'], (name: string) => string> = {
  draft: (name) =>
    `${name} has a draft, so its routes weren't updated. Publish or discard that draft, then try again.`,
  'others-draft': (name) =>
    `${name} has another editor's draft, so its routes weren't updated. Try again once that draft is published or discarded.`,
  failed: (name) => `${name} couldn't be updated. Try again.`,
  unchecked: (name) =>
    `The boxes of ${name} couldn't all be checked, so their routes may be out of date. Try again.`,
};

/** What the editor is told of the boxes left, a line each; null when there are none. */
export function boxesLeftWords(left: readonly BoxLeft[]): { title: string; body: string } | null {
  if (left.length === 0) return null;
  return {
    title: left.every((box) => box.why === 'unchecked') ? 'Boxes not checked' : 'Boxes not updated',
    body: left.map(({ name, why }) => SAID[why](name)).join('\n'),
  };
}

/** What is said while Try again looks at them. */
export function checkingBoxesWords(left: readonly BoxLeft[]): string {
  const [first] = left;
  if (left.length !== 1 || !first) return `Checking ${left.length} boxes…`;
  return `Checking ${first.why === 'unchecked' ? 'the boxes of ' : ''}${first.name}…`;
}

/** The boxes still left once a place was looked at again: those it did not look at, then its own. */
export const stillLeft = (left: readonly BoxLeft[], told: PlaceTold): BoxLeft[] => [
  ...left.filter((box) => !told.checked.includes(box.id)),
  ...told.left,
];
