import type { Landmark } from '../published/landmark-file-schema';

export interface AnnouncementFacts {
  isOpen: boolean;
  /** What was typed, once nothing matched it anywhere; else empty. */
  unmatched: string;
  /** How many results were found, and the row the arrows are on ("Routes, 1 of 4"). */
  count: number;
  activePlace: string;
  /** One of OpenStreetMap’s files failed, and it is being said now (useSaidOnce). */
  isFailureSaid: boolean;
  landmark: Landmark | null;
  nearCount: number;
}

/**
 * What a screen reader hears as it changes: how many results, or that nothing matched; the row
 * the arrows are on, by its group; that places could not load; or the routes near a landmark just
 * chosen. The field keeps focus, so nothing else would tell it.
 */
export function announce({
  isOpen,
  unmatched,
  count,
  activePlace,
  isFailureSaid,
  landmark,
  nearCount,
}: AnnouncementFacts): string {
  if (isOpen) {
    if (unmatched) return `No place called ${unmatched} yet.`;
    const found = count > 0 ? `${count} ${count === 1 ? 'result' : 'results'}` : '';
    const failed = isFailureSaid ? 'Places couldn’t load. Check your connection.' : '';
    return [activePlace || found, failed].filter(Boolean).join('. ');
  }
  if (!landmark) return '';
  if (nearCount === 0) return `No Para routes near ${landmark.name} yet`;
  return `${nearCount} Para ${nearCount === 1 ? 'hintuan' : 'hintuans'} near ${landmark.name}`;
}
