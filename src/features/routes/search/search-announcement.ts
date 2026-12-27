export interface AnnouncementFacts {
  isOpen: boolean;
  /** What was typed, once nothing matched it anywhere; else empty. */
  unmatched: string;
  /** How many results were found, and the row the arrows are on ("Routes, 1 of 4"). */
  count: number;
  activePlace: string;
  /** One of OpenStreetMap’s files failed, and it is being said now (useSaidOnce). */
  isFailureSaid: boolean;
}

/**
 * What a screen reader hears as it changes: how many results, or that nothing matched; the row
 * the arrows are on, by its group; or that places could not load. The field keeps focus, so
 * nothing else would tell it. A place picked is told by its card, which takes the focus.
 */
export function announce({
  isOpen,
  unmatched,
  count,
  activePlace,
  isFailureSaid,
}: AnnouncementFacts): string {
  if (!isOpen) return '';
  if (unmatched) return `No place called ${unmatched} yet.`;
  const found = count > 0 ? `${count} ${count === 1 ? 'result' : 'results'}` : '';
  const failed = isFailureSaid ? 'Places couldn’t load. Check your connection.' : '';
  return [activePlace || found, failed].filter(Boolean).join('. ');
}
