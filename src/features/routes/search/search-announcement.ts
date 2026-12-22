import type { Landmark } from '../published/landmark-file-schema';

export interface AnnouncementFacts {
  isOpen: boolean;
  emptyMessage: string;
  /** How many results were found, and the row the arrows are on ("Routes, 1 of 4"). */
  count: number;
  activePlace: string;
  hasFailed: boolean;
  landmark: Landmark | null;
  nearCount: number;
}

/**
 * What a screen reader hears as it changes: how many results, or that nothing matched; the row
 * the arrows are on, by its group; the landmarks failed; or the routes near a landmark just
 * chosen. The field keeps focus, so nothing else would tell it.
 */
export function announce({
  isOpen,
  emptyMessage,
  count,
  activePlace,
  hasFailed,
  landmark,
  nearCount,
}: AnnouncementFacts): string {
  if (isOpen) {
    if (activePlace) return activePlace;
    const found = count > 0 ? `${count} ${count === 1 ? 'result' : 'results'}` : emptyMessage;
    const failed = hasFailed ? 'Landmarks didn’t load; Try again is below.' : '';
    return [found, failed].filter(Boolean).join('. ');
  }
  if (!landmark) return '';
  if (nearCount === 0) return `No Para routes near ${landmark.name} yet`;
  return `${nearCount} Para ${nearCount === 1 ? 'hintuan' : 'hintuans'} near ${landmark.name}`;
}
