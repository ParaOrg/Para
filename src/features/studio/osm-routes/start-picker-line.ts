import type { StartPickerWords } from './start-picker-results';

interface PickerNow {
  words: Pick<StartPickerWords, 'reading' | 'failed'>;
  status: 'pending' | 'error' | 'success';
  query: string;
  /** Something was searched for, or the map's centre was looked at. */
  isAsked: boolean;
  /** How many routes that found. */
  found: number;
  /** The route chosen, by name. */
  chosen: string | null;
}

/** Under a "start from" picker's title while its sheet is small: what was found, and how. */
export function startPickerLine({
  words,
  status,
  query,
  isAsked,
  found,
  chosen,
}: PickerNow): string {
  if (chosen) return chosen;
  if (status === 'pending') return words.reading;
  if (status === 'error') return words.failed;
  if (!isAsked) return 'Search, or look near the map’s centre';
  const typed = query.trim();
  if (typed === '') return `${found} near the map’s centre`;
  return found === 0 ? `Nothing found for “${typed}”` : `${found} found for “${typed}”`;
}
