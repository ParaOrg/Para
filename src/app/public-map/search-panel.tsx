import { CommuterSearchField } from '@/features/routes/search/commuter-search-field';
import { cn } from '@/shared/utils/cn';

import type { SearchField } from './use-search-field';

interface SearchPanelProps {
  /** The page's field and what hangs on it (useSearchField). */
  search: SearchField;
  /** Its top, stepped down under the notices (searchPanelTop). */
  topClass: string;
}

/**
 * The wide map's search (Figma 5393:3723): the field tops the docked 384 panel, at its 16, over
 * the first card or an open card, which start under it (`--sheet-float-top`). While the search has
 * something to show, its list fills the panel down to the map's foot, over the card.
 */
export function SearchPanel({ search, topClass }: SearchPanelProps) {
  const { setBodyAt } = search;
  const hasContent = search.combo.hasContent;
  return (
    <div
      role="search"
      data-testid="search-panel"
      className={cn(
        'absolute left-0 z-20 flex w-96 flex-col bg-bg-surface',
        topClass,
        hasContent && 'bottom-0 shadow-large',
      )}
    >
      <div className="shrink-0 p-4">
        <CommuterSearchField {...search.field} />
      </div>
      <div
        ref={setBodyAt}
        hidden={!hasContent}
        // Scrolled to by the arrows, a row stops above the key hints that stay at the foot.
        className="min-h-0 flex-1 scroll-pb-10 overflow-y-auto text-text-primary"
      />
    </div>
  );
}
