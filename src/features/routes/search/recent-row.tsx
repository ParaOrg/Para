import type { RecentPick } from './recent-picks';
import { HistoryIcon } from './search-icons';
import { SearchResultRow } from './search-result-row';

interface RecentRowProps {
  id: string;
  recent: RecentPick;
  isActive: boolean;
  onPick: () => void;
  /** Room at the end for the row's ✕, where the list has one. */
  hasEndButton?: boolean;
}

/** One recent pick (Figma frame 2): the history glyph, its name, and its kind and area. */
export function RecentRow({ recent, ...row }: RecentRowProps) {
  const { name: label, detail } = recent;
  return (
    <SearchResultRow
      {...row}
      facts={{ icon: 'place', label, detail, line: null, note: null }}
      typed=""
      glyph={<HistoryIcon />}
    />
  );
}
