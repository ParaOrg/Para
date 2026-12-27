import type { RecordingsFilters } from './use-recordings-filters';
import type { ListAsked } from '../data/held-list';

/**
 * Said over what was read before, once reading it again failed. What stands in for a list never
 * read says what it leaves out, so it is not taken for that list.
 */
export function staleWords(
  { days, showHidden }: Pick<RecordingsFilters, 'days' | 'showHidden'>,
  standIn: ListAsked | null,
): string {
  if (standIn && standIn.days < days)
    return `The last ${days} days could not be read. These are of the last ${standIn.days}.`;
  if (standIn && showHidden && !standIn.showHidden)
    return 'The hidden ones could not be read, so they are not in this list.';
  return 'Reading this again failed, so it may be out of date.';
}
